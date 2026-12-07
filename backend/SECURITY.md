# ClassTrack Backend: Security Review & Fixes (2026-12-07)

This document records **every security change** made to the backend: what was wrong,
how it could be abused, what was changed, and which test proves it. It also teaches the
concepts behind each fix, so the same mistakes don't come back.

* Original code (before any change): `D:\done\backend_backup_2026-12-07\`
* Regression tests: `security_tests/` (35 tests). How to run them: [section 13](#13-running-the-tests)

---

## ⚠️ Things YOU must do (I could not do these for you)

| # | Action | Why |
|---|---|---|
| 1 | ~~Rotate the Google API keys~~ **Decision (2026-12-07): keep the existing keys.** | They now live only in `.env`. Accepted risk: anyone who saw the old source still has working keys. If you see unexpected Google Cloud usage, rotate them then. |
| 2 | Give `DEVICE_API_KEY` (from `.env`) to the **Flask camera service** and the **panic-button firmware**. They must send it as the header `X-Device-Key`. | Those endpoints no longer accept anonymous requests (see §4). Until the devices send the key, camera attendance, interaction tracking and panic alerts are rejected with 401. |
| 3 | Tell users to **log in again**. | `JWT_ACCESS_SECRET` was rotated, so every old token (including tokens stored by the MCP server) is invalid. |
| 4 | Ask everyone to **change the default password** `Changeme@123` (new endpoint, §9). | It's the same for every account and visible in the source code. |
| 5 | Before going live: set `DEBUG=False` and real `ALLOWED_HOSTS` / `CORS_ALLOWED_ORIGINS` in `.env`. | §11 |
| 6 | Keep `.env` and `fcm_config.json` out of any git repo (a `.gitignore` was added). | `fcm_config.json` is a Firebase service-account **private key**. |

The old `.env` values (old secrets) are still in the backup folder. Delete that folder
once you're happy with the changes.

---

## Concepts first (2 minutes)

**Authentication vs. authorization.**
*Authentication* answers "who are you?" (the JWT, the device key).
*Authorization* answers "are you allowed to do *this*?".
Most bugs below are authorization bugs: the API knew who you were and let you do things anyway.

**Role checks vs. object checks.**
"Is this user a staff member?" is a *role check*. "Does this staff member teach *this*
subject?" is an *object check*. The old code had only role checks, so any staff member
could edit any class's marks, and any student could read any class's data. The OWASP API
Top 10 calls this **Broken Object Level Authorization (BOLA)**, the #1 API vulnerability.

**Secrets belong in configuration, not code.** Code gets copied, shared, pushed and
screenshotted. Configuration (`.env`) stays on the server.

**Defence in depth.** The MCP server hides tools by role *and* Django enforces the rules
again. If one layer has a bug, the other still holds.

---

## 1. Hard-coded Google API keys

**Was:** `features/views.py` contained `API_KEY = 'AIza…'` (YouTube) and
`genai.configure(api_key="AIza…")` (Gemini).
**Risk:** anyone with the source can run up charges or exhaust your quota.
**Fix:** keys moved to `.env` → `settings.GEMINI_API_KEY` / `settings.YOUTUBE_API_KEY`.
**Test:** `test_1_no_google_api_keys_in_source` scans every `.py` for Google key patterns.
**Decision:** the owner chose to keep the existing keys rather than rotate them (accepted risk, see the table above).

## 2. JWT signing secret printed and weak

**Was:** `generate_token()` and `IsAuthenticated.authenticate()` did
`print(settings.JWT_ACCESS_SECRET)`, so the secret ended up in every server log. It was
also only 22 characters, beginning with an English word.
**Risk:** the JWT secret is the master key. With it anyone can mint
`{"id": "admin", "user_type": "admin"}` and *be* the admin.
**Fix:** prints removed; secret rotated to 64 random characters (`secrets.token_urlsafe(48)`);
`SECRET_KEY` (Django's `django-insecure-…` one) rotated too. Decoding now passes
`algorithms=["HS256"]` as a list and requires `exp`, `id` and `user_type` claims.
**Tests:** `test_2_jwt_secret_never_printed`, `test_2_jwt_secret_is_strong`,
`test_2_forged_tokens_are_rejected` (a token signed with a guessed secret, and an
`alg: none` token, both get 401).

## 3. Login tokens valid for 365 days

**Was:** `exp = datetime.now() + 365 days`. A stolen token worked for a year. Also,
`datetime.now()` is *naive local time* (IST) but JWT treats it as UTC, so tokens actually
lived 5.5 hours longer than written.
**Fix:** `JWT_EXPIRY_HOURS` in `.env` (default 168 = 7 days), timezone-aware UTC
timestamps, plus an `iat` (issued-at) claim.
**Tests:** `test_3_tokens_expire_within_a_week`, `test_3_expired_token_rejected`.

## 4. Endpoints anyone could call without logging in

| Endpoint | Was | Now |
|---|---|---|
| `features/notification/emergency/` | anyone could push "Emergency!!" to **every phone** | admin login or device key |
| `features/notification/panic/`, `…/unauthorized/` | anyone | device key or admin |
| `student/attendance/OD/` | anyone could mark anyone On Duty | staff who **teaches** the subject |
| `student/attendance/video/`, `…/camera/` | anyone could upload files and trigger ML jobs | device key |
| `features/interaction/` (POST) | anyone | device key |
| `features/query/` (chatbot) | anyone could spend the Gemini/YouTube quota and read any course PDF by id | login + must belong to the material's subject |

**How devices authenticate.** Cameras and panic buttons can't type a password, so they
get a shared secret instead (`DEVICE_API_KEY`), sent as a header:

```bash
curl -X POST http://SERVER/api/features/notification/panic/ \
     -H "X-Device-Key: <DEVICE_API_KEY>" -H "Content-Type: application/json" \
     -d '{"btn_id": "B12"}'
```

Implementation (`user_manager/authentication.py`):
* `DeviceKeyAuthentication` compares the header with `hmac.compare_digest`, a
  *constant-time* comparison, so attackers can't learn the key from response timing.
* If the header is **absent** it returns `None`, and DRF moves on to the next
  authenticator (JWT). That's how one endpoint accepts *either* a device or a user:
  `authentication_classes = DEVICE_OR_USER`.
* `authenticate_header()` makes failures return **401** (DRF takes the challenge from
  the *first* authenticator; without it you get 403).

The cron job that starts the camera (`utils/cron_job.py`) now also sends `X-Device-Key`,
so the Flask service can verify the backend is the one calling it.

**Frontend change:** `frontend/src/components/LPC.jsx` now sends the `Authorization`
header to the chatbot. Nothing else in the frontend needed changing.

**Tests:** `test_4_*` (anonymous → 401, wrong role → 403, wrong key → 401, right key or
role → passes).

## 5. Students could change marks

**Was:** `MarkAPIView` used `IsStaffOrStudentOnly` for both GET and PATCH, and PATCH
looked up `Mark.objects.filter(id=id)`. So any student could
`PATCH /api/student/mark/<id>/ {"secured": 100}`, on their own marks or anyone's.
`ExcelMarkAPIView` (bulk upload) had the same hole. Any staff member could also edit
any subject's marks.
**Fix:**
* `MarkPermission`: GET for students and staff, writes **staff only**.
* Writes use `Mark.objects.filter(id=id, subject__staff=user)`. A mark of a subject you
  don't teach is simply "not found" (404). That leaks less than 403 ("it exists, but not
  for you").
* Staff GET requires teaching the subject; students only ever get their own rows.
* Excel import/export: `IsStaffOnly` plus teaching check plus validated `exam` value.

**Tests:** `test_5_*`.

## 6. Object-level authorization everywhere (BOLA)

One reusable helper in `user_manager/authentication.py`:

```python
def get_subject_or_403(user, subject_id, *, teaching=False) -> Subject:
    # admin: any subject · staff: subjects they teach · student: their class's subjects
    # teaching=True: only the staff member who teaches it (for writes)
```

Applied to:

| Area | Rule now |
|---|---|
| Materials | read: subject members · upload/delete: teaching staff (**students could upload/delete before**). DELETE also had a bug: `get_object` returned a queryset |
| Homework | read: subject members · create: teaching staff |
| Homework submissions | list: subject members · submit: own class only · grade: teaching staff, and only `grade`/`feedback` can change |
| Doubts & answers | subject members; personal doubts only for the asking student and the teacher |
| Subject attendance | teaching staff only |
| Feedback | write: students of the class · read: teaching staff (**students could read every comment of every subject**) |
| Events | create: staff only (students could create events) |
| Interaction / subject images | subject members (+ admins) |
| Resource bookings | staff can only mark **their own** bookings returned |
| `POST user/subject/` | removed: it could only crash with a 500 |

**Important pattern.** Many views wrap everything in `try: … except Exception: return 400`.
That also catches DRF's `PermissionDenied`/`NotFound`, which would turn every 403 into a
vague 400. Each of those blocks now starts with `except APIException: raise`, so
permission errors pass through.

**Tests:** `test_6_*`.

## 7. Profile mass-assignment

**Was:** `PATCH /api/user/profile/` used serializers with every field writable. A
student could change their own `rollno` or `name`. A staff member could change `id`,
which is the **primary key**, so Django silently *created a second staff row*.
**Fix:** `read_only_fields` on the serializers (`rollno`, `name`, `klass`, `category` for
students; `id`, `name` for staff; `id` for admins). Profile photo and FCM token stay
editable.
**Tests:** `test_7_*`.

## 8. Login: user enumeration and brute force

**Was:** unknown id → `404 User Not Found`, wrong password → `400 Invalid Credentials`.
An attacker could list valid roll numbers, then guess passwords with no limit.
**Fix (`user_manager/views.py`, `user_manager/throttles.py`):**
* The same `400 Invalid Credentials` in both cases. For unknown users we still run
  `check_password` against a dummy hash, so **response time** doesn't give it away either.
* `LoginRateThrottle`: 10 attempts per minute (`LOGIN_RATE_LIMIT`) per **IP + account**.
  Why not per IP? A whole college often shares one public IP; a per-IP limit would lock
  out a class logging in together. Per IP+account stops guessing *one* account's password
  without punishing anyone else.

**Tests:** `test_8_unknown_user_and_wrong_password_look_identical`,
`test_8_login_is_rate_limited_per_account`.

## 9. Default password and no way to change it

Every account is created with `Changeme@123` (model default), and the admin form hides
the password field, so nobody could ever change it.
**Fix:** new endpoint `POST /api/user/change-password/` with
`{"old_password": "...", "new_password": "..."}`. It checks the old password, runs
Django's password validators (length, common passwords, numeric-only, similarity), and is
rate-limited.
**Test:** `test_9_change_password_flow`.
**Recommended next step:** a "change your password" screen in the frontend, shown on
first login.

## 10. Removed unsafe helper

`AuthHelper.get_user_id()` decoded tokens with `verify=False`, i.e. it **trusted
unsigned data**. It was unused, so it was deleted before someone could start using it.

## 11. Production settings (`HacktivateBackend/settings.py`)

* `ALLOWED_HOSTS` comes from `.env` (any host only when `DEBUG=True`).
* CORS: was "every website may call this API with credentials". Now
  `CORS_ALLOWED_ORIGINS` from `.env` (Vite's 5173/4173 by default). Allow-all remains
  only as a DEBUG convenience when no list is set.
* With `DEBUG=False`: secure cookies, HSTS, `nosniff`, and `X-Forwarded-Proto` support
  behind a TLS proxy.

## 12. Bugs found along the way (not security, but fixed)

| Bug | Effect | Fix |
|---|---|---|
| `cron_job.triggerCamera` put a `Subject` object and a `datetime` into `json=` | **The scheduled camera trigger never worked.** Serialization raised every time and a bare `except: pass` hid it | send `subject.id` and an ISO time string; log errors |
| OD: `update_or_create(..., status=2)` | marking OD on a period where the student was Absent crashed (unique constraint), so OD silently failed | `defaults={'status': 2}` |
| camera/video/interaction upload without a file | answered `201 Success` with nothing processed | `400 "zip_file is required"` |
| Feedback summary with an empty comment | `None + str` crash → 400 | handled |

### A lesson from this work: star imports

The views do `from user_manager.authentication import *`, which imports **everything**
that module imported too. My first rewrite imported Python's `datetime.timezone`, which
replaced Django's `timezone` inside `student_manager/views.py` and broke the attendance
page (`timezone.now()` → `AttributeError`). The fix keeps the module exporting exactly the
same names as before; a script verified that no old name went missing or changed.
**Takeaways:** avoid `import *` in new code, and **always test that the right user still
gets in**, not only that the wrong one is kept out. That's why `test_10_core_reads_still_work`
exists: it opens 36 normal screens as student, staff and admin and expects 200 everywhere.

---

## 13. Running the tests

The tests run against the **real** backend, but `devtools/run_test_backend.py` makes it
safe and light:

* serves a **copy** of `db.sqlite3` (your data is untouched)
* stubs Firebase (no real push notifications), insightface/YOLO/cv2 (no ML), and
  Gemini/YouTube (no paid calls), and disables the camera scheduler
* sets `TEST_PASSWORD` on the accounts listed in `devtools/test_accounts.env` (in the copy only;
  that file is git-ignored, copy `devtools/test_accounts.example.env` to create it)

```bash
cd backend
pip install Django==5.1.2 djangorestframework==3.15.2 django-cors-headers==4.9.0 \
    python-decouple PyJWT APScheduler openpyxl numpy requests PyPDF2 pillow celery pytest
python devtools/run_test_backend.py            # terminal 1 (port 8765)
python -m pytest security_tests -v             # terminal 2  → 35 passed
cd ../mcp_server && uv run pytest -v           # MCP end-to-end → 11 passed
```

## Files changed

| File | Change |
|---|---|
| `.env` | rotated `SECRET_KEY`, `JWT_ACCESS_SECRET`; added Google keys, `DEVICE_API_KEY`, `JWT_EXPIRY_HOURS`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` |
| `.env.example`, `.gitignore` | new |
| `HacktivateBackend/settings.py` | §3 §4 §8 §11 |
| `user_manager/authentication.py` | rewritten: JWT, device auth, role permissions, object checks |
| `user_manager/throttles.py` | new: per-account login throttling |
| `user_manager/views.py` | login hardening, change-password, subject POST removed |
| `user_manager/serializers.py` | read-only profile fields |
| `user_manager/urls.py` | `change-password/` |
| `user_manager/helper_functions.py` | removed `verify=False` decoder |
| `student_manager/views.py` | object checks, marks, materials, homework, doubts, OD fix, upload checks |
| `features/views.py` | keys from settings, auth on notifications/chatbot/interaction, feedback/events/bookings rules |
| `utils/cron_job.py` | working camera trigger + device key |
| `devtools/run_test_backend.py`, `security_tests/` | new |
| `frontend/src/components/LPC.jsx` | chatbot sends the login token |

## Known remaining risks (not fixed)

* **Uploaded files are not validated** (type/size) and are served from `/media/`. In
  production, serve media from a separate domain or object storage, and restrict file
  types.
* **The JWT lives in `localStorage`** in the frontend, so an XSS bug could steal it.
  HttpOnly cookies would be stronger but need frontend and CSRF changes.
* **One shared device key** for all devices. Per-device keys (a `Device` model with
  hashed keys) would let you revoke a single stolen camera.
* **No refresh tokens:** after 7 days users log in again.
* `CameraMapping`, `PanicBtnMapping` and the Flask service weren't reviewed (the Flask
  code isn't in this repository).

## AI outage resilience (Gemini / YouTube)

**Found via the MCP:** with the Gemini API key rejected by Google (`403 Permission denied on the
service`), `GET /api/features/feedback/<id>/` answered **400 "Invalid details"** for every subject.
The feedback loaded fine; only the optional AI summary failed, and the broad `except` turned that
into a misleading error.

**Fix (`features/views.py`):**
- `ask_gemini()` wraps every Gemini call and raises `AIUnavailable`, an HTTP **503** with a clear message.
- Feedback catches it: the feedback and rating are always returned, `summary` is `null` and
  `summary_unavailable` explains why.
- The study assistant (`/features/query/`) answers 503 "AI service unavailable" instead of 400.
- `youtube_links()`: if the YouTube search fails, the answer comes back with no video links.

**Tests:** `security_tests/test_security.py::test_11_*`. The test backend's Gemini stub fails while
`devtools/.ai_down` exists, which simulates the outage.

**Still to do (owner):** the current `GEMINI_API_KEY` is rejected by Google, so AI summaries and the
study assistant stay unavailable until it's fixed:
1. Open https://aistudio.google.com/apikey with the Google account that owns the key and check that it's listed and active.
2. If it's missing or flagged (a key that was committed in source code can be auto-disabled), create a new one there.
3. In Google Cloud Console → APIs & Services, make sure "Generative Language API" is enabled for that project.
4. Put the key in `backend/.env` as `GEMINI_API_KEY=...`; the dev server picks up the change after a restart.
Note that `gemini-1.5-flash` may also need updating to a current model name.


## Pausing computer vision (`VISION_ENABLED`)

`VISION_ENABLED=False` in `.env` (default `True`) starts the backend without InsightFace, YOLO,
PyTorch or OpenCV: about 112 MB of memory instead of about 710 MB, and a 2.5 s startup instead of 7.5 s.
- `utils/attendance_ml.py` and `utils/interaction_ml.py` import and load the models only when it's enabled.
- The camera scheduler (`utils/cron_job.py`) adds no capture jobs; the nightly interaction job still runs.
- `POST attendance/video|camera/` and `POST features/interaction/` answer **503** "paused".
- The `post_save` hook that encodes a student's profile photo is skipped.

**A bug this fixed:** `attendance_ml.py` loaded the face model and then set `app = None`, so every
face-recognition call crashed. That included saving a student's profile photo, which went through the
hook. The line is gone: with vision enabled the model is kept, and with it disabled the hook is skipped.
`devtools/run_test_backend.py` forces `VISION_ENABLED=True`, because the libraries are stubbed there.
