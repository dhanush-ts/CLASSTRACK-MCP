"""Subjects, timetable, attendance and marks."""

from typing import Annotated, Any, Literal

from fastmcp.exceptions import ToolError
from pydantic import Field

from ..session import STAFF, STAFF_OR_STUDENT, STUDENT, Api, Services, current_user
from ._common import IDEMPOTENT_WRITE, READ, Day, day_number, iso_date

SubjectId = Annotated[int, Field(description="Numeric subject id from list_subjects", ge=1)]


def register(mcp, svc: Services, api: Api) -> None:
    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"academics"})
    async def list_subjects() -> Any:
        """List subjects. Students get their class's subjects; staff get the subjects
        they teach (with a count of students per learner category). Each item has the
        numeric `id` other tools need."""
        return await api.get("user/subject/")

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"academics"})
    async def get_timetable(day: Day = "today") -> Any:
        """Timetable periods for one day, in time order. Students see their class's
        timetable; staff see the periods they teach."""
        n = day_number(day)
        return {"day": day, "weekday_number": n, "periods": await api.get(f"features/timetable/{n}/")}

    @mcp.tool(auth=STUDENT, annotations=READ, tags={"attendance"})
    async def get_my_attendance(
        date: Annotated[
            str | None,
            Field(description="YYYY-MM-DD for one day's records; omit for per-subject totals"),
        ] = None,
    ) -> Any:
        """The signed-in student's attendance. Without a date: totals per subject
        (present/absent/OD and a computed percentage). With a date: that day's records."""
        if date:
            return await api.get(f"student/attendance/{iso_date(date)}/")
        summary = await api.get("student/attendance/")
        for stats in summary.values():
            total = stats.get("total") or 0
            attended = (stats.get("present") or 0) + (stats.get("OD") or 0)
            stats["percent"] = round(attended * 100 / total, 1) if total else None
        return summary

    @mcp.tool(auth=STAFF, annotations=READ, tags={"attendance"})
    async def get_subject_attendance(
        subject_id: SubjectId,
        date: Annotated[
            str | None,
            Field(description="YYYY-MM-DD for that day's roll call; omit for overall stats"),
        ] = None,
    ) -> Any:
        """Attendance for a subject you teach. Overall: per-student totals plus the last
        15 days of history. With a date: each student's status that day."""
        suffix = iso_date(date) if date else "overall"
        return await api.get(f"student/sub-attendance/{subject_id}/{suffix}/")

    @mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"attendance"})
    async def mark_on_duty(
        subject_id: SubjectId,
        rollno: Annotated[int, Field(description="Student roll number")],
        date: Annotated[str | None, Field(description="YYYY-MM-DD, defaults to today")] = None,
    ) -> Any:
        """Mark a student as On Duty (OD) for a subject's period on a date. The subject
        must have a timetable slot on that weekday."""
        return await api.post(
            "student/attendance/OD/",
            {"subject": subject_id, "rollno": rollno, "date": iso_date(date)},
        )

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"marks"})
    async def get_marks(
        subject_id: SubjectId,
        exam: Annotated[
            Literal["CAT 1", "CAT 2", "CAT 3", "SEM"] | None,
            Field(description="Only this exam; omit for all exams"),
        ] = None,
    ) -> Any:
        """Marks for a subject. Students see only their own marks; staff see the whole
        class. Each record has an `id` usable with update_mark."""
        marks = await api.get(f"student/mark/{subject_id}/")
        if exam:
            marks = [m for m in marks if m.get("exam") == exam]
        return marks

    @mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"marks"})
    async def update_mark(
        mark_id: Annotated[int, Field(description="The mark record `id` from get_marks", ge=1)],
        secured: Annotated[int, Field(description="Marks scored", ge=0)],
        total: Annotated[int, Field(description="Maximum marks", ge=1)] = 100,
    ) -> Any:
        """Set the secured/total marks on one mark record. The student gets a push
        notification about the update."""
        if secured > total:
            raise ToolError("secured cannot be greater than total")
        current_user()  # ensure signed in before writing
        return await api.patch(f"student/mark/{mark_id}/", {"secured": secured, "total": total})
