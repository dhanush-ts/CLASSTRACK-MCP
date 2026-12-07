"""Which real accounts the test suites use: kept out of git.

Values come from environment variables, or else from devtools/test_accounts.env
(git-ignored; copy test_accounts.example.env and fill in IDs from your database).
Used by run_test_backend.py, security_tests/ and mcp_server/tests/.
"""

import os
from pathlib import Path

FILE = Path(__file__).with_name("test_accounts.env")
KEYS = ("TEST_PASSWORD", "TEST_STUDENT", "TEST_OTHER_STUDENT", "TEST_STAFF", "TEST_OTHER_STAFF", "TEST_ADMIN")


def load() -> dict:
    values = {}
    if FILE.exists():
        for line in FILE.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and not key.strip().startswith("#"):
                values[key.strip()] = value.strip()
    values.update({k: os.environ[k] for k in KEYS if os.environ.get(k)})
    missing = [k for k in KEYS if not values.get(k)]
    if missing:
        raise SystemExit(
            f"Test accounts not configured ({', '.join(missing)}). "
            f"Copy {FILE.with_name('test_accounts.example.env')} to {FILE.name} and fill it in."
        )
    return values
