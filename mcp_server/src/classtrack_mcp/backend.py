"""Thin async client for the existing ClassTrack Django REST API.

The MCP server never touches the Django database directly. Every tool call is
translated into the same HTTP request the React frontend would make, with the
logged-in user's Django JWT. That means:

* Django stays the single source of truth for data *and* permissions.
* The MCP server can be deployed anywhere that can reach the API.
* If the frontend works, the MCP layer works.
"""

from __future__ import annotations

from typing import Any

import httpx
from fastmcp.exceptions import ToolError

USER_TYPES = ("student", "staff", "admin")


class BackendAuthError(ToolError):
    """The Django API rejected our credentials (expired/revoked JWT)."""


class LoginRateLimited(Exception):
    """Django's login throttle kicked in (HTTP 429)."""


class BackendClient:
    def __init__(self, base_url: str, timeout: float = 30.0):
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/") + "/api/",
            timeout=timeout,
            headers={"Accept": "application/json"},
        )

    async def aclose(self) -> None:
        await self._client.aclose()

    # ------------------------------------------------------------------ auth
    async def login(self, user_id: str, user_type: str, password: str) -> str | None:
        """Exchange ClassTrack credentials for a Django JWT. Returns None if rejected."""
        resp = await self._client.post(
            "user/login/",
            json={"id": user_id, "user_type": user_type, "password": password},
        )
        if resp.status_code == 200:
            return resp.json().get("token")
        if resp.status_code in (400, 404):
            return None
        if resp.status_code == 429:
            raise LoginRateLimited()
        resp.raise_for_status()
        return None

    # --------------------------------------------------------------- generic
    async def request(
        self,
        method: str,
        path: str,
        token: str | None,
        *,
        json: Any = None,
        data: Any = None,
        files: Any = None,
    ) -> Any:
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        try:
            resp = await self._client.request(
                method, path, headers=headers, json=json, data=data, files=files
            )
        except httpx.HTTPError as exc:
            raise ToolError(
                f"ClassTrack backend is unreachable ({type(exc).__name__}). "
                "Try again in a moment."
            ) from exc

        # The hardened backend answers 401 = "who are you?" (bad/expired login) and
        # 403 = "you may not do this" (role or ownership check, e.g. a subject you
        # don't teach). Only 401 means the user has to sign in again.
        if resp.status_code == 403:
            raise ToolError(f"Not allowed: {_detail(resp)}")
        if resp.status_code == 401:
            raise BackendAuthError(
                "Your ClassTrack session is no longer valid. "
                "Disconnect and reconnect this MCP server to sign in again."
            )
        if resp.status_code == 404:
            raise ToolError(f"Not found: {_detail(resp)}")
        if resp.status_code >= 400:
            raise ToolError(f"ClassTrack rejected the request ({resp.status_code}): {_detail(resp)}")

        if not resp.content:
            return {"detail": "Success"}
        ctype = resp.headers.get("content-type", "")
        if "application/json" in ctype:
            return resp.json()
        return {"content_type": ctype, "size_bytes": len(resp.content)}

    async def get_bytes(self, path: str, token: str) -> tuple[bytes, str]:
        resp = await self._client.get(path, headers={"Authorization": f"Bearer {token}"})
        if resp.status_code >= 400:
            raise ToolError(f"Download failed ({resp.status_code}): {_detail(resp)}")
        return resp.content, resp.headers.get("content-type", "application/octet-stream")


def _detail(resp: httpx.Response) -> str:
    try:
        body = resp.json()
    except ValueError:
        text = resp.text.strip()
        return text[:300] if text else resp.reason_phrase
    if isinstance(body, dict):
        if "detail" in body:
            return str(body["detail"])
        if "error" in body:
            return str(body["error"])
    return str(body)[:500]
