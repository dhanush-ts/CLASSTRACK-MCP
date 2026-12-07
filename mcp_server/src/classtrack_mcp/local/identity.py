"""Who is signed in, for local (stdio) mode.

HTTP mode: every request carries an OAuth bearer token; FastMCP verifies it and
puts the user in the request context, and tools read it with get_access_token().

Local mode: there is no token on the wire, Claude Desktop just pipes JSON-RPC
over stdin/stdout. So this middleware looks up "who signed in on this computer"
(the local_session row) and places an equivalent AccessToken into the very same
context variable. Every existing tool, including current_user(), then works
unchanged.

FastMCP skips per-tool `auth=` checks on stdio (it trusts the local machine), so
we apply them ourselves: tools are filtered by role in tools/list, and a call to
another role's tool is refused with a clear message.
"""

from __future__ import annotations

from fastmcp.exceptions import ToolError
from fastmcp.server.auth import AccessToken
from fastmcp.server.middleware import Middleware, MiddlewareContext
from fastmcp.utilities.authorization import AuthContext
from mcp.server.auth.middleware.auth_context import auth_context_var
from mcp.server.auth.middleware.bearer_auth import AuthenticatedUser

from ..auth.provider import SCOPE, _claims
from ..auth.store import OAuthStore
from .login_server import LOCAL_CLIENT_ID

# Tools usable before signing in.
PUBLIC_TOOLS = {"login", "login_status"}


def _checks(tool) -> list:
    auth = getattr(tool, "auth", None)
    if auth is None:
        return []
    return auth if isinstance(auth, list) else [auth]


def _allowed(tool, token: AccessToken) -> bool:
    ctx = AuthContext(token=token, component=tool)
    return all(check(ctx) for check in _checks(tool))


class LocalIdentityMiddleware(Middleware):
    def __init__(self, store: OAuthStore):
        self.store = store

    async def on_request(self, context: MiddlewareContext, call_next):
        grant = await self.store.get_local_grant()
        if grant is None:
            return await call_next(context)
        token = AccessToken(
            token=f"local:{grant.grant_id}",
            client_id=LOCAL_CLIENT_ID,
            scopes=[SCOPE],
            subject=grant.subject,
            claims=_claims(grant),
        )
        reset = auth_context_var.set(AuthenticatedUser(token))
        try:
            return await call_next(context)
        finally:
            auth_context_var.reset(reset)

    async def on_list_tools(self, context: MiddlewareContext, call_next):
        tools = await call_next(context)
        user = auth_context_var.get()
        if user is None:
            # Not signed in: list everything so the model knows what exists;
            # calling a tool explains how to log in.
            return tools
        return [t for t in tools if _allowed(t, user.access_token)]

    async def on_call_tool(self, context: MiddlewareContext, call_next):
        name = context.message.name
        user = auth_context_var.get()
        if user is not None and name not in PUBLIC_TOOLS and context.fastmcp_context is not None:
            tool = await context.fastmcp_context.fastmcp.get_tool(name)
            if tool is not None and not _allowed(tool, user.access_token):
                role = (user.access_token.claims or {}).get("role", "this")
                raise ToolError(f"`{name}` isn't available for {role} accounts.")
        return await call_next(context)
