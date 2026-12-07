"""Shared bits for tool modules."""

from datetime import date, datetime, timedelta
from typing import Literal

from fastmcp.exceptions import ToolError
from mcp.types import ToolAnnotations

# Tool annotations are hints every MCP client understands. ChatGPT, Claude etc.
# use them to decide when to ask the human for confirmation.
READ = ToolAnnotations(readOnlyHint=True, openWorldHint=False)
WRITE = ToolAnnotations(readOnlyHint=False, destructiveHint=False, openWorldHint=False)
IDEMPOTENT_WRITE = ToolAnnotations(
    readOnlyHint=False, destructiveHint=False, idempotentHint=True, openWorldHint=False
)

Day = Literal[
    "today", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
]
_WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


def day_number(day: Day) -> int:
    """ClassTrack stores weekdays as 1=Monday .. 7=Sunday (isoweekday)."""
    if day == "today":
        return date.today().isoweekday()
    if day == "tomorrow":
        return (date.today() + timedelta(days=1)).isoweekday()
    return _WEEKDAYS.index(day) + 1


def iso_date(value: str | None, field: str = "date") -> str:
    """Validate a YYYY-MM-DD date (defaults to today)."""
    if not value:
        return date.today().isoformat()
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError as exc:
        raise ToolError(f"{field} must be YYYY-MM-DD, got {value!r}") from exc


def iso_datetime(value: str, field: str) -> datetime:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ToolError(f"{field} must be an ISO datetime like 2026-12-08T10:00, got {value!r}") from exc
