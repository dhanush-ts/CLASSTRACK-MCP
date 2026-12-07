"""End-to-end: real MCP server + real Django backend + real OAuth flow."""

from __future__ import annotations

import base64
import hashlib
import json
import secrets
from urllib.parse import parse_qs, urlencode, urlparse

import httpx
import pytest
from fastmcp.exceptions import ToolError

from .conftest import PASSWORD, USERS, McpServerProcess, browser_login

STUDENT_ONLY = {"get_my_attendance", "ask_doubt", "submit_feedback", "list_upcoming_events"}
STAFF_ONLY = {"update_mark", "create_homework", "grade_submission", "get_subject_attendance",
              "mark_on_duty", "book_resource", "return_resource", "get_feedback", "create_event"}
ADMIN_ONLY = {"dashboard_overview", "class_report", "student_report", "search_students",
              "staff_report", "search_staff", "list_classes", "create_resource",
              "mark_resource_serviced"}


def data(result):
    """Tool results are JSON text content (works in every MCP client)."""
    sc = result.structured_content
    if isinstance(sc, dict) and set(sc) == {"result"}:
        return sc["result"]
    if sc is not None:
        return sc
    return json.loads(result.content[0].text)


# ---------------------------------------------------------------- discovery
def test_discovery_and_401_challenge(mcp_server):
    r = httpx.post(f"{mcp_server.url}/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "ping"},
                   headers={"accept": "application/json, text/event-stream"})
    assert r.status_code == 401
    assert "resource_metadata=" in r.headers["www-authenticate"]

    prm = httpx.get(f"{mcp_server.url}/.well-known/oauth-protected-resource/mcp").json()
    assert prm["resource"].rstrip("/") == f"{mcp_server.url}/mcp"
    asm = httpx.get(f"{mcp_server.url}/.well-known/oauth-authorization-server").json()
    for key in ("authorization_endpoint", "token_endpoint", "registration_endpoint", "revocation_endpoint"):
        assert key in asm
    assert "S256" in asm["code_challenge_methods_supported"]


# ------------------------------------------------------------- raw OAuth helpers
def _register(base: str) -> dict:
    r = httpx.post(f"{base}/register", json={
        "client_name": "raw-e2e", "redirect_uris": ["http://localhost:53682/callback"],
        "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"],
        "token_endpoint_auth_method": "none",
    })
    assert r.status_code == 201, r.text
    return r.json()


def _authorize_url(base: str, client: dict) -> tuple[str, str, str]:
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    state = secrets.token_urlsafe(8)
    url = f"{base}/authorize?" + urlencode({
        "response_type": "code", "client_id": client["client_id"],
        "redirect_uri": "http://localhost:53682/callback", "code_challenge": challenge,
        "code_challenge_method": "S256", "state": state, "scope": "classtrack",
        "resource": f"{base}/mcp",
    })
    return url, verifier, state


def _token(base: str, client: dict, **form) -> httpx.Response:
    return httpx.post(f"{base}/token", data={"client_id": client["client_id"], **form})


def _raw_login(base: str, user_type: str = "staff") -> tuple[dict, dict]:
    client = _register(base)
    url, verifier, state = _authorize_url(base, client)
    callback = browser_login(url, user_type, USERS[user_type], PASSWORD)
    q = parse_qs(urlparse(callback).query)
    assert q["state"][0] == state
    tok = _token(base, client, grant_type="authorization_code", code=q["code"][0],
                 redirect_uri="http://localhost:53682/callback", code_verifier=verifier)
    assert tok.status_code == 200, tok.text
    return client, tok.json() | {"_code": q["code"][0], "_verifier": verifier}


def _mcp_ping(base: str, access_token: str) -> int:
    r = httpx.post(
        f"{base}/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
            "protocolVersion": "2025-06-18", "capabilities": {},
            "clientInfo": {"name": "raw", "version": "1"}}},
        headers={"authorization": f"Bearer {access_token}",
                 "accept": "application/json, text/event-stream"},
    )
    return r.status_code


# ------------------------------------------------------------------ auth tests
def test_wrong_password_is_rejected_on_login_page(mcp_server):
    client = _register(mcp_server.url)
    url, _, _ = _authorize_url(mcp_server.url, client)
    with httpx.Client() as http:
        login_url = http.get(url).headers["location"]
        page = http.get(login_url).text
        rid = page.split('name="request" value="')[1].split('"')[0]
        r = http.post(login_url.split("?")[0], data={
            "request": rid, "user_type": "staff", "user_id": USERS["staff"],
            "password": "definitely-wrong", "action": "allow"})
    assert r.status_code == 401
    assert "Wrong ID, role or password" in r.text
    assert PASSWORD not in r.text


def test_cancel_returns_access_denied(mcp_server):
    client = _register(mcp_server.url)
    url, _, state = _authorize_url(mcp_server.url, client)
    with httpx.Client() as http:
        login_url = http.get(url).headers["location"]
        rid = http.get(login_url).text.split('name="request" value="')[1].split('"')[0]
        r = http.post(login_url.split("?")[0], data={"request": rid, "action": "deny"})
    q = parse_qs(urlparse(r.headers["location"]).query)
    assert q["error"] == ["access_denied"] and q["state"] == [state]


def test_pkce_code_is_single_use_and_needs_verifier(mcp_server):
    base = mcp_server.url
    client = _register(base)
    url, verifier, _ = _authorize_url(base, client)
    code = parse_qs(urlparse(browser_login(url, "staff", USERS["staff"], PASSWORD)).query)["code"][0]
    bad = _token(base, client, grant_type="authorization_code", code=code,
                 redirect_uri="http://localhost:53682/callback", code_verifier="wrong" * 10)
    assert bad.status_code in (400, 401) and bad.json()["error"] == "invalid_grant"
    ok = _token(base, client, grant_type="authorization_code", code=code,
                redirect_uri="http://localhost:53682/callback", code_verifier=verifier)
    assert ok.status_code == 200
    replay = _token(base, client, grant_type="authorization_code", code=code,
                    redirect_uri="http://localhost:53682/callback", code_verifier=verifier)
    assert replay.status_code in (400, 401) and replay.json()["error"] == "invalid_grant"


def test_refresh_rotates_tokens(mcp_server):
    base = mcp_server.url
    client, tok = _raw_login(base)
    assert _mcp_ping(base, tok["access_token"]) == 200
    new = _token(base, client, grant_type="refresh_token", refresh_token=tok["refresh_token"])
    assert new.status_code == 200, new.text
    new = new.json()
    assert new["access_token"] != tok["access_token"]
    assert _mcp_ping(base, tok["access_token"]) == 401          # old access token dead
    assert _mcp_ping(base, new["access_token"]) == 200
    reuse = _token(base, client, grant_type="refresh_token", refresh_token=tok["refresh_token"])
    assert reuse.status_code in (400, 401)                        # old refresh token dead
    assert reuse.json()["error"] == "invalid_grant"


def test_revocation_endpoint(mcp_server):
    base = mcp_server.url
    client, tok = _raw_login(base)
    r = httpx.post(f"{base}/revoke", data={"client_id": client["client_id"], "client_secret": "", "token": tok["access_token"]})
    assert r.status_code == 200
    assert _mcp_ping(base, tok["access_token"]) == 401


def test_tokens_survive_server_restart(mcp_server, tmp_path):
    other = McpServerProcess(tmp_path)
    other.start()
    try:
        _, tok = _raw_login(other.url)
        other.stop()
        other.start()  # same port, same sqlite file
        assert _mcp_ping(other.url, tok["access_token"]) == 200
    finally:
        other.stop()


# ------------------------------------------------------------- role: student
async def test_student_flow(connect):
    async with connect("student") as c:
        assert c.oauth.redirects and "code=" in c.oauth.redirects[0]
        names = {t.name for t in await c.list_tools()}
        assert STUDENT_ONLY <= names
        assert not (names & (STAFF_ONLY | ADMIN_ONLY)), names & (STAFF_ONLY | ADMIN_ONLY)

        me = data(await c.call_tool("whoami"))
        assert me["role"] == "student" and str(me["profile"]["rollno"]) == USERS["student"]

        subjects = data(await c.call_tool("list_subjects"))
        assert subjects, "student should have subjects"
        sid = subjects[0]["id"]

        tt = data(await c.call_tool("get_timetable", {"day": "monday"}))
        assert tt["weekday_number"] == 1 and isinstance(tt["periods"], list)

        att = data(await c.call_tool("get_my_attendance"))
        assert all("percent" in v for v in att.values())

        marks = data(await c.call_tool("get_marks", {"subject_id": sid}))
        assert marks and all(str(m["student"]["rollno"]) == USERS["student"] for m in marks)

        assert isinstance(data(await c.call_tool("list_homework", {"subject_id": sid})), list)
        assert isinstance(data(await c.call_tool("list_materials", {"subject_id": sid})), list)
        assert isinstance(data(await c.call_tool("list_upcoming_events")), list)

        await c.call_tool("ask_doubt", {"subject_id": sid, "question": "e2e: what is a monad?"})
        doubts = data(await c.call_tool("list_doubts", {"subject_id": sid, "kind": "common"}))
        assert any(d["question"] == "e2e: what is a monad?" for d in doubts)

        ans = data(await c.call_tool("ask_study_assistant", {"question": "Explain recursion"}))
        assert "detail" in ans and "resources" in ans

        prompts = {p.name for p in await c.list_prompts()}
        assert "weekly_study_plan" in prompts and "institution_report" not in prompts

        # hidden tools are also not callable
        with pytest.raises(ToolError):
            await c.call_tool("update_mark", {"mark_id": 1, "secured": 100})


# --------------------------------------------------------------- role: staff
async def test_staff_flow(connect):
    async with connect("staff") as c:
        names = {t.name for t in await c.list_tools()}
        assert STAFF_ONLY <= names and not (names & (STUDENT_ONLY | ADMIN_ONLY))

        subjects = data(await c.call_tool("list_subjects"))
        assert subjects and all(s["staff"]["id"] == USERS["staff"] for s in subjects)
        sid = subjects[0]["id"]

        overall = data(await c.call_tool("get_subject_attendance", {"subject_id": sid}))
        assert {"data", "history", "total"} <= overall.keys()

        marks = data(await c.call_tool("get_marks", {"subject_id": sid, "exam": "CAT 1"}))
        assert marks and all(m["exam"] == "CAT 1" for m in marks)
        target = marks[0]
        await c.call_tool("update_mark", {"mark_id": target["id"], "secured": 77, "total": 100})
        after = data(await c.call_tool("get_marks", {"subject_id": sid, "exam": "CAT 1"}))
        assert next(m for m in after if m["id"] == target["id"])["secured"] == 77

        with pytest.raises(ToolError, match="greater than total"):
            await c.call_tool("update_mark", {"mark_id": target["id"], "secured": 120, "total": 100})

        await c.call_tool("create_homework", {
            "subject_id": sid, "title": "E2E homework", "description": "Prove P != NP",
            "due_at": "2030-01-01T23:59"})
        hw = data(await c.call_tool("list_homework", {"subject_id": sid}))
        assert any(h["title"] == "E2E homework" for h in hw)

        assert isinstance(data(await c.call_tool("list_resources")), list)
        booking = await c.call_tool("book_resource", {
            "resource_type": 1, "start": "2030-02-01T10:00", "end": "2030-02-01T11:00"})
        assert "booked" in json.dumps(data(booking)).lower()
        bookings = data(await c.call_tool("list_resource_bookings"))
        assert bookings

        # validation errors surface as readable tool errors
        with pytest.raises(ToolError, match="YYYY-MM-DD"):
            await c.call_tool("get_subject_attendance", {"subject_id": sid, "date": "yesterday"})


# --------------------------------------------------------------- role: admin
async def test_admin_flow(connect):
    async with connect("admin") as c:
        names = {t.name for t in await c.list_tools()}
        assert ADMIN_ONLY <= names and not (names & (STUDENT_ONLY | STAFF_ONLY))

        overview = data(await c.call_tool("dashboard_overview"))
        assert "top_3_departments" in overview

        classes = data(await c.call_tool("list_classes"))
        report = data(await c.call_tool("class_report", {"class_id": classes[0]["id"]}))
        assert {"subjects", "students"} <= report.keys()

        found = data(await c.call_tool("search_students", {"rollno": USERS["student"]}))
        assert any(str(s["rollno"]) == USERS["student"] for s in found)
        sr = data(await c.call_tool("student_report", {"rollno": int(USERS["student"])}))
        assert "subject_stat" in sr

        staff = data(await c.call_tool("search_staff", {"staff_id": USERS["staff"]}))
        assert staff and staff[0]["id"] == USERS["staff"]
        assert isinstance(data(await c.call_tool("staff_report", {"staff_id": USERS["staff"]})), list)


# ------------------------------------------------------------------ sign out
async def test_sign_out_revokes_access(connect, mcp_server):
    client = connect("staff")
    async with client as c:
        await c.call_tool("whoami")
        await c.call_tool("sign_out")
    token = (await client.oauth.token_storage_adapter.get_tokens()).access_token
    assert _mcp_ping(mcp_server.url, token) == 401
