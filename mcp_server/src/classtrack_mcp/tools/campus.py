"""Events, feedback, classroom interaction and resource booking."""

from typing import Annotated, Any, Literal

from fastmcp.exceptions import ToolError
from pydantic import Field

from ..session import (
    ADMIN, STAFF, STAFF_OR_ADMIN, STUDENT, Api, Services,
)
from ._common import IDEMPOTENT_WRITE, READ, WRITE, iso_date, iso_datetime

SubjectId = Annotated[int, Field(description="Numeric subject id", ge=1)]
Department = Literal["CSE", "AIML", "AIDS", "IT", "ECE", "EEE", "MECH", "CIVIL"]

RESOURCE_TYPES = {
    1: "Projector", 2: "Smart Board", 3: "Computer", 4: "Microphone",
    5: "Classroom Speaker", 6: "Seminar Hall", 7: "Projector Classroom",
}
ResourceType = Annotated[
    int,
    Field(ge=1, le=7, description="; ".join(f"{k}={v}" for k, v in RESOURCE_TYPES.items())),
]


def register(mcp, svc: Services, api: Api) -> None:
    # --------------------------------------------------------------- events
    @mcp.tool(auth=STUDENT, annotations=READ, tags={"events"})
    async def list_upcoming_events() -> Any:
        """Upcoming events for the student's year and department."""
        return await api.get("features/events/")

    @mcp.tool(auth=STAFF, annotations=WRITE, tags={"events"})
    async def create_event(
        title: Annotated[str, Field(min_length=1, max_length=255)],
        date: Annotated[str, Field(description="YYYY-MM-DD")],
        description: str,
        year: Annotated[int, Field(ge=1, le=4)],
        department: Department,
    ) -> Any:
        """Announce an event to every student of a year + department."""
        return await api.post(
            "features/events/",
            {"title": title, "date": iso_date(date), "description": description,
             "year": year, "department": department},
        )

    # ------------------------------------------------------------- feedback
    @mcp.tool(auth=STUDENT, annotations=WRITE, tags={"feedback"})
    async def submit_feedback(
        subject_id: SubjectId,
        rating: Annotated[float, Field(ge=0, le=5, description="0-5 stars")],
        comment: Annotated[str, Field(min_length=1)],
    ) -> Any:
        """Leave anonymous feedback on a subject."""
        return await api.post(
            "features/feedback/", {"subjectID": subject_id, "rating": rating, "comment": comment}
        )

    @mcp.tool(auth=STAFF, annotations=READ, tags={"feedback"})
    async def get_feedback(subject_id: SubjectId) -> Any:
        """Average rating, every comment and an AI summary of student feedback for a subject."""
        return await api.get(f"features/feedback/{subject_id}/")

    @mcp.tool(auth=STAFF_OR_ADMIN, annotations=READ, tags={"analytics"})
    async def get_class_interaction(subject_id: SubjectId) -> Any:
        """Classroom engagement measured by the camera model (reading / writing / hand
        raising counts and percentile), newest first."""
        return await api.get(f"features/interaction/{subject_id}/")

    # ------------------------------------------------------------ resources
    @mcp.tool(auth=STAFF_OR_ADMIN, annotations=READ, tags={"resources"})
    async def list_resources() -> Any:
        """Bookable resources (projectors, halls, ...). Staff see one entry per available
        type; admins see every unit with usage hours and service status."""
        return await api.get("features/resource/")

    @mcp.tool(auth=STAFF, annotations=WRITE, tags={"resources"})
    async def book_resource(
        resource_type: ResourceType,
        start: Annotated[str, Field(description="ISO datetime, e.g. 2026-12-08T10:00")],
        end: Annotated[str, Field(description="ISO datetime, after start")],
    ) -> Any:
        """Book the least-used free unit of a resource type for a time window."""
        s, e = iso_datetime(start, "start"), iso_datetime(end, "end")
        if e <= s:
            raise ToolError("end must be after start")
        fmt = "%Y-%m-%d %H:%M:%S"
        return await api.post(
            "features/resource/",
            {"resource_type": resource_type, "start_time": s.strftime(fmt), "end_time": e.strftime(fmt)},
        )

    @mcp.tool(auth=STAFF_OR_ADMIN, annotations=READ, tags={"resources"})
    async def list_resource_bookings() -> Any:
        """Resource bookings. Staff see their own; admins see everyone's."""
        return await api.get("features/resource-usage/")

    @mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"resources"})
    async def return_resource(
        booking_id: Annotated[int, Field(description="Booking `id` from list_resource_bookings", ge=1)],
    ) -> Any:
        """Mark a booked resource as returned/submitted."""
        return await api.patch(f"features/resource-usage/{booking_id}/", {})

    @mcp.tool(auth=ADMIN, annotations=WRITE, tags={"resources", "admin"})
    async def create_resource(
        name: Annotated[str, Field(min_length=1, max_length=255)],
        resource_type: ResourceType,
        max_usage_time_hours: Annotated[int, Field(ge=1, description="Hours of use before service is due")],
        is_room: bool = False,
        purchased_date: Annotated[str | None, Field(description="YYYY-MM-DD")] = None,
    ) -> Any:
        """Add a new physical resource to the inventory."""
        body: dict[str, Any] = {
            "name": name, "resource_type": resource_type,
            "max_usage_time_hours": max_usage_time_hours, "is_room": is_room,
        }
        if purchased_date:
            body["purchased_date"] = iso_date(purchased_date, "purchased_date")
        return await api.post("features/resource-creation/", body)

    @mcp.tool(auth=ADMIN, annotations=IDEMPOTENT_WRITE, tags={"resources", "admin"})
    async def mark_resource_serviced(
        resource_id: Annotated[int, Field(description="Resource `id` from list_resources", ge=1)],
    ) -> Any:
        """Reset a resource's usage counter after maintenance so it can be booked again."""
        return await api.patch(f"features/resource/{resource_id}/", {})
