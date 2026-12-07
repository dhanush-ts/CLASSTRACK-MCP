"""Run the real backend for automated tests, without torch/insightface/Firebase/Gemini.

    python devtools/run_test_backend.py [port]          (default 8765)

What it does:
* copies db.sqlite3 to a temp folder and serves THAT (your real data is untouched)
* replaces firebase_admin, insightface, cv2, ultralytics, google.generativeai and
  googleapiclient with harmless stubs, so no push notification reaches a real phone
  and no paid API is called
* disables the camera cron scheduler
* sets TEST_PASSWORD on the test accounts (in the copy only). The accounts are
  configured in devtools/test_accounts.env (git-ignored; see test_accounts.example.env)

Needs only the light dependencies:
    pip install Django==5.1.2 djangorestframework==3.15.2 django-cors-headers==4.9.0 \
        python-decouple PyJWT APScheduler openpyxl numpy requests PyPDF2 pillow celery
"""

import os
import shutil
import sys
import tempfile
import types
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
PORT = sys.argv[1] if len(sys.argv) > 1 else "8765"
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_accounts import load as _load_accounts  # noqa: E402

_ACC = _load_accounts()
TEST_PASSWORD = _ACC["TEST_PASSWORD"]
TEST_USERS = [("student", int(_ACC["TEST_STUDENT"])), ("student", int(_ACC["TEST_OTHER_STUDENT"])),
              ("staff", _ACC["TEST_STAFF"]), ("staff", _ACC["TEST_OTHER_STAFF"]),
              ("admin", _ACC["TEST_ADMIN"])]

DB_COPY = Path(tempfile.mkdtemp(prefix="classtrack-test-")) / "db.sqlite3"
shutil.copy(BACKEND / "db.sqlite3", DB_COPY)

# DEMO_DATA=1: anonymise the copy (fake names, roll numbers, comments) for screenshots
# and demos. The ids to log in with are written to devtools/.demo_accounts.json.
if os.environ.get("DEMO_DATA") == "1":
    from demo_data import anonymise, write_accounts

    _new = anonymise(DB_COPY, [uid for kind, uid in TEST_USERS if kind in ("student", "staff")])
    TEST_USERS = [(k, _new.get(u, u)) for k, u in TEST_USERS]
    write_accounts(Path(__file__).with_name(".demo_accounts.json"),
                   {"password": TEST_PASSWORD, "student": TEST_USERS[0][1],
                    "staff": TEST_USERS[2][1], "admin": TEST_USERS[4][1]})

# The automated suites log in many times a minute; keep brute-force protection on
# but loose enough for them (unless the caller chose a value).
os.environ.setdefault("LOGIN_RATE_LIMIT", "60/minute")
# The vision libraries are stubbed below, so the camera/interaction endpoints can be
# tested cheaply even when the real .env pauses them (VISION_ENABLED=False).
os.environ.setdefault("VISION_ENABLED", "True")  # pass VISION_ENABLED=False to save ~600 MB


def stub(name, **attrs):
    module = types.ModuleType(name)
    module.__dict__.update(attrs)
    sys.modules[name] = module
    return module


class _Anything:
    def __init__(self, *a, **k): pass
    def __call__(self, *a, **k): return self
    def __getattr__(self, name): return _Anything()


# Firebase: record "sent" notifications instead of sending them
fb = stub("firebase_admin", initialize_app=lambda *a, **k: None)
fb.credentials = stub("firebase_admin.credentials", Certificate=lambda *a, **k: None)
fb.messaging = stub(
    "firebase_admin.messaging",
    Message=_Anything, Notification=_Anything, AndroidConfig=_Anything,
    AndroidNotification=_Anything, MulticastMessage=_Anything,
    send=lambda m: None, send_each_for_multicast=lambda m: None,
)
# Vision / ML
stub("cv2")
stub("insightface").app = stub("insightface.app", FaceAnalysis=_Anything)
stub("ultralytics", YOLO=_Anything)


# Gemini + YouTube
# Tests simulate "Gemini is down" (e.g. a revoked API key) by creating this file.
AI_DOWN_FLAG = Path(__file__).with_name(".ai_down")


class _GeminiModel:
    def __init__(self, *a, **k): pass
    def generate_content(self, *a, **k):
        if AI_DOWN_FLAG.exists():
            raise PermissionError("403 Permission denied on the service. (simulated)")
        if os.environ.get("DEMO_DATA") == "1":  # realistic text for screenshots
            return types.SimpleNamespace(text=(
                "Students appreciate the clear explanations and real-world examples, and find the "
                "lab sessions especially useful. The most common request is for more practice "
                "problems before exams and earlier access to the slides."))
        return types.SimpleNamespace(text="[stub answer]")


google = sys.modules.get("google") or stub("google")
google.generativeai = stub("google.generativeai", configure=lambda **k: None,
                           GenerativeModel=_GeminiModel)


class _YouTube:
    def search(self): return self
    def list(self, **k): return self
    def execute(self):
        return {"items": [{"snippet": {"title": "Stub video"}, "id": {"videoId": "stub"}}]}


stub("googleapiclient").discovery = stub("googleapiclient.discovery", build=lambda *a, **k: _YouTube())

# Django, pointed at the copy
sys.path.insert(0, str(BACKEND))
os.chdir(BACKEND)
settings_module = stub("test_backend_settings")
exec(
    "from HacktivateBackend.settings import *\n"
    f"DATABASES['default']['NAME'] = r'{DB_COPY}'\n"
    "DEBUG = True\n",
    settings_module.__dict__,
)
os.environ["DJANGO_SETTINGS_MODULE"] = "test_backend_settings"

import django  # noqa: E402

django.setup()

import utils.cron_job  # noqa: E402

utils.cron_job.CronJob.startScheduler = staticmethod(lambda: None)

from user_manager.models import Admin, Staff, Student  # noqa: E402

models = {"student": (Student, "rollno"), "staff": (Staff, "id"), "admin": (Admin, "id")}
for user_type, user_id in TEST_USERS:
    model, field = models[user_type]
    user = model.objects.get(**{field: user_id})
    user.password = TEST_PASSWORD  # Model.save() hashes it
    user.save()

print(f"Test backend on http://127.0.0.1:{PORT}  (db copy: {DB_COPY})", flush=True)

from django.core.management import call_command  # noqa: E402

call_command("runserver", f"127.0.0.1:{PORT}", use_reloader=False, use_threading=True)
