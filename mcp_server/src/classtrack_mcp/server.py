"""Composition root: build the FastMCP server and wire every piece together.

    Settings ──► OAuthStore ──► ClassTrackOAuthProvider ──► FastMCP(auth=...)
                     │                                          │
                     └────────► Services ◄── BackendClient      ├── /login (browser popup)
                                   │                            ├── tools  (tools/*.py)
                                   └──────► Api (per-user)      └── prompts
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastmcp import FastMCP
from starlette.requests import Request
from starlette.responses import JSONResponse

from . import prompts
from .auth import ClassTrackOAuthProvider, OAuthStore
from .auth.login_page import register_login_routes
from .backend import BackendClient
from .config import Settings, get_settings
from .local import tools as local_tools
from .local.identity import LocalIdentityMiddleware
from .local.login_server import LocalLoginServer
from .middleware import AuditLog, NeverEmptyResult
from .session import Api, Services
from .tools import register_all

INSTRUCTIONS = """\
ClassTrack is a college management system (students, staff, admins).
All tools act as the signed-in user and respect their role:
- students: subjects, timetable, own attendance & marks, materials, homework, doubts, events, feedback
- staff: their subjects, class attendance & marks (can update), homework & grading, doubts, feedback, resource booking
- admins: institution dashboards, class/student/staff reports, resource inventory
Start with `whoami` to learn the role, then `list_subjects` to get subject ids.
If a tool says the user is not signed in and a `login` tool exists, call `login`: it opens
a sign-in page in the browser. Never ask for the password in the chat.
Dates are YYYY-MM-DD; datetimes are ISO 8601 (e.g. 2026-12-08T10:00).
"""


def create_server(settings: Settings | None = None, *, local: bool = False) -> FastMCP:
    """local=False: HTTP server with OAuth (Claude Code, ChatGPT, Cursor, remote clients).
    local=True : stdio server for Claude Desktop; sign-in is triggered from the chat
                 with the `login` tool (see classtrack_mcp/local/)."""
    settings = settings or get_settings()

    store = OAuthStore(settings.db_path, settings.secret_key)
    backend = BackendClient(settings.backend_url, settings.backend_timeout)
    services = Services(store=store, backend=backend, backend_url=settings.backend_url,
                        local=local, download_dir=settings.download_dir)
    provider = None if local else ClassTrackOAuthProvider(settings, store)
    login_server = LocalLoginServer(store, backend) if local else None

    @asynccontextmanager
    async def lifespan(_server):
        await store.purge_expired()
        try:
            yield
        finally:
            if login_server:
                await login_server.stop()
            await backend.aclose()

    middleware = [AuditLog(), NeverEmptyResult()]
    if local:
        # must run first: it establishes who the caller is for everything after it
        middleware.insert(0, LocalIdentityMiddleware(store))

    mcp = FastMCP(
        name="ClassTrack",
        instructions=INSTRUCTIONS,
        version="0.1.0",
        auth=provider,
        lifespan=lifespan,
        mask_error_details=True,  # unexpected exceptions don't leak internals to the AI
        middleware=middleware,
    )

    if local:
        local_tools.register(mcp, services, settings, login_server)
    else:
        register_login_routes(mcp, provider, backend)
    register_all(mcp, services, Api(services))
    prompts.register(mcp)

    @mcp.custom_route("/health", methods=["GET"], include_in_schema=False)
    async def health(_request: Request) -> JSONResponse:
        return JSONResponse({"status": "ok", "backend": settings.backend_url})

    return mcp
