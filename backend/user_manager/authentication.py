"""Authentication (who are you?) and authorization (what may you do?) for the API.

Three kinds of callers exist:

  student / staff / admin   log in with id + password, send `Authorization: Bearer <JWT>`
  device                    camera/Flask attendance service and panic buttons; they
                            cannot type a password, so they send `X-Device-Key: <secret>`

Authorization happens in two layers:

  1. Role checks (DRF permission classes below): "is this a staff member?"
  2. Object checks (helpers at the bottom): "does this staff member teach *this*
     subject?", "is this student in *this* subject's class?". Role checks alone
     let any staff member edit any class's marks, so views call these too.

See SECURITY.md for the history of each rule.
"""

import hmac
import logging
from datetime import datetime, timedelta
from datetime import timezone as dt_timezone

# Other modules do `from user_manager.authentication import *` and rely on the
# names this module happens to import (e.g. Django's `timezone`). Keep exporting
# the same objects under the same names, or those modules break silently.
from django.utils import timezone  # noqa: F401

import jwt
from django.conf import settings
from rest_framework import authentication, exceptions, permissions

from user_manager.models import *  # noqa: F403  (re-exported, see note above)

log = logging.getLogger(__name__)

JWT_ALGORITHM = "HS256"


# --------------------------------------------------------------------- tokens
def generate_token(user):
    """Issue a signed JWT for a Student/Staff/Admin.

    Fixes vs. the old version: the signing secret is no longer printed, the
    expiry is configurable (JWT_EXPIRY_HOURS, default 7 days instead of 365),
    and times are timezone-aware UTC (naive local time made tokens live 5.5h
    longer than intended in IST).
    """
    if isinstance(user, Student):
        user_id, user_type = user.rollno, "student"
    elif isinstance(user, Staff):
        user_id, user_type = user.id, "staff"
    else:
        user_id, user_type = user.id, "admin"
    now = datetime.now(dt_timezone.utc)
    payload = {
        "id": user_id,
        "user_type": user_type,
        "iat": now,
        "exp": now + timedelta(hours=settings.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, settings.JWT_ACCESS_SECRET, algorithm=JWT_ALGORITHM)


class IsAuthenticated(authentication.BaseAuthentication):
    """JWT bearer authentication. (Historic name kept: it is imported everywhere.)"""

    def authenticate_header(self, request):
        # Makes DRF answer 401 (not 403) when authentication fails.
        return 'Bearer realm="api"'

    def authenticate(self, request):
        header = request.META.get("HTTP_AUTHORIZATION", "")
        parts = header.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise exceptions.AuthenticationFailed("Missing or malformed Authorization header")
        try:
            payload = jwt.decode(
                parts[1],
                settings.JWT_ACCESS_SECRET,
                algorithms=[JWT_ALGORITHM],          # a list: never accept alg=none etc.
                options={"require": ["exp", "id", "user_type"]},
            )
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed("Token expired")
        except jwt.InvalidTokenError:
            raise exceptions.AuthenticationFailed("Invalid token")

        user_type = payload["user_type"]
        model, field = {
            "student": (Student, "rollno"),
            "staff": (Staff, "id"),
            "admin": (Admin, "id"),
        }.get(user_type, (None, None))
        if model is None:
            raise exceptions.AuthenticationFailed("Invalid token")
        try:
            user = model.objects.get(**{field: payload["id"]})
        except (model.DoesNotExist, ValueError):
            raise exceptions.AuthenticationFailed("User no longer exists")
        user.user_type = user_type
        user.is_authenticated = True
        return (user, parts[1])


JWTAuthentication = IsAuthenticated  # clearer alias for new code


# -------------------------------------------------------------------- devices
class DeviceUser:
    """The 'user' a device request runs as."""

    user_type = "device"
    is_authenticated = True
    pk = None

    def __str__(self):
        return "device"


class DeviceKeyAuthentication(authentication.BaseAuthentication):
    """`X-Device-Key` header auth for machines.

    Returns None when the header is absent so the next authenticator (JWT) gets
    a turn; that lets one endpoint accept either a device or a logged-in user.
    """

    def authenticate_header(self, request):
        # DRF takes the 401 challenge from the FIRST authentication class. Without
        # this, failed logins on device-or-user endpoints came back as 403.
        return 'Bearer realm="api", DeviceKey header="X-Device-Key"'

    def authenticate(self, request):
        key = request.META.get("HTTP_X_DEVICE_KEY")
        if key is None:
            return None
        expected = settings.DEVICE_API_KEY
        # compare_digest: constant-time, so the key can't be guessed byte by byte
        if not expected or not hmac.compare_digest(key.encode(), expected.encode()):
            raise exceptions.AuthenticationFailed("Invalid device key")
        return (DeviceUser(), None)


DEVICE_OR_USER = [DeviceKeyAuthentication, IsAuthenticated]


# ----------------------------------------------------------- role permissions
def _role(request):
    return getattr(request.user, "user_type", None)


class IsAdminOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return _role(request) == "admin"


class IsStaffOrStudentOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return _role(request) in ("staff", "student")


class IsStaffOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return _role(request) == "staff"


class IsDevice(permissions.BasePermission):
    def has_permission(self, request, view):
        return _role(request) == "device"


class AttendancePermission(permissions.BasePermission):
    """GET: a student reads their own attendance.
    POST OD: staff only (was: anyone on the internet, no login).
    POST video/camera: the attendance device service only (was: anyone)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role == "student"
        if request.method == "POST":
            action = view.kwargs.get("action")
            if action == "OD":
                return role == "staff"
            if action in ("video", "camera"):
                return role == "device"
        return False


class MarkPermission(permissions.BasePermission):
    """GET: students (own marks) and staff. PATCH/PUT: staff only (was: students too)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method in permissions.SAFE_METHODS:
            return role in ("student", "staff")
        return role == "staff"


class MaterialPermission(permissions.BasePermission):
    """GET: students and staff. Upload/delete: staff only (was: students too)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method in permissions.SAFE_METHODS:
            return role in ("student", "staff")
        return role == "staff"


class InteractionPermission(permissions.BasePermission):
    """GET: any logged-in person. POST (camera zip upload): device only (was: anyone)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("student", "staff", "admin")
        if request.method == "POST":
            return role == "device"
        return False


class NotificationPermission(permissions.BasePermission):
    """emergency: admins (from the admin page) or devices.
    panic / unauthorized: devices (hardware buttons, cameras) or admins.
    Previously all three could be triggered by anyone, with no login."""

    def has_permission(self, request, view):
        return _role(request) in ("admin", "device")


class EventPermission(permissions.BasePermission):
    """GET: students. POST: staff (was: students could create events)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role == "student"
        if request.method == "POST":
            return role == "staff"
        return False


class FeedbackPermission(permissions.BasePermission):
    """POST: students give feedback. GET: staff read it (was: students could read
    every comment on every subject)."""

    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "POST":
            return role == "student"
        if request.method == "GET":
            return role == "staff"
        return False


class SubjectImagePermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("student", "staff")
        if request.method == "POST":
            return role in ("device", "staff")
        return False


class ResourcePermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("admin", "staff")
        if request.method == "POST":
            return role == "staff"
        if request.method == "PATCH":
            return role == "admin"
        return False


class UsageHistoryPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("admin", "staff")
        if request.method == "PATCH":
            return role == "staff"
        return False


class HomeWorkPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("student", "staff")
        if request.method == "POST":
            return role == "staff"
        return False


class HomeWorkSubmissionPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("student", "staff")
        if request.method == "POST":
            return role == "student"
        if request.method in ("PATCH", "PUT"):
            return role == "staff"
        return False


class DoubtPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        role = _role(request)
        if request.method == "GET":
            return role in ("student", "staff")
        if request.method == "POST":
            return role == "student"
        return False


# ------------------------------------------------------------- object checks
def can_access_subject(user, subject: Subject) -> bool:
    """Admins: any subject. Staff: subjects they teach. Students: their class's subjects."""
    role = getattr(user, "user_type", None)
    if role == "admin":
        return True
    if role == "staff":
        return subject.staff_id == user.pk
    if role == "student":
        return user.klass_id is not None and subject.klass_id == user.klass_id
    return False


def get_subject_or_403(user, subject_id, *, teaching=False) -> Subject:
    """Load a subject the caller may access, else raise 404/403.

    teaching=True: the caller must be the staff member who teaches it (for writes).
    """
    try:
        subject = Subject.objects.select_related("klass", "staff").get(id=subject_id)
    except (Subject.DoesNotExist, ValueError, TypeError):
        raise exceptions.NotFound("Subject not found")
    if teaching:
        if getattr(user, "user_type", None) != "staff" or subject.staff_id != user.pk:
            raise exceptions.PermissionDenied("Only the staff member teaching this subject can do that.")
    elif not can_access_subject(user, subject):
        raise exceptions.PermissionDenied("You are not part of this subject.")
    return subject
