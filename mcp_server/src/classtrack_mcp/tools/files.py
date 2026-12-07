"""Tools that move files: submitting homework, study materials, marks sheets, photos.

Each upload tool takes its file from file_path (local mode), text_content or
content_base64. The rules and guards are in _files.py.
"""

from typing import Annotated, Any, Literal

from fastmcp.exceptions import ToolError
from mcp.types import ToolAnnotations
from pydantic import Field

from ..session import ADMIN, STAFF, STAFF_OR_STUDENT, STUDENT, Api, Services
from ._common import IDEMPOTENT_WRITE, READ, WRITE
from ._files import (
    Base64Content, FileName, FilePath, TextContent, backend_media_path, deliver, read_upload,
)

SubjectId = Annotated[int, Field(description="Numeric subject id from list_subjects", ge=1)]
Category = Literal["common", "weak_learner", "average", "good", "topper"]
CATEGORIES = {"common": 0, "weak_learner": 1, "average": 2, "good": 3, "topper": 4}
Exam = Literal["CAT 1", "CAT 2", "CAT 3", "SEM"]
DESTRUCTIVE = ToolAnnotations(readOnlyHint=False, destructiveHint=True, openWorldHint=False)
IMAGE_TYPES = {"image/png", "image/jpeg", "image/gif", "image/webp"}


def register(mcp, svc: Services, api: Api) -> None:
    def upload(file_path, text_content, content_base64, filename):
        return read_upload(local=svc.local, file_path=file_path, text_content=text_content,
                           content_base64=content_base64, filename=filename)

    # ------------------------------------------------------------- homework
    @mcp.tool(auth=STUDENT, annotations=WRITE, tags={"homework", "files"})
    async def submit_homework(
        homework_id: Annotated[int, Field(description="Homework id from list_homework", ge=1)],
        file_path: FilePath = None,
        text_content: TextContent = None,
        content_base64: Base64Content = None,
        filename: FileName = None,
    ) -> Any:
        """Submit (upload) a homework file for the signed-in student. Confirm the file and
        the homework with the user first. Submitting after the due date is allowed but is
        marked late. Check the result with list_homework_submissions."""
        f = upload(file_path, text_content, content_base64, filename)
        result = await api.post("student/homework-submission/",
                                data={"homework_id": str(homework_id)},
                                files=f.as_httpx("submitted_file"))
        return {"submitted": True, **f.summary(), "submission": result}

    # ------------------------------------------------------------ materials
    @mcp.tool(auth=STAFF, annotations=WRITE, tags={"materials", "files"})
    async def upload_material(
        subject_id: SubjectId,
        name: Annotated[str, Field(description="Title students will see, e.g. 'Unit 2 notes'",
                                   min_length=1, max_length=255)],
        category: Annotated[Category, Field(
            description="Which learners see it: 'common' for everyone, or one learner group")] = "common",
        file_path: FilePath = None,
        text_content: TextContent = None,
        content_base64: Base64Content = None,
        filename: FileName = None,
    ) -> Any:
        """Upload a study material file to a subject you teach."""
        f = upload(file_path, text_content, content_base64, filename)
        result = await api.post(f"student/material/{subject_id}/",
                                data={"name": name, "category": str(CATEGORIES[category])},
                                files=f.as_httpx("file"))
        return {"uploaded": True, **f.summary(), "result": result}

    @mcp.tool(auth=STAFF, annotations=DESTRUCTIVE, tags={"materials"})
    async def delete_material(
        material_id: Annotated[int, Field(description="Material id from list_materials", ge=1)],
    ) -> Any:
        """Permanently delete a study material from a subject you teach. Confirm with the
        user first: this can't be undone."""
        await api.delete(f"student/material/{material_id}/")
        return {"deleted": True, "material_id": material_id}

    @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"materials", "files"})
    async def download_material(
        subject_id: SubjectId,
        material_id: Annotated[int, Field(description="Material id from list_materials", ge=1)],
    ) -> Any:
        """Download a study material. On this computer (local mode) it is saved to
        Downloads/ClassTrack and the path is returned; otherwise the file is returned inline."""
        materials = await api.get(f"student/material/{subject_id}/")
        item = next((m for m in materials or [] if m.get("id") == material_id), None)
        if item is None or not item.get("file"):
            raise ToolError("That material isn't in this subject (or isn't visible to you).")
        url = backend_media_path(item["file"], svc.backend_url)
        data, mime = await api.get_bytes(url)
        name = item["file"].rsplit("/", 1)[-1]
        return deliver(data, name, mime, local=svc.local, download_dir=svc.download_dir)

    # ---------------------------------------------------------------- marks
    @mcp.tool(auth=STAFF, annotations=READ, tags={"marks", "files"})
    async def download_marks_template(subject_id: SubjectId) -> Any:
        """Download the class's marks spreadsheet (Roll No, Name, Mark) for a subject you
        teach. Fill the Mark column, then upload it with upload_marks_sheet."""
        data, mime = await api.get_bytes(f"student/mark/excel/{subject_id}/")
        return deliver(data, f"marks_subject_{subject_id}.xlsx", mime,
                       local=svc.local, download_dir=svc.download_dir)

    @mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"marks", "files"})
    async def upload_marks_sheet(
        subject_id: SubjectId,
        exam: Exam,
        total: Annotated[int, Field(description="Maximum marks for this exam", ge=1, le=1000)] = 100,
        file_path: FilePath = None,
        content_base64: Base64Content = None,
        filename: FileName = None,
    ) -> Any:
        """Set every student's marks for one exam from a filled .xlsx sheet (from
        download_marks_template). Overwrites existing marks for that exam: confirm first."""
        f = upload(file_path, None, content_base64, filename)
        if not f.name.lower().endswith(".xlsx"):
            raise ToolError("The marks sheet must be an .xlsx file.")
        result = await api.patch(f"student/mark/excel/{subject_id}/",
                                 data={"exam": exam, "total": str(total)},
                                 files=f.as_httpx("file"))
        return {"updated": True, "exam": exam, **f.summary(), "result": result}

    # -------------------------------------------------------------- profile
    @mcp.tool(auth=STUDENT, annotations=IDEMPOTENT_WRITE, tags={"account", "files"})
    async def set_profile_photo(
        file_path: FilePath = None,
        content_base64: Base64Content = None,
        filename: FileName = None,
    ) -> Any:
        """Set the signed-in student's profile photo (png, jpg, gif or webp)."""
        f = upload(file_path, None, content_base64, filename)
        if f.mime not in IMAGE_TYPES:
            raise ToolError("The profile photo must be a png, jpg, gif or webp image.")
        await api.patch("user/profile/", data={}, files=f.as_httpx("profile_photo"))
        return {"updated": True, **f.summary()}

    # ------------------------------------------------------------ resources
    @mcp.tool(auth=ADMIN, annotations=READ, tags={"resources", "admin"})
    async def list_resource_types() -> Any:
        """The resource types that can be used with create_resource."""
        return await api.get("features/resource-creation/")
