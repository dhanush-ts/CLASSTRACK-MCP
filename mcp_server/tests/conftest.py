"""E2E fixtures: run the real MCP server as a subprocess against a running ClassTrack
Django backend, and log in through the real OAuth flow (a headless "browser").

Configure with env vars:
  E2E_BACKEND_URL      default http://127.0.0.1:8765
  E2E_STUDENT / E2E_STAFF / E2E_ADMIN / E2E_PASSWORD
If unset, the accounts come from ../backend/devtools/test_accounts.env (git-ignored),
the same file the backend test harness uses.
"""

from __future__ import annotations

import os
import re
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from fastmcp import Client
from fastmcp.client.auth import OAuth
from mcp.shared.auth import AuthorizationCodeResult

def _accounts_file() -> dict:
    path = Path(__file__).resolve().parents[2] / "backend" / "devtools" / "test_accounts.env"
    if not path.exists():
        return {}
    pairs = (line.partition("=") for line in path.read_text(encoding="utf-8").splitlines())
    return {k.strip(): v.strip() for k, sep, v in pairs if sep and not k.strip().startswith("#")}


_ACC = _accounts_file()
BACKEND = os.environ.get("E2E_BACKEND_URL", "http://127.0.0.1:8765")
PASSWORD = os.environ.get("E2E_PASSWORD") or _ACC.get("TEST_PASSWORD", "")
USERS = {
    "student": os.environ.get("E2E_STUDENT") or _ACC.get("TEST_STUDENT", ""),
    "staff": os.environ.get("E2E_STAFF") or _ACC.get("TEST_STAFF", ""),
    "admin": os.environ.get("E2E_ADMIN") or _ACC.get("TEST_ADMIN", ""),
}


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def backend_up() -> bool:
    try:
        httpx.post(f"{BACKEND}/api/user/login/", json={}, timeout=3)
        return True
    except httpx.HTTPError:
        return False


class McpServerProcess:
    def __init__(self, tmp: Path):
        self.port = _free_port()
        self.url = f"http://127.0.0.1:{self.port}"
        self.env = {
            **os.environ,
            "CLASSTRACK_MCP_BACKEND_URL": BACKEND,
            "CLASSTRACK_MCP_PUBLIC_URL": self.url,
            "CLASSTRACK_MCP_HOST": "127.0.0.1",
            "CLASSTRACK_MCP_PORT": str(self.port),
            "CLASSTRACK_MCP_DB_PATH": str(tmp / "oauth.sqlite3"),
            "FASTMCP_SHOW_SERVER_BANNER": "false",
        }
        self.proc: subprocess.Popen | None = None
        self.log_path = tmp / "server.log"

    def start(self):
        self.proc = subprocess.Popen(
            [sys.executable, "-m", "classtrack_mcp"],
            env=self.env,
            # a file, not a PIPE: an unread pipe fills up and freezes the server
            stdout=open(self.log_path, "ab"),
            stderr=subprocess.STDOUT,
        )
        for _ in range(100):
            try:
                if httpx.get(f"{self.url}/health", timeout=1).status_code == 200:
                    return
            except httpx.HTTPError:
                time.sleep(0.2)
        self.stop()
        raise RuntimeError("MCP server did not start")

    def stop(self):
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                self.proc.kill()


@pytest.fixture(scope="session")
def mcp_server(tmp_path_factory):
    if not backend_up():
        pytest.skip(f"ClassTrack backend not reachable at {BACKEND}")
    server = McpServerProcess(tmp_path_factory.mktemp("mcp"))
    server.start()
    yield server
    server.stop()


def browser_login(authorization_url: str, user_type: str, user_id: str, password: str) -> str:
    """Do what the human does in the popup. Returns the final redirect URL
    (the client's callback with ?code=...&state=...)."""
    with httpx.Client(follow_redirects=False, timeout=10) as http:
        r = http.get(authorization_url)
        assert r.status_code in (302, 307), r.text
        login_url = r.headers["location"]
        page = http.get(login_url)
        assert page.status_code == 200 and "Sign in to ClassTrack" in page.text
        request_id = re.search(r'name="request" value="([^"]+)"', page.text).group(1)
        r = http.post(
            login_url.split("?")[0],
            data={"request": request_id, "user_type": user_type, "user_id": user_id,
                  "password": password, "action": "allow"},
        )
        assert r.status_code == 302, f"login failed: {r.status_code} {r.text[:300]}"
        return r.headers["location"]


class HeadlessOAuth(OAuth):
    """FastMCP's real OAuth client, but the 'browser' step is scripted."""

    def __init__(self, user_type: str, **kw):
        super().__init__(client_name=f"e2e-{user_type}", **kw)
        self._user_type = user_type
        self._result: AuthorizationCodeResult | None = None
        self.redirects: list[str] = []

    async def redirect_handler(self, authorization_url: str) -> None:
        import anyio

        callback = await anyio.to_thread.run_sync(
            browser_login, authorization_url, self._user_type, USERS[self._user_type], PASSWORD
        )
        self.redirects.append(callback)
        q = parse_qs(urlparse(callback).query)
        self._result = AuthorizationCodeResult(code=q["code"][0], state=q.get("state", [None])[0])

    async def callback_handler(self) -> AuthorizationCodeResult:
        assert self._result is not None
        return self._result


@pytest.fixture
def connect(mcp_server):
    """connect("student") -> an authenticated fastmcp.Client context manager."""

    def _connect(user_type: str) -> Client:
        auth = HeadlessOAuth(user_type)
        client = Client(f"{mcp_server.url}/mcp", auth=auth)
        client.oauth = auth  # type: ignore[attr-defined]
        return client

    return _connect
