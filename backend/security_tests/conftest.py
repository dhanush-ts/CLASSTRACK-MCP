"""Fixtures for the security regression tests.

Start the test backend first:   python devtools/run_test_backend.py
Then:                            python -m pytest security_tests -v
"""

import os
import sys
from pathlib import Path

import pytest
import requests

BASE = os.environ.get("SECURITY_TEST_URL", "http://127.0.0.1:8765") + "/api/"
BACKEND_DIR = Path(__file__).resolve().parent.parent

# Real account ids live in devtools/test_accounts.env (git-ignored).
sys.path.insert(0, str(BACKEND_DIR / "devtools"))
from test_accounts import load as _load_accounts  # noqa: E402

_ACC = _load_accounts()
PASSWORD = _ACC["TEST_PASSWORD"]
STUDENT = ("student", _ACC["TEST_STUDENT"])
OTHER_STUDENT = ("student", _ACC["TEST_OTHER_STUDENT"])  # in a class STAFF doesn't teach
STAFF = ("staff", _ACC["TEST_STAFF"])                      # teaches one of STUDENT's subjects
OTHER_STAFF = ("staff", _ACC["TEST_OTHER_STAFF"])
ADMIN = ("admin", _ACC["TEST_ADMIN"])


def env_value(key: str) -> str:
    for line in (BACKEND_DIR / ".env").read_text().splitlines():
        if line.startswith(f"{key}="):
            return line.split("=", 1)[1]
    return ""


class Api:
    def __init__(self, token=None, headers=None):
        self.headers = dict(headers or {})
        if token:
            self.headers["Authorization"] = f"Bearer {token}"

    def __getattr__(self, method):
        def call(path, **kw):
            return requests.request(method.upper(), BASE + path, headers=self.headers, timeout=20, **kw)
        return call


def login(user_type, user_id, password=PASSWORD):
    r = requests.post(BASE + "user/login/", json={"id": user_id, "user_type": user_type, "password": password})
    assert r.status_code == 200, f"login {user_type}:{user_id} -> {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session", autouse=True)
def backend_running():
    try:
        requests.post(BASE + "user/login/", json={}, timeout=3)
    except requests.RequestException:
        pytest.exit(f"Backend not running at {BASE}. Start: python devtools/run_test_backend.py")


@pytest.fixture(scope="session")
def anon():
    return Api()


@pytest.fixture(scope="session")
def device():
    return Api(headers={"X-Device-Key": env_value("DEVICE_API_KEY")})


@pytest.fixture(scope="session")
def student():
    return Api(login(*STUDENT))


@pytest.fixture(scope="session")
def other_student():
    return Api(login(*OTHER_STUDENT))


@pytest.fixture(scope="session")
def staff():
    return Api(login(*STAFF))


@pytest.fixture(scope="session")
def other_staff():
    return Api(login(*OTHER_STAFF))


@pytest.fixture(scope="session")
def admin():
    return Api(login(*ADMIN))


@pytest.fixture(scope="session")
def staff_subject(staff):
    """A subject STAFF teaches in class 1 (the class of STUDENT)."""
    subjects = staff.get("user/subject/").json()
    return next(s for s in subjects if s["klass"]["id"] == 1)


@pytest.fixture(scope="session")
def foreign_subject(other_staff):
    """A subject in class 4, taught by OTHER_STAFF: neither STUDENT nor STAFF belong to it."""
    subjects = other_staff.get("user/subject/").json()
    return next(s for s in subjects if s["klass"]["id"] == 4)
