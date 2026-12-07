"""Materials, homework, doubts and the study assistant."""

from typing import Annotated, Any, Literal

from pydantic import Field

from ..session import ANY_ROLE, STAFF, STAFF_OR_STUDENT, STUDENT, Api, Services
from ._common import IDEMPOTENT_WRITE, READ, WRITE, iso_datetime

SubjectId = Annotated[int, Field(description="Numeric subject id from list_subjects", ge=1)]
DoubtKind = Literal["personal", "common"]

CATEGORIES = {"common": 0, "weak_learner": 1, "average": 2, "good": 3, "topper": 4}


def register(mcp, svc: Services, api: Api) -> None:
    # ------------------------------------------------------------ materials
    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"materials"})
    async def list_materials(subject_id: SubjectId) -> Any:
        """Study materials (files) for a subject. Students only see materials for their
        learner category. Each item has an `id` usable with ask_study_assistant."""
        return await api.get(f"student/material/{subject_id}/")

    # ------------------------------------------------------------- homework
    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"homework"})
    async def list_homework(subject_id: SubjectId) -> Any:
        """Homework assignments for a subject, with due dates."""
        return await api.get(f"student/homework/{subject_id}/")

    @mcp.tool(auth=STAFF, annotations=WRITE, tags={"homework"})
    async def create_homework(
        subject_id: SubjectId,
        title: Annotated[str, Field(min_length=1, max_length=255)],
        description: Annotated[str, Field(min_length=1)],
        due_at: Annotated[str, Field(description="ISO datetime, e.g. 2026-12-14T23:59")],
    ) -> Any:
        """Assign new homework to a subject's class. Students are notified."""
        due = iso_datetime(due_at, "due_at")
        return await api.post(
            "student/homework/",
            {"subject_id": subject_id, "title": title, "description": description,
             "due_at": due.isoformat()},
        )

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"homework"})
    async def list_homework_submissions(
        homework_id: Annotated[int, Field(description="Homework `id` from list_homework", ge=1)],
    ) -> Any:
        """Submissions for a homework. Staff see everyone's; students see their own."""
        return await api.get(f"student/homework-submission/{homework_id}/")

    @mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"homework"})
    async def grade_submission(
        submission_id: Annotated[int, Field(description="Submission `id`", ge=1)],
        grade: Annotated[int, Field(ge=0, le=10, description="Grade out of 10")],
        feedback: Annotated[str | None, Field(description="Comments for the student")] = None,
    ) -> Any:
        """Grade a homework submission (0-10) and optionally leave feedback."""
        body: dict[str, Any] = {"grade": grade}
        if feedback is not None:
            body["feedback"] = feedback
        return await api.patch(f"student/homework-submission/{submission_id}/", body)

    # --------------------------------------------------------------- doubts
    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"doubts"})
    async def list_doubts(subject_id: SubjectId, kind: DoubtKind = "common") -> Any:
        """Questions asked in a subject. `common` doubts are visible to the whole class;
        `personal` doubts are private between a student and the staff."""
        return await api.get(f"student/doubt/{subject_id}/{kind}/")

    @mcp.tool(auth=STUDENT, annotations=WRITE, tags={"doubts"})
    async def ask_doubt(
        subject_id: SubjectId,
        question: Annotated[str, Field(min_length=3)],
        kind: DoubtKind = "common",
    ) -> Any:
        """Ask a doubt in a subject. The subject's staff member gets a notification."""
        return await api.post(f"student/doubt/{subject_id}/{kind}/", {"question": question})

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"doubts"})
    async def list_answers(
        doubt_id: Annotated[int, Field(description="Doubt `id` from list_doubts", ge=1)],
    ) -> Any:
        """Answers posted on a doubt, by students or staff."""
        return await api.get(f"student/answer/{doubt_id}/")

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=WRITE, tags={"doubts"})
    async def answer_doubt(
        doubt_id: Annotated[int, Field(ge=1)],
        content: Annotated[str, Field(min_length=1)],
    ) -> Any:
        """Post an answer on a doubt as the signed-in user."""
        return await api.post(f"student/answer/{doubt_id}/", {"content": content})

    # ------------------------------------------------------ study assistant
    @mcp.tool(
        auth=ANY_ROLE,
        annotations=READ.model_copy(update={"openWorldHint": True}),
        tags={"study"},
    )
    async def ask_study_assistant(
        question: Annotated[str, Field(min_length=3)],
        material_id: Annotated[
            int | None,
            Field(description="Answer from this material's PDF (id from list_materials); omit for a general answer"),
        ] = None,
    ) -> Any:
        """Ask ClassTrack's built-in study assistant. It answers from a course PDF (or
        generally) and suggests YouTube videos."""
        return await api.post(
            "features/query/",
            {"fileID": material_id if material_id is not None else "general", "question": question},
        )
