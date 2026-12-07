"""One test (or more) per finding in SECURITY.md. Numbers match the sections there."""

import base64
import json
import re
import sqlite3
import time
from datetime import date, timedelta

import jwt
import pytest
import requests

from .conftest import (
    ADMIN, BACKEND_DIR, BASE, OTHER_STUDENT, PASSWORD, STAFF, STUDENT, Api, env_value, login,
)


def decode_unverified(token):
    return jwt.decode(token, options={"verify_signature": False})


# ---------------------------------------------------------- 1. hard-coded API keys
def test_1_no_google_api_keys_in_source():
    offenders = []
    for path in BACKEND_DIR.rglob("*.py"):
        if "backup" in str(path) or ".venv" in str(path):
            continue
        if re.search(r"AIza[0-9A-Za-z_\-]{35}", path.read_text(encoding="utf-8", errors="ignore")):
            offenders.append(str(path))
    assert offenders == []


# --------------------------------------------------- 2. JWT secret printed / weak
def test_2_jwt_secret_never_printed():
    for path in BACKEND_DIR.rglob("*.py"):
        if "backup" in str(path):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        assert not re.search(r"print\([^)]*JWT_ACCESS_SECRET", text), path


def test_2_jwt_secret_is_strong():
    secret = env_value("JWT_ACCESS_SECRET")
    assert len(secret) >= 32


def test_2_forged_tokens_are_rejected(anon):
    payload = {"id": "admin", "user_type": "admin", "exp": int(time.time()) + 3600}
    forged = jwt.encode(payload, "guessed-secret", algorithm="HS256")
    assert Api(forged).get("dashboard/top-stats/").status_code == 401
    # "alg": "none" token (no signature at all)
    header = base64.urlsafe_b64encode(b'{"alg":"none","typ":"JWT"}').rstrip(b"=").decode()
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()
    assert Api(f"{header}.{body}.").get("dashboard/top-stats/").status_code == 401


# --------------------------------------------------------- 3. 365-day tokens
def test_3_tokens_expire_within_a_week():
    claims = decode_unverified(login(*STAFF))
    lifetime = claims["exp"] - claims["iat"]
    assert 0 < lifetime <= 7 * 24 * 3600


def test_3_expired_token_rejected():
    secret = env_value("JWT_ACCESS_SECRET")
    old = jwt.encode({"id": STAFF[1], "user_type": "staff","exp": int(time.time()) - 10}, secret, algorithm="HS256")
    assert Api(old).get("user/profile/").status_code == 401


# ------------------------------------------------ 4. unauthenticated endpoints
@pytest.mark.parametrize("action", ["emergency", "panic", "unauthorized"])
def test_4_notifications_need_admin_or_device(action, anon, student, staff):
    body = {"message": "security test", "btn_id": "none"}
    assert anon.post(f"features/notification/{action}/", json=body).status_code == 401
    assert student.post(f"features/notification/{action}/", json=body).status_code == 403
    assert staff.post(f"features/notification/{action}/", json=body).status_code == 403


def test_4_emergency_works_for_admin_and_device(admin, device):
    assert admin.post("features/notification/emergency/", json={"message": "drill"}).status_code == 200
    assert device.post("features/notification/emergency/", json={"message": "drill"}).status_code == 200


def test_4_wrong_device_key_rejected():
    bad = Api(headers={"X-Device-Key": "not-the-key"})
    assert bad.post("features/notification/emergency/", json={"message": "x"}).status_code == 401


@pytest.mark.parametrize("action", ["video", "camera"])
def test_4_camera_uploads_need_device_key(action, anon, staff, device, staff_subject):
    assert anon.post(f"student/attendance/{action}/").status_code == 401
    assert staff.post(f"student/attendance/{action}/").status_code == 403
    # with the key it passes auth and fails later on the missing file (400, not 401/403)
    assert device.post(f"student/attendance/{action}/", data={"subject": staff_subject["id"]}).status_code == 400


def test_4_interaction_upload_needs_device_key(anon, student, device):
    assert anon.post("features/interaction/").status_code == 401
    assert student.post("features/interaction/").status_code == 403
    assert device.post("features/interaction/").status_code == 400


def test_4_chatbot_needs_login(anon, student):
    body = {"fileID": "general", "question": "What is recursion?"}
    assert anon.post("features/query/", json=body).status_code == 401
    assert student.post("features/query/", json=body).status_code == 200


def _od_fixture():
    """A (subject_id, date) where STUDENT is marked Absent in a subject STAFF teaches."""
    con = sqlite3.connect(f"file:{BACKEND_DIR / 'db.sqlite3'}?mode=ro", uri=True)
    row = con.execute("""
        SELECT a.subject_id, a.date FROM student_manager_attendance a
        JOIN user_manager_subject s ON s.id = a.subject_id
        JOIN user_manager_student st ON st.id = a.student_id
        JOIN features_timetable t ON t.subject_id = s.id
        WHERE s.staff_id = ? AND st.rollno = ? AND a.status = 0
        LIMIT 1""", (STAFF[1], int(STUDENT[1]))).fetchone()
    con.close()
    return row


def test_4_on_duty_needs_teaching_staff(anon, student, other_staff, staff):
    subject_id, day = _od_fixture()
    body = {"subject": subject_id, "rollno": int(STUDENT[1]), "date": day}
    assert anon.post("student/attendance/OD/", json=body).status_code == 401
    assert student.post("student/attendance/OD/", json=body).status_code == 403
    assert other_staff.post("student/attendance/OD/", json=body).status_code == 403
    # also the functional fix: this student already has an "Absent" row that day,
    # which used to crash with an IntegrityError
    r = staff.post("student/attendance/OD/", json=body)
    assert r.status_code == 201, r.text
    records = Api(login(*STUDENT)).get(f"student/attendance/{day}/").json()
    assert any(rec["status"] == 2 for rec in records)


# ------------------------------------------------------- 5. students editing marks
def test_5_student_cannot_patch_marks(student, staff_subject):
    own = student.get(f"student/mark/{staff_subject['id']}/").json()
    assert own, "fixture: student should have marks"
    r = student.patch(f"student/mark/{own[0]['id']}/", json={"secured": 100})
    assert r.status_code == 403


def test_5_staff_cannot_patch_other_staffs_marks(other_staff, staff, staff_subject):
    mark = staff.get(f"student/mark/{staff_subject['id']}/").json()[0]
    assert other_staff.patch(f"student/mark/{mark['id']}/", json={"secured": 1}).status_code == 404
    assert staff.patch(f"student/mark/{mark['id']}/", json={"secured": 55, "total": 100}).status_code == 200


def test_5_staff_cannot_read_other_subjects_marks(staff, foreign_subject):
    assert staff.get(f"student/mark/{foreign_subject['id']}/").status_code == 403


def test_5_student_only_sees_own_marks(student, staff_subject):
    marks = student.get(f"student/mark/{staff_subject['id']}/").json()
    assert {str(m["student"]["rollno"]) for m in marks} == {STUDENT[1]}


def test_5_excel_marks_staff_only(student, other_staff, staff_subject):
    assert student.get(f"student/mark/excel/{staff_subject['id']}/").status_code == 403
    assert student.patch(f"student/mark/excel/{staff_subject['id']}/").status_code == 403
    assert other_staff.get(f"student/mark/excel/{staff_subject['id']}/").status_code == 403


# ------------------------------------------------- 6. object-level authorization
def test_6_students_cannot_upload_or_delete_materials(student, staff_subject):
    files = {"file": ("x.txt", b"x")}
    r = student.post(f"student/material/{staff_subject['id']}/", files=files,
                     data={"name": "evil", "category": 0})
    assert r.status_code == 403
    assert student.delete("student/material/1/").status_code == 403


def test_6_other_class_cannot_read_subject_data(other_student, staff_subject):
    sid = staff_subject["id"]
    for path in (f"student/material/{sid}/", f"student/homework/{sid}/",
                 f"student/doubt/{sid}/common/", f"features/interaction/{sid}/"):
        assert other_student.get(path).status_code == 403, path


def test_6_staff_cannot_view_other_subjects_attendance(staff, foreign_subject, staff_subject):
    assert staff.get(f"student/sub-attendance/{foreign_subject['id']}/overall/").status_code == 403
    # positive case too: a lock that also keeps out the owner is a broken feature
    assert staff.get(f"student/sub-attendance/{staff_subject['id']}/overall/").status_code == 200


def test_6_events_created_by_staff_only(student, staff):
    body = {"title": "t", "date": str(date.today() + timedelta(days=30)), "description": "d",
            "year": 1, "department": "CSE"}
    assert student.post("features/events/", json=body).status_code == 403
    assert staff.post("features/events/", json=body).status_code == 201


def test_6_feedback_readable_by_teaching_staff_only(student, other_staff, staff, staff_subject):
    sid = staff_subject["id"]
    assert student.get(f"features/feedback/{sid}/").status_code == 403
    assert other_staff.get(f"features/feedback/{sid}/").status_code == 403
    assert staff.get(f"features/feedback/{sid}/").status_code == 200


def test_6_homework_only_for_own_subjects(other_staff, staff_subject):
    body = {"subject_id": staff_subject["id"], "title": "x", "description": "y",
            "due_at": "2030-01-01T10:00:00"}
    assert other_staff.post("student/homework/", json=body).status_code == 403


def test_6_cannot_return_someone_elses_booking(other_staff, staff):
    bookings = staff.get("features/resource-usage/").json()
    assert bookings
    assert other_staff.patch(f"features/resource-usage/{bookings[0]['id']}/", json={}).status_code == 404


def test_6_subject_create_endpoint_removed(staff):
    assert staff.post("user/subject/", json={}).status_code == 405


# ------------------------------------------------------ 7. profile mass assignment
def test_7_student_cannot_change_rollno_or_class(student):
    before = student.get("user/profile/").json()
    student.patch("user/profile/", json={"rollno": 999999, "name": "Hacker", "category": 4})
    after = student.get("user/profile/").json()
    assert after["rollno"] == before["rollno"] and after["name"] == before["name"]
    assert after["category"] == before["category"]


def test_7_staff_cannot_change_primary_key(staff):
    staff.patch("user/profile/", json={"id": "PWNED"})
    assert staff.get("user/profile/").json()["id"] == STAFF[1]
    assert requests.post(BASE + "user/login/", json={"id": "PWNED", "user_type": "staff",
                                                    "password": PASSWORD}).status_code == 400


# ------------------------------------------------------------- 8. login hardening
def test_8_unknown_user_and_wrong_password_look_identical():
    unknown = requests.post(BASE + "user/login/", json={"id": "nobody", "user_type": "staff", "password": "x"})
    wrong = requests.post(BASE + "user/login/", json={"id": "IT333", "user_type": "staff", "password": "x"})
    assert unknown.status_code == wrong.status_code == 400
    assert unknown.json() == wrong.json()


def test_8_login_is_rate_limited_per_account():
    codes = [requests.post(BASE + "user/login/", json={"id": "ratelimit-probe", "user_type": "staff",
                                                       "password": "x"}).status_code
             for _ in range(70)]
    assert 429 in codes
    # a different account from the same IP is not locked out
    assert requests.post(BASE + "user/login/", json={"id": ADMIN[1], "user_type": "admin",
                                                    "password": PASSWORD}).status_code == 200


# ------------------------------------------------------------ 9. change password
def test_9_change_password_flow():
    token = login(*OTHER_STUDENT)
    api = Api(token)
    assert api.post("user/change-password/", json={"old_password": "wrong", "new_password": "N3w-Strong-pass!"}).status_code == 400
    assert api.post("user/change-password/", json={"old_password": PASSWORD, "new_password": "123"}).status_code == 400
    assert api.post("user/change-password/", json={"old_password": PASSWORD, "new_password": "N3w-Strong-pass!"}).status_code == 200
    assert requests.post(BASE + "user/login/", json={"id": OTHER_STUDENT[1], "user_type": "student",
                                                    "password": PASSWORD}).status_code == 400
    new_token = login(OTHER_STUDENT[0], OTHER_STUDENT[1], "N3w-Strong-pass!")
    # restore so the suite can run again
    assert Api(new_token).post("user/change-password/", json={"old_password": "N3w-Strong-pass!",
                                                             "new_password": PASSWORD}).status_code == 200


# ------------------------------------------- 10. nothing legitimate got locked out
def test_10_core_reads_still_work(student, staff, admin, staff_subject):
    """Every normal screen of the app, for each role, must still answer 200.
    (This catches regressions like a broken import that the 403 tests can't see.)"""
    sid = staff_subject["id"]
    hw = staff.get(f"student/homework/{sid}/").json()
    checks = {
        student: ["user/profile/", "user/subject/", "features/timetable/1/", "student/attendance/",
                  f"student/mark/{sid}/", f"student/material/{sid}/", f"student/homework/{sid}/",
                  f"student/doubt/{sid}/common/", f"student/doubt/{sid}/personal/",
                  f"features/interaction/{sid}/", "features/events/", f"student/subject-image/{sid}/"],
        staff: ["user/profile/", "user/subject/", "features/timetable/1/",
                f"student/sub-attendance/{sid}/overall/", f"student/sub-attendance/{sid}/2024-08-05/",
                f"student/mark/{sid}/", f"student/mark/excel/{sid}/", f"student/material/{sid}/",
                f"student/doubt/{sid}/personal/", f"features/feedback/{sid}/",
                "features/resource/", "features/resource-usage/"]
               + ([f"student/homework-submission/{hw[0]['id']}/"] if hw else []),
        admin: ["user/profile/", "dashboard/top-stats/", "dashboard/class-stats/classes/",
                "dashboard/class-stats/1/", f"dashboard/student/{STUDENT[1]}/", f"dashboard/staff/{STAFF[1]}/",
                "features/resource/", "features/resource-usage/", "features/resource-creation/",
                f"features/interaction/{sid}/"],
    }
    failures = []
    for api, paths in checks.items():
        for path in paths:
            r = api.get(path)
            if r.status_code != 200:
                failures.append(f"{path} -> {r.status_code} {r.text[:80]}")
    assert failures == []


# --------------------------------------------------- 11. AI outage resilience
# Found via the MCP: with a rejected Gemini key, GET feedback answered 400
# "Invalid details" for every subject, hiding feedback that loaded fine.
AI_DOWN = BACKEND_DIR / "devtools" / ".ai_down"


@pytest.fixture
def ai_down():
    AI_DOWN.touch()
    try:
        yield
    finally:
        AI_DOWN.unlink(missing_ok=True)


def test_11_feedback_survives_ai_outage(student, staff, staff_subject, ai_down):
    sid = staff_subject["id"]
    assert student.post("features/feedback/", json={"subjectID": sid, "comment": "ai-down test",
                                                    "rating": 4}).status_code == 201
    r = staff.get(f"features/feedback/{sid}/")
    assert r.status_code == 200, r.text
    body = r.json()
    assert any(f["comment"] == "ai-down test" for f in body["feedback"])
    assert body["summary"] is None and "unavailable" in body["summary_unavailable"]


def test_11_feedback_summary_when_ai_up(staff, staff_subject):
    r = staff.get(f"features/feedback/{staff_subject['id']}/")
    assert r.status_code == 200 and r.json()["summary"] == "[stub answer]"


def test_11_chatbot_reports_ai_outage_as_503(student, ai_down):
    r = student.post("features/query/", json={"fileID": "general", "question": "What is recursion?"})
    assert r.status_code == 503 and "Gemini" in r.json()["detail"]
