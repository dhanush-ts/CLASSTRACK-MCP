"""Anonymise a COPY of the database for demos and screenshots.

Used by run_test_backend.py when DEMO_DATA=1. It never touches the real db.sqlite3.
It replaces everything that identifies a real person:
  * student, staff and admin names         → generated names
  * student roll numbers                   → 24001, 24002, ...
  * staff login ids                        → STAFF01, STAFF02, ... (and every reference)
  * profile photos, push tokens            → cleared
  * classroom camera photos                → deleted
  * feedback comments, doubts, answers     → sample text
Structure (classes, subjects, timetable, attendance, marks) is kept, so the app
looks exactly like it does with real data.
"""

from __future__ import annotations

import itertools
import json
import sqlite3
from pathlib import Path

FIRST = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Isha", "Kabir", "Meera", "Rohan", "Saanvi",
         "Aditya", "Kavya", "Ishaan", "Nisha", "Karthik", "Priya", "Rahul", "Sneha", "Varun", "Tara"]
LAST = ["Sharma", "Iyer", "Reddy", "Nair", "Gupta", "Menon", "Patel", "Rao", "Das", "Joshi",
        "Kumar", "Pillai", "Verma", "Bose", "Shetty", "Singh", "Mehta", "Chopra", "Krishnan", "Sen"]
STAFF = ["Dr. Lakshmi Narayanan", "Prof. Arvind Menon", "Dr. Kavitha Rao", "Prof. Suresh Iyer",
         "Dr. Farah Khan", "Prof. Deepak Joshi", "Dr. Meenakshi Pillai", "Prof. Rajiv Bose"]
FEEDBACK = [
    "Explains concepts clearly with real-world examples.",
    "The lab sessions were really helpful.",
    "Could we get more practice problems before the exam?",
    "Great pace, and doubts are always answered.",
    "Slides are good; sharing them earlier would help.",
    "Very engaging classes, I enjoy this subject now.",
    "Please revise the tougher topics once more.",
    "Assignments match what we learn in class. Thanks!",
]
DOUBTS = [
    "What is the difference between a primary key and a unique key?",
    "Can you explain normalization up to 3NF with an example?",
    "How does indexing improve query performance?",
    "When should we use a LEFT JOIN instead of an INNER JOIN?",
]
ANSWERS = [
    "Great question! A primary key can't be NULL and there's only one per table.",
    "Think of 3NF as removing transitive dependencies. Check the shared notes, page 12.",
    "Indexes work like a book's index: they let the database skip a full scan.",
    "Use a LEFT JOIN when you need every row from the left table, even without a match.",
]


STAFF_REFERENCES = [("user_manager_subject", "staff_id"), ("features_usagehistory", "user_id"),
                    ("student_manager_answer", "staff_author_id")]


def anonymise(db_path: Path, keep_ids: list) -> dict:
    """Anonymise db_path in place. Returns {old id: new id} for the student roll numbers
    and staff ids in keep_ids (so the caller can still log in as its test accounts)."""
    con = sqlite3.connect(db_path)
    cur = con.cursor()

    names = (f"{f} {l}" for f, l in itertools.product(FIRST, LAST))
    students = cur.execute("SELECT id, rollno FROM user_manager_student ORDER BY id").fetchall()
    mapping = {}
    # two passes so the new roll numbers never collide with old ones (rollno is unique)
    cur.execute("UPDATE user_manager_student SET rollno = 900000000 + id")
    for n, (pk, old) in enumerate(students, start=1):
        new = 24000 + n
        cur.execute("UPDATE user_manager_student SET rollno=?, name=?, profile_photo='', fcm_token=NULL "
                    "WHERE id=?", (new, next(names), pk))
        if old in keep_ids:
            mapping[old] = new

    staff_ids = [r[0] for r in cur.execute("SELECT id FROM user_manager_staff ORDER BY id")]
    for n, old in enumerate(staff_ids, start=1):
        new = f"STAFF{n:02d}"
        cur.execute("UPDATE user_manager_staff SET id=? WHERE id=?", (new, old))
        for table, column in STAFF_REFERENCES:
            cur.execute(f"UPDATE {table} SET {column}=? WHERE {column}=?", (new, old))
        if old in keep_ids:
            mapping[old] = new

    for (pk,), name in zip(cur.execute("SELECT id FROM user_manager_staff ORDER BY id").fetchall(),
                           itertools.cycle(STAFF)):
        cur.execute("UPDATE user_manager_staff SET name=?, fcm_token=NULL WHERE id=?", (name, pk))
    cur.execute("UPDATE user_manager_admin SET name='Admin Office', fcm_token=NULL")

    for table, column, samples in (("features_feedback", "comment", FEEDBACK),
                                   ("student_manager_doubt", "question", DOUBTS),
                                   ("student_manager_answer", "content", ANSWERS)):
        ids = [r[0] for r in cur.execute(f"SELECT id FROM {table} ORDER BY id")]
        for pk, text in zip(ids, itertools.cycle(samples)):
            cur.execute(f"UPDATE {table} SET {column}=? WHERE id=?", (text, pk))

    cur.execute("UPDATE student_manager_homeworksubmission SET feedback='Well done!' WHERE feedback IS NOT NULL")
    cur.execute("DELETE FROM student_manager_subjectimage")  # real classroom photos
    con.commit()
    con.close()
    return mapping


def write_accounts(path: Path, accounts: dict) -> None:
    path.write_text(json.dumps(accounts, indent=2), encoding="utf-8")
