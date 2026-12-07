"""Final capture: exactly the screens used in the README (anonymised demo data)."""
import json
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

API = "http://127.0.0.1:8766/api/"
WEB = "http://localhost:4173"
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
acc = json.loads((Path(__file__).resolve().parents[2] / "backend" / "devtools" / ".demo_accounts.json").read_text())
print("logging in as", {k: v for k, v in acc.items() if k != "password"})


def token(kind):
    r = httpx.post(API + "user/login/", json={"id": str(acc[kind]), "user_type": kind, "password": acc["password"]})
    r.raise_for_status()
    return r.json()["token"]


def settle(page, extra=2.0):
    try:
        page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    time.sleep(extra)


def login(page, kind, dark=False):
    tok = token(kind)
    page.evaluate("""([t, k, d]) => { localStorage.clear();
        localStorage.setItem('jwt', JSON.stringify(t));
        localStorage.setItem('teacher', JSON.stringify(k === 'staff'));
        localStorage.setItem('admin', JSON.stringify(k === 'admin'));
        localStorage.setItem('dark', JSON.stringify(d)); }""", [tok, kind, dark])
    return tok


def menu(page, label):
    page.get_by_text(label, exact=True).first.click()
    settle(page)


def save(page, name):
    page.screenshot(path=str(OUT / f"{name}.png"))
    print("saved", name, flush=True)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_context(viewport={"width": 1440, "height": 900}).new_page()
    page.goto(WEB + "/")
    settle(page)
    save(page, "01-signin")

    # ---- student
    tok = login(page, "student")
    sid = httpx.get(API + "user/subject/", headers={"Authorization": f"Bearer {tok}"}).json()[0]["id"]
    page.goto(WEB + "/nwhm"); settle(page); save(page, "02-student-subjects")
    menu(page, "Attendance"); save(page, "03-student-attendance")
    page.goto(WEB + "/nwhm"); settle(page); menu(page, "Table"); save(page, "04-student-timetable")
    page.goto(WEB + f"/nwhm/home/{sid}"); settle(page, 2.5); save(page, "05-student-marks")
    page.goto(WEB + f"/nwhm/home/{sid}"); settle(page); menu(page, "Feedback"); save(page, "06-student-feedback")
    page.goto(WEB + "/nwhm"); settle(page, 3)
    page.get_by_role("button", name="English").first.click(); time.sleep(1.2)
    save(page, "07-translate-menu")
    page.keyboard.press("Escape")

    # ---- staff
    tok = login(page, "staff")
    sid = httpx.get(API + "user/subject/", headers={"Authorization": f"Bearer {tok}"}).json()[0]["id"]
    page.goto(WEB + f"/nwhm/home/{sid}"); settle(page, 2.5); save(page, "08-staff-marks")
    for name, label in [("09-staff-feedback-ai", "Feedback"), ("10-staff-analytics", "Dashboard"),
                        ("11-staff-attendance", "Overall Attendance"), ("12-staff-doubts", "Doubt room"),
                        ("13-staff-materials", "Learning Path")]:
        page.goto(WEB + f"/nwhm/home/{sid}"); settle(page); menu(page, label); save(page, name)

    # ---- admin
    login(page, "admin")
    page.goto(WEB + "/admin"); settle(page, 3); save(page, "14-admin-dashboard")
    menu(page, "Classes"); save(page, "15-admin-classes")
    page.goto(WEB + "/admin/1"); settle(page, 3); save(page, "16-admin-class")
    page.goto(WEB + "/admin"); settle(page, 3); menu(page, "Resource"); save(page, "17-admin-resources")

    # ---- dark mode + Hindi
    login(page, "admin", dark=True)
    page.goto(WEB + "/admin"); settle(page, 3); save(page, "18-admin-dark")
    login(page, "student", dark=True)
    page.goto(WEB + "/nwhm"); settle(page); menu(page, "Attendance"); save(page, "19-student-attendance-dark")
    login(page, "student")
    page.goto(WEB + "/nwhm"); settle(page, 3); menu(page, "Table")
    page.get_by_role("button", name="English").first.click(); time.sleep(1)
    page.get_by_role("menuitemradio").filter(has_text="Hindi").first.click()
    time.sleep(7)
    save(page, "20-student-hindi")
    browser.close()
