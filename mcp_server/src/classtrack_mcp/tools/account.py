"""Who am I / sign out."""

from typing import Any

from ..session import ANY_ROLE, Api, Services, current_user
from ._common import READ, WRITE


def register(mcp, svc: Services, api: Api) -> None:
    @mcp.tool(auth=ANY_ROLE, annotations=READ, tags={"account"})
    async def whoami() -> Any:
        """Return the signed-in ClassTrack user: role (student/staff/admin), id, name
        and full profile. Call this first to know which tools make sense."""
        user = current_user()
        profile = await api.get("user/profile/")
        return {"role": user.role, "user_id": user.user_id, "name": user.name, "profile": profile}

    @mcp.tool(auth=ANY_ROLE, annotations=WRITE, tags={"account"})
    async def sign_out() -> Any:
        """Revoke this AI app's access to the ClassTrack account. The user will have to
        sign in again through the browser before any other tool works."""
        user = current_user()
        await svc.store.revoke_grant(user.grant_id)
        return {"detail": "Signed out. Reconnect the MCP server to sign in again."}
