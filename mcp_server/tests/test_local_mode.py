"""Local (stdio) mode, as Claude Desktop runs it: the server is a child process,
and the user signs in from the chat via the `login` tool."""

from __future__ import annotations

import asyncio
import os
import re
import sys

import httpx
import pytest
from fastmcp import Client
from fastmcp.client.transports import StdioTransport
from fastmcp.exceptions import ToolError

from .conftest import BACKEND, PASSWORD, USERS, backend_up
from .test_e2e import ADMIN_ONLY, STAFF_ONLY, STUDENT_ONLY, data


@pytest.fixture
def local_client(tmp_path):
    if not backend_up():
        pytest.skip(f"ClassTrack backend not reachable at {BACKEND}")

    def make(db_name="local.sqlite3"):
        env = {
            **os.environ,
            "CLASSTRACK_MCP_BACKEND_URL": BACKEND,
            "CLASSTRACK_MCP_DB_PATH": str(tmp_path / db_name),
            "CLASSTRACK_MCP_OPEN_BROWSER": "false",   # the test plays the browser
            "CLASSTRACK_MCP_LOGIN_WAIT_SECONDS": "30",
            "CLASSTRACK_MCP_DOWNLOAD_DIR": str(tmp_path / "downloads"),
        }
        return Client(StdioTransport(sys.executable, ["-m", "classtrack_mcp", "--stdio"], env=env))

    return make


def browser_sign_in(url: str, user_type: str) -> httpx.Response:
    """What the human does in the page the `login` tool opened."""
    with httpx.Client(timeout=10) as http:
        page = http.get(url)
        assert page.status_code == 200 and "Sign in to ClassTrack" in page.text
        request_id = re.search(r'name="request" value="([^"]+)"', page.text).group(1)
        return http.post(url.split("?")[0], data={
            "request": request_id, "user_type": user_type, "user_id": USERS[user_type],
            "password": PASSWORD, "action": "allow"})


async def chat_login(c: Client, user_type: str) -> dict:
    """User: 'log me in'. The login tool waits while the 'browser' signs in."""
    login_call = asyncio.create_task(c.call_tool("login"))
    url = None
    for _ in range(50):                       # find the page the tool opened
        status = data(await c.call_tool("login_status"))
        url = status.get("login_url")
        if url:
            break
        await asyncio.sleep(0.1)
    assert url and url.startswith("http://127.0.0.1:"), status
    r = await asyncio.to_thread(browser_sign_in, url, user_type)
    assert r.status_code == 200 and "signed in" in r.text.lower()
    return data(await login_call)


async def test_before_login_tools_explain_how_to_sign_in(local_client):
    async with local_client() as c:
        names = {t.name for t in await c.list_tools()}
        assert {"login", "login_status", "whoami"} <= names
        with pytest.raises(ToolError, match="login"):
            await c.call_tool("whoami")
        assert data(await c.call_tool("login_status"))["signed_in"] is False


async def test_login_from_chat_then_tools_work_and_are_role_filtered(local_client):
    async with local_client() as c:
        result = await chat_login(c, "staff")
        assert result["signed_in"] is True and result["role"] == "staff"

        me = data(await c.call_tool("whoami"))
        assert me["role"] == "staff" and me["user_id"] == USERS["staff"]
        assert data(await c.call_tool("list_subjects"))

        names = {t.name for t in await c.list_tools()}
        assert STAFF_ONLY <= names and not (names & (STUDENT_ONLY | ADMIN_ONLY))
        with pytest.raises(ToolError, match="isn't available for staff"):
            await c.call_tool("dashboard_overview")

        again = data(await c.call_tool("login"))
        assert "Already signed in" in again["detail"]


async def test_login_survives_restart_and_sign_out_works(local_client):
    async with local_client("persist.sqlite3") as c:
        await chat_login(c, "student")
    async with local_client("persist.sqlite3") as c:       # Claude Desktop restarted
        assert data(await c.call_tool("whoami"))["role"] == "student"
        await c.call_tool("sign_out")
        with pytest.raises(ToolError, match="login"):
            await c.call_tool("whoami")


async def test_wrong_password_and_cancel(local_client):
    async with local_client() as c:
        login_call = asyncio.create_task(c.call_tool("login"))
        url = None
        while not url:
            url = data(await c.call_tool("login_status")).get("login_url")
        with httpx.Client(timeout=10) as http:
            rid = re.search(r'name="request" value="([^"]+)"', http.get(url).text).group(1)
            bad = http.post(url.split("?")[0], data={"request": rid, "user_type": "staff",
                            "user_id": USERS["staff"], "password": "wrong", "action": "allow"})
            assert bad.status_code == 401 and "Wrong ID" in bad.text
            http.post(url.split("?")[0], data={"request": rid, "action": "deny"})
        result = data(await login_call)
        assert result["signed_in"] is False and "cancelled" in result["detail"]
