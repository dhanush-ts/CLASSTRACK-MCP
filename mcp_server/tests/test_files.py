"""File tools end to end: staff publishes material + homework, student submits,
staff downloads and re-uploads the marks sheet. Plus the upload/download guards."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastmcp.exceptions import ToolError

from classtrack_mcp.tools._files import backend_media_path, read_upload

from .test_e2e import data
from .test_local_mode import chat_login, local_client  # noqa: F401  (fixture)


async def test_file_workflow(local_client, tmp_path):  # noqa: F811
    async with local_client("staff.sqlite3") as staff, local_client("student.sqlite3") as student:
        await chat_login(staff, "staff")
        await chat_login(student, "student")

        staff_subjects = {s["id"] for s in data(await staff.call_tool("list_subjects"))}
        shared = [s["id"] for s in data(await student.call_tool("list_subjects")) if s["id"] in staff_subjects]
        assert shared, "test data: the staff user must teach one of the student's subjects"
        sid = shared[0]

        # --- staff: study material, from AI-written text
        up = data(await staff.call_tool("upload_material", {
            "subject_id": sid, "name": "E2E notes", "text_content": "# Unit 1\nMonads are burritos.",
            "filename": "unit1.md"}))
        assert up["uploaded"] and up["file_name"] == "unit1.md"
        mats = data(await student.call_tool("list_materials", {"subject_id": sid}))
        mat = next(m for m in mats if m["name"] == "E2E notes")

        got = data(await student.call_tool("download_material", {"subject_id": sid, "material_id": mat["id"]}))
        saved = Path(got["saved_to"])
        assert saved.read_text(encoding="utf-8").startswith("# Unit 1")

        # --- staff: homework; student: submit a real file from disk
        await staff.call_tool("create_homework", {
            "subject_id": sid, "title": "E2E upload hw", "description": "Upload your answer",
            "due_at": "2030-01-01T23:59"})
        hw = next(h for h in data(await student.call_tool("list_homework", {"subject_id": sid}))
                  if h["title"] == "E2E upload hw")
        answer = tmp_path / "answer.py"
        answer.write_text("print('hello')\n")
        sub = data(await student.call_tool("submit_homework", {"homework_id": hw["id"], "file_path": str(answer)}))
        assert sub["submitted"] and sub["file_name"] == "answer.py"
        mine = data(await student.call_tool("list_homework_submissions", {"homework_id": hw["id"]}))
        assert mine and mine[-1]["submitted_file"].endswith(".py")

        # staff sees it and grades it
        subs = data(await staff.call_tool("list_homework_submissions", {"homework_id": hw["id"]}))
        await staff.call_tool("grade_submission", {"submission_id": subs[-1]["id"], "grade": 9, "feedback": "nice"})

        # --- staff: marks sheet round trip
        sheet = data(await staff.call_tool("download_marks_template", {"subject_id": sid}))
        assert sheet["saved_to"].endswith(".xlsx") and Path(sheet["saved_to"]).stat().st_size > 0
        res = data(await staff.call_tool("upload_marks_sheet", {
            "subject_id": sid, "exam": "CAT 3", "total": 50, "file_path": sheet["saved_to"]}))
        assert res["updated"]

        # --- role and safety guards
        with pytest.raises(ToolError, match="isn't available for student"):
            await student.call_tool("upload_material", {"subject_id": sid, "name": "x",
                                                        "text_content": "x", "filename": "x.txt"})
        secret = tmp_path / ".env"
        secret.write_text("SECRET=1")
        with pytest.raises(ToolError, match="can't be uploaded"):
            await student.call_tool("submit_homework", {"homework_id": hw["id"], "file_path": str(secret)})

        await staff.call_tool("delete_material", {"material_id": mat["id"]})
        mats = data(await student.call_tool("list_materials", {"subject_id": sid}))
        assert all(m["id"] != mat["id"] for m in mats)


def test_file_path_refused_in_http_mode(tmp_path):
    f = tmp_path / "a.txt"
    f.write_text("x")
    with pytest.raises(ToolError, match="local mode"):
        read_upload(local=False, file_path=str(f), text_content=None, content_base64=None, filename=None)
    up = read_upload(local=False, file_path=None, text_content=None, content_base64="aGk=", filename="a.txt")
    assert up.data == b"hi"


def test_downloads_only_from_our_backend():
    ok = backend_media_path("http://localhost:8000/media/materials/a.pdf", "http://localhost:8000")
    assert ok == "http://localhost:8000/media/materials/a.pdf"
    assert backend_media_path("http://127.0.0.1:8000/media/x.pdf", "http://localhost:8000")
    for bad in ("https://evil.example/media/a.pdf", "http://localhost:9999/media/a.pdf",
                "http://localhost:8000/api/user/profile/"):
        with pytest.raises(ToolError):
            backend_media_path(bad, "http://localhost:8000")
