"""Reusable prompt templates. Clients show these as slash-commands / quick actions."""

from .session import ADMIN, STAFF, STUDENT


def register(mcp) -> None:
    @mcp.prompt(auth=STUDENT, tags={"student"})
    def weekly_study_plan() -> str:
        """Build a study plan from my timetable, attendance, marks and pending homework."""
        return (
            "Use the ClassTrack tools to build my study plan for the coming week. "
            "1) Call whoami and list_subjects. 2) Call get_my_attendance and get_marks for "
            "each subject. 3) Call list_homework for each subject and keep the ones not yet "
            "due. 4) Call get_timetable for each weekday. Then produce a day-by-day plan "
            "that prioritises subjects where attendance is below 75% or marks are lowest, "
            "and schedules homework before its due date."
        )

    @mcp.prompt(auth=STAFF, tags={"staff"})
    def class_health_check(subject_id: int) -> str:
        """Review attendance, marks, feedback and engagement for one of my subjects."""
        return (
            f"For ClassTrack subject {subject_id}: call get_subject_attendance, get_marks, "
            "get_feedback and get_class_interaction. Summarise: students below 75% "
            "attendance, students failing any exam (below 50% of total), the main themes "
            "in feedback, and the engagement trend. End with 3 concrete actions."
        )

    @mcp.prompt(auth=ADMIN, tags={"admin"})
    def institution_report() -> str:
        """An executive summary of the whole institution."""
        return (
            "Call dashboard_overview and list_classes, then class_report for each class. "
            "Write an executive summary: best and worst departments, subjects needing "
            "attention (low rating or engagement), classes with low attendance, and "
            "resources needing service (list_resources)."
        )
