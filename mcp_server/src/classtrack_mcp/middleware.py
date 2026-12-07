"""Cross-cutting behaviour applied to every tool call."""

from __future__ import annotations

import logging
import time

from fastmcp.server.middleware import Middleware, MiddlewareContext
from fastmcp.tools.base import ToolResult
from mcp.types import TextContent

from .session import current_user

log = logging.getLogger("classtrack_mcp.audit")


class NeverEmptyResult(Middleware):
    """FastMCP turns an empty list into *zero* content blocks, so the model sees
    nothing at all. Always return at least an explicit "[]" so every client
    (Claude, ChatGPT, ...) can tell "no results" apart from "tool broke"."""

    async def on_call_tool(self, context: MiddlewareContext, call_next) -> ToolResult:
        result = await call_next(context)
        if not result.content and result.structured_content is None:
            result.content = [TextContent(type="text", text="[]")]
        return result


class AuditLog(Middleware):
    """One log line per tool call: who, what, how long, ok/error. No arguments are
    logged (they may contain personal data)."""

    async def on_call_tool(self, context: MiddlewareContext, call_next) -> ToolResult:
        start = time.perf_counter()
        tool = context.message.name
        try:
            who = current_user()
            actor = f"{who.role}:{who.user_id}"
        except Exception:
            actor = "anonymous"
        try:
            result = await call_next(context)
        except Exception as exc:
            log.info("tool=%s actor=%s status=error(%s) ms=%.0f", tool, actor,
                     type(exc).__name__, (time.perf_counter() - start) * 1000)
            raise
        log.info("tool=%s actor=%s status=ok ms=%.0f", tool, actor,
                 (time.perf_counter() - start) * 1000)
        return result
