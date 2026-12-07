"""The browser popup: GET /login shows the form, POST /login checks credentials.

This is the only place a human types a password. The AI client never sees it:
the browser talks to *this* server directly, and the client only ever receives
an opaque one-time code on its localhost callback.
"""

from __future__ import annotations

import html
from collections import defaultdict
from urllib.parse import urlparse

from mcp.server.auth.provider import AuthorizationParams, construct_redirect_uri
from starlette.requests import Request
from starlette.responses import HTMLResponse, RedirectResponse, Response

from ..backend import USER_TYPES, BackendClient, LoginRateLimited
from .provider import ClassTrackOAuthProvider

MAX_ATTEMPTS_PER_REQUEST = 5


def register_login_routes(mcp, provider: ClassTrackOAuthProvider, backend: BackendClient):
    attempts: dict[str, int] = defaultdict(int)

    @mcp.custom_route("/login", methods=["GET"], include_in_schema=False)
    async def login_form(request: Request) -> Response:
        request_id = request.query_params.get("request", "")
        client = await provider.login_request_client(request_id)
        if client is None:
            return _page(_expired(), status=400)
        return _page(_form(request_id, client))

    @mcp.custom_route("/login", methods=["POST"], include_in_schema=False)
    async def login_submit(request: Request) -> Response:
        form = await request.form()
        request_id = str(form.get("request", ""))
        client = await provider.login_request_client(request_id)
        if client is None:
            return _page(_expired(), status=400)

        if form.get("action") == "deny":
            return await _deny(provider, request_id)

        user_type = str(form.get("user_type", ""))
        user_id = str(form.get("user_id", "")).strip()
        password = str(form.get("password", ""))

        attempts[request_id] += 1
        if attempts[request_id] > MAX_ATTEMPTS_PER_REQUEST:
            await provider.store.delete_login_request(request_id)
            attempts.pop(request_id, None)
            return _page(_expired("Too many failed attempts. Start the connection again."), 429)

        if user_type not in USER_TYPES or not user_id or not password:
            return _page(_form(request_id, client, "Fill in every field.", user_type, user_id), 400)

        try:
            jwt = await backend.login(user_id, user_type, password)
        except LoginRateLimited:
            return _page(_form(request_id, client, "Too many attempts for this account. "
                               "Wait a minute and try again.", user_type, user_id), 429)
        if not jwt:
            return _page(
                _form(request_id, client, "Wrong ID, role or password.", user_type, user_id), 401
            )

        profile = await backend.request("GET", "user/profile/", jwt)
        name = str(profile.get("name") or user_id)
        redirect_to = await provider.complete_login(request_id, user_type, user_id, name, jwt)
        attempts.pop(request_id, None)
        return RedirectResponse(redirect_to, status_code=302)


async def _deny(provider: ClassTrackOAuthProvider, request_id: str) -> Response:
    pending = await provider.store.get_login_request(request_id)
    await provider.store.delete_login_request(request_id)
    if pending is None:
        return _page(_expired(), 400)
    params = AuthorizationParams.model_validate(pending[1])
    url = construct_redirect_uri(
        str(params.redirect_uri),
        error="access_denied",
        error_description="The user denied access",
        state=params.state,
    )
    return RedirectResponse(url, status_code=302)


# ---------------------------------------------------------------- templates
def _page(body: str, status: int = 200) -> HTMLResponse:
    return HTMLResponse(
        f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · ClassTrack</title>
<style>
  :root {{ color-scheme: light dark; --accent:#c62828; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; min-height:100vh; display:grid; place-items:center;
         font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
         background:Canvas; color:CanvasText; }}
  .card {{ width:min(400px,92vw); padding:32px; border-radius:16px;
          border:1px solid color-mix(in srgb, CanvasText 15%, transparent);
          box-shadow:0 10px 40px color-mix(in srgb, CanvasText 10%, transparent); }}
  h1 {{ margin:0 0 4px; font-size:22px; }}
  .sub {{ margin:0 0 20px; opacity:.75; }}
  .app {{ padding:10px 12px; border-radius:10px; margin-bottom:20px;
         background:color-mix(in srgb, var(--accent) 10%, transparent); }}
  label {{ display:block; font-weight:600; margin:14px 0 6px; }}
  input, select {{ width:100%; padding:10px 12px; border-radius:10px; font:inherit;
                  border:1px solid color-mix(in srgb, CanvasText 25%, transparent);
                  background:Field; color:FieldText; }}
  .roles {{ display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }}
  .roles label {{ margin:0; font-weight:500; text-align:center; padding:8px;
                 border-radius:10px; cursor:pointer;
                 border:1px solid color-mix(in srgb, CanvasText 25%, transparent); }}
  .roles input {{ display:none; }}
  .roles label:has(input:checked) {{ border-color:var(--accent);
                 background:color-mix(in srgb, var(--accent) 12%, transparent); }}
  .row {{ display:flex; gap:10px; margin-top:22px; }}
  button {{ flex:1; padding:11px; border-radius:10px; font:inherit; font-weight:600;
           cursor:pointer; border:1px solid transparent; }}
  .primary {{ background:var(--accent); color:white; }}
  .secondary {{ background:transparent; color:inherit;
               border-color:color-mix(in srgb, CanvasText 25%, transparent); }}
  .error {{ color:#fff; background:#b71c1c; padding:10px 12px; border-radius:10px; }}
  small {{ display:block; margin-top:18px; opacity:.6; }}
</style></head>
<body><main class="card">{body}</main></body></html>""",
        status_code=status,
        headers={
            "Cache-Control": "no-store",
            "X-Frame-Options": "DENY",
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
            "Referrer-Policy": "no-referrer",
        },
    )


def _form(request_id, client, error: str = "", user_type: str = "student", user_id: str = "",
          action: str = "/login") -> str:
    app = html.escape(client.client_name or "An AI application")
    hosts = sorted({urlparse(str(u)).netloc or str(u) for u in (client.redirect_uris or [])})
    where = html.escape(", ".join(hosts))
    sent_back = f'<br><span style="opacity:.75">It will be sent back to: {where}</span>' if where else ""
    radios = "".join(
        f'<label><input type="radio" name="user_type" value="{t}"'
        f'{" checked" if t == (user_type or "student") else ""}>{t.title()}</label>'
        for t in USER_TYPES
    )
    err = f'<p class="error" role="alert">{html.escape(error)}</p>' if error else ""
    return f"""
<h1>Sign in to ClassTrack</h1>
<p class="sub">Connect your account to an AI assistant.</p>
<div class="app"><strong>{app}</strong> wants to act on your behalf.{sent_back}</div>
{err}
<form method="post" action="{action}" autocomplete="on">
  <input type="hidden" name="request" value="{html.escape(request_id)}">
  <label>I am a</label><div class="roles">{radios}</div>
  <label for="uid">ID / Roll number</label>
  <input id="uid" name="user_id" value="{html.escape(user_id)}" required autofocus autocomplete="username">
  <label for="pw">Password</label>
  <input id="pw" name="password" type="password" required autocomplete="current-password">
  <div class="row">
    <button class="secondary" name="action" value="deny" formnovalidate>Cancel</button>
    <button class="primary" name="action" value="allow">Sign in &amp; allow</button>
  </div>
</form>
<small>Your password goes only to ClassTrack. The AI app never sees it.</small>"""


def _expired(msg: str = "This sign-in link has expired or was already used.") -> str:
    return f"""<h1>Link expired</h1><p class="sub">{html.escape(msg)}</p>
<p>Go back to your AI app and connect again.</p>"""
