"""Admin dashboard analytics."""

from typing import Annotated, Any

from pydantic import Field

from ..session import ADMIN, Api, Services
from ._common import READ


def register(mcp, svc: Services, api: Api) -> None:
    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def dashboard_overview() -> Any:
        """Institution-wide stats: highest/lowest rated and most/least interactive
        subjects, top and bottom departments by marks, exam-wise department averages."""
        return await api.get("dashboard/top-stats/")

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def list_classes() -> Any:
        """Every class (year, department, section) with its numeric `id`."""
        return await api.get("dashboard/class-stats/classes/")

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def class_report(
        class_id: Annotated[int, Field(description="Class `id` from list_classes", ge=1)],
    ) -> Any:
        """Per-subject marks/attendance/interactivity and per-student averages for a class."""
        return await api.get(f"dashboard/class-stats/{class_id}/")

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def search_students(
        name: Annotated[str | None, Field(description="Part of the name")] = None,
        rollno: Annotated[str | None, Field(description="Part of the roll number")] = None,
        class_id: Annotated[int | None, Field(description="Restrict to a class id")] = None,
    ) -> Any:
        """Find students by name, roll number and/or class."""
        body = {k: v for k, v in {"name": name, "rollno": rollno, "klass": class_id}.items() if v is not None}
        return await api.post("dashboard/student/search/", body)

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def student_report(rollno: Annotated[int, Field(description="Student roll number")]) -> Any:
        """A student's profile plus marks and attendance in every subject."""
        return await api.get(f"dashboard/student/{rollno}/")

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def search_staff(
        name: Annotated[str | None, Field(description="Part of the name")] = None,
        staff_id: Annotated[str | None, Field(description="Exact staff id")] = None,
    ) -> Any:
        """Find staff members by name or id."""
        body = {k: v for k, v in {"name": name, "id": staff_id}.items() if v is not None}
        return await api.post("dashboard/staff/search/", body)

    @mcp.tool(auth=ADMIN, annotations=READ, tags={"admin"})
    async def staff_report(staff_id: Annotated[str, Field(description="Staff id, e.g. CS101")]) -> Any:
        """Performance of every subject a staff member teaches (marks, attendance, interactivity)."""
        return await api.get(f"dashboard/staff/{staff_id}/")
