"""Per-request helpers: "who is calling this tool?" and "call Django as them"."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from fastmcp.exceptions import ToolError
from fastmcp.server.auth import AccessToken
from fastmcp.server.dependencies import get_access_token
from fastmcp.utilities.authorization import AuthContext

from .auth.store import OAuthStore
from .backend import BackendClient


@dataclass
class Services:
    """Long-lived objects shared by all tools (created once in server.py)."""

    store: OAuthStore
    backend: BackendClient
    backend_url: str = "http://localhost:8000"
    # local (stdio) mode: uploads may read files from this computer, downloads are saved here
    local: bool = False
    download_dir: Path = field(default_factory=lambda: Path.home() / "Downloads" / "ClassTrack")


@dataclass(frozen=True)
class CurrentUser:
    role: str
    user_id: str
    name: str
    grant_id: str


def current_user() -> CurrentUser:
    token: AccessToken | None = get_access_token()
    claims = (token.claims if token else None) or {}
    if not claims.get("grant_id"):
        raise ToolError(
            "Not signed in to ClassTrack. Call the `login` tool (local mode) or reconnect "
            "this MCP server to sign in."
        )
    return CurrentUser(
        role=claims["role"],
        user_id=claims["user_id"],
        name=claims.get("name", claims["user_id"]),
        grant_id=claims["grant_id"],
    )


class Api:
    """Calls the Django API on behalf of the current user."""

    def __init__(self, services: Services):
        self._svc = services

    async def _jwt(self) -> str:
        user = current_user()
        jwt = await self._svc.store.get_backend_jwt(user.grant_id)
        if not jwt:
            raise ToolError("Session not found. Reconnect this MCP server to sign in again.")
        return jwt

    async def get(self, path: str) -> Any:
        return await self._svc.backend.request("GET", path, await self._jwt())

    async def post(self, path: str, json: Any = None, *, data=None, files=None) -> Any:
        return await self._svc.backend.request(
            "POST", path, await self._jwt(), json=json, data=data, files=files
        )

    async def patch(self, path: str, json: Any = None, *, data=None, files=None) -> Any:
        return await self._svc.backend.request(
            "PATCH", path, await self._jwt(), json=json, data=data, files=files
        )

    async def delete(self, path: str) -> Any:
        return await self._svc.backend.request("DELETE", path, await self._jwt())

    async def get_bytes(self, path: str) -> tuple[bytes, str]:
        return await self._svc.backend.get_bytes(path, await self._jwt())


# ------------------------------------------------------------ role checks
def roles(*allowed: str):
    """FastMCP auth check: only show/allow the tool for these ClassTrack roles.

    Tools that fail the check are *hidden* from tools/list, so a student's AI
    never even sees "grade_submission". Django still enforces its own
    permissions on every request; this is defence in depth plus a cleaner
    tool list for the model.
    """

    def check(ctx: AuthContext) -> bool:
        if ctx.token is None:
            return False
        return (ctx.token.claims or {}).get("role") in allowed

    check.__name__ = f"roles({', '.join(allowed)})"
    return check


STUDENT = roles("student")
STAFF = roles("staff")
ADMIN = roles("admin")
STAFF_OR_STUDENT = roles("staff", "student")
STAFF_OR_ADMIN = roles("staff", "admin")
ANY_ROLE = roles("student", "staff", "admin")
