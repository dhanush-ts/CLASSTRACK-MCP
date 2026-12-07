<p align="center">
  <img src="docs/images/banner.svg" alt="ClassTrack: Smart India Hackathon 2024 winner, now with an MCP layer" width="100%">
</p>

<p align="center">
  <img alt="Python" src="https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white">
  <img alt="Django" src="https://img.shields.io/badge/Django-5.1-092E20?logo=django&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-FastMCP-f0a202">
  <img alt="OAuth" src="https://img.shields.io/badge/OAuth-2.1%20%2B%20PKCE-004aad">
  <img alt="Tests" src="https://img.shields.io/badge/tests-56%20end--to--end-2e7d32">
</p>

<p align="center">
  <img src="docs/images/hero.webp" alt="ClassTrack: admin dashboard in dark mode, AI feedback summary for staff, and the student timetable in Hindi" width="100%">
</p>

**ClassTrack** is a campus-management platform built for **Smart India Hackathon 2024**, where it won.
It replaces roll calls with **face-recognition attendance from classroom cameras**, measures classroom
engagement with computer vision, and gives students, staff and admins one place for academics,
safety and resources.

After the hackathon we went a step further: we **opened the whole platform to AI assistants** through a
secure **Model Context Protocol (MCP) layer**. A student can now tell Claude or ChatGPT *"submit my
answer for the DBMS homework"*, and a teacher can say *"summarise this week's attendance for my class"*.
The assistant acts with the user's own permissions, after the user signs in through a browser popup,
the same way GPT connectors do.

---

## Contents

- [🏆 The hackathon](#-the-hackathon)
- [✨ What it does](#-what-it-does)
- [🏗️ Architecture](#️-architecture)
- [🤖 After SIH: the MCP layer](#-after-sih-the-mcp-layer)
- [🔐 Security hardening](#-security-hardening)
- [🧪 Testing](#-testing)
- [🚀 Run it locally](#-run-it-locally)
- [📁 Repository layout](#-repository-layout)
- [📸 Gallery](#-gallery)
- [🧠 Engineering highlights](#-engineering-highlights)

---

## 🏆 The hackathon

**Smart India Hackathon (SIH) 2024: Winner.** SIH is a nationwide hackathon run by the Government of
India, in which student teams build solutions to problem statements from ministries and industry.

<!--
  Add your photos to docs/images/ with these names and they'll appear here:
    sih-winning-moment.jpg   (stage / certificate / trophy)
    sih-team.jpg             (the team)
  Then delete the two comment markers around the table below.
-->
<!--
| The win | The team |
|---|---|
| <img src="docs/images/sih-winning-moment.jpg" width="420" alt="SIH 2024 win"> | <img src="docs/images/sih-team.jpg" width="420" alt="Team"> |
-->

**What we built in the hackathon:**
- 📷 Contactless attendance: classroom cameras capture photos on a schedule, and **InsightFace** matches faces to enrolled students
- 📊 Classroom interaction analytics: a **YOLO** model scores how engaged each class is
- 🧑‍🎓 Personalised learning: study material targeted by learner category, and a **Gemini**-powered study assistant that answers from course PDFs and suggests YouTube videos
- 🚨 Campus safety: panic buttons send **Firebase** push alerts to staff and admins
- 🌐 16 Indian and global languages through Google Translate

## ✨ What it does

| Students | Staff | Admins |
|---|---|---|
| Timetable, attendance, marks | Class attendance & on-duty approvals | Institution dashboard |
| Study materials by learner level | Upload materials, create homework | Class, student and staff reports |
| Submit homework, ask doubts | Grade submissions, answer doubts | Resource inventory |
| AI study assistant | Bulk marks via Excel | Search students / staff |
| Rate subjects (anonymous) | AI summary of student feedback | Safety alerts |

## 🏗️ Architecture

<p align="center">
  <img src="docs/images/architecture.svg" alt="System architecture" width="100%">
</p>

| Layer | Stack | Folder |
|---|---|---|
| Web app | React 18, Vite, Tailwind, Radix UI | [`frontend/`](frontend) |
| API | Django 5.1, Django REST Framework, JWT | [`backend/`](backend) |
| Computer vision | InsightFace (buffalo_l), Ultralytics YOLO, OpenCV, PyTorch | [`backend/utils`](backend/utils) |
| AI layer | FastMCP, OAuth 2.1, httpx, SQLite + Fernet | [`mcp_server/`](mcp_server) |
| Integrations | Gemini, YouTube Data API, Firebase Cloud Messaging | |

## 🤖 After SIH: the MCP layer

**The problem:** every AI assistant needs its own custom integration, and handing an AI your password
or an API key is unsafe.

**The solution:** [MCP](https://modelcontextprotocol.io) is an open standard for connecting AI assistants
to tools. We built one MCP server with **FastMCP**, and any MCP client can use ClassTrack through it:
Claude Desktop, Claude Code, ChatGPT connectors, Cursor, VS Code and others.

**Design principles:**
1. **A translator, not a second backend.** Each tool calls the Django API *as the signed-in user*, so
   every permission rule of the website applies to the AI automatically.
2. **The AI never sees a password.** You sign in on a browser page. The server stores your session
   encrypted and gives the AI client only short-lived, revocable tokens.
3. **Least privilege.** The 46 tools are filtered by role, so a student's assistant never even sees
   `grade_submission`. Every call is written to an audit log.

<p align="center">
  <img src="docs/images/screens/21-mcp-signin.webp" alt="The ClassTrack sign-in page an AI assistant opens" width="620">
  <br><sub>The sign-in page an AI assistant opens. You choose your role and sign in here, and Claude never sees the password.</sub>
</p>

### Two ways to connect

**1. Remote, the "Connect" button (OAuth 2.1).** For hosted deployments and ChatGPT/Claude connectors:

```mermaid
sequenceDiagram
    autonumber
    participant AI as AI client
    participant MCP as ClassTrack MCP
    participant U as User (browser)
    participant API as Django API
    AI->>MCP: call /mcp (no token)
    MCP-->>AI: 401 + OAuth metadata
    AI->>MCP: register client (DCR), /authorize with PKCE challenge
    MCP-->>U: open sign-in page
    U->>MCP: ID + password (+ consent)
    MCP->>API: /user/login/
    API-->>MCP: JWT (stored encrypted)
    MCP-->>AI: auth code → token exchange (PKCE verified)
    AI->>MCP: tool call + access token
    MCP->>API: request with the user's JWT
    API-->>MCP: data (Django permissions applied)
    MCP-->>AI: result
```

**2. Local, "log me in" from the chat (stdio).** For Claude Desktop on your own computer. Nothing is
exposed to the internet:

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant CD as Claude Desktop
    participant MCP as ClassTrack MCP (stdio)
    participant L as Login page on 127.0.0.1
    participant API as Django API
    U->>CD: "log me in to ClassTrack"
    CD->>MCP: tools/call login
    MCP->>L: start on a random local port
    MCP-->>U: open browser at one-time link
    U->>L: ID + password
    L->>API: /user/login/
    API-->>L: JWT (stored encrypted)
    MCP-->>CD: "Signed in as Staff One (staff)" + tools/list_changed
    U->>CD: "show feedback for DBMS"
    CD->>MCP: get_feedback
    MCP->>API: GET /features/feedback/… as the user
```

### What you can ask

> **Student:** "What's my attendance this month?" · "Submit `D:\hw\answer.pdf` for the DBMS homework" ·
> "Make me a study plan for this week"
>
> **Staff:** "Mark 2318… as on-duty for yesterday" · "Download the marks sheet for SEC, then upload it as CAT 1" ·
> "Summarise feedback for Biology"
>
> **Admin:** "Give me an institution overview" · "Which class has the lowest attendance?"

Full guide: [`mcp_server/README.md`](mcp_server/README.md), covering the OAuth internals, local mode and file uploads.

## 🔐 Security hardening

Before giving AI agents access, we audited the backend and fixed every issue found. Each fix has a
regression test. The full write-up is in [`backend/SECURITY.md`](backend/SECURITY.md).

| Area | Before | After |
|---|---|---|
| Object-level authorization | Any user could read or edit other classes' data (BOLA) | Ownership checks on every subject-scoped endpoint |
| Roles | Students could upload marks and delete materials | Per-endpoint permission classes |
| JWT | No expiry; signing algorithm not pinned | `exp`/`iat` required, HS256 only, UTC |
| Devices | Camera and alert endpoints were open to anyone | `X-Device-Key` with a constant-time comparison |
| Brute force | Unlimited login attempts | Throttled per IP + account (NAT-friendly) |
| Secrets | API keys hard-coded in the source | Moved to `.env`, with an `.env.example` |
| Resilience | An AI-provider outage broke feedback with a misleading 400 | Graceful degradation, with an honest 503 |

## 🧪 Testing

**56 end-to-end tests**, run against the real servers, not mocks:

| Suite | Tests | Covers |
|---|---|---|
| `mcp_server/tests/test_e2e.py` | 11 | OAuth discovery, PKCE, refresh rotation, revocation, restart persistence, student/staff/admin flows |
| `mcp_server/tests/test_local_mode.py` | 4 | Chat-triggered login over stdio, role filtering, sign-out |
| `mcp_server/tests/test_files.py` | 3 | Homework upload, material download, Excel marks round trip, upload guards |
| `backend/security_tests/` | 38 | Every hardening fix above, plus AI-outage resilience |

The tests run against a **throwaway copy of the database**, with Firebase, Gemini and the ML models
replaced by harmless stubs. Real data is never touched, and no real push notification is ever sent.

## 🚀 Run it locally

**Prerequisites:** Python 3.11, [uv](https://docs.astral.sh/uv/), Node 18+.

```bash
# 1. Backend: http://localhost:8000
cd backend
cp .env.example .env                # fill in keys (Gemini/YouTube optional)
uv venv --python 3.11 .venv && uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py runserver 127.0.0.1:8000

# 2. Frontend: http://localhost:5173
cd frontend
cp .env.example .env
npm install && npm run dev

# 3. MCP server (remote/OAuth mode): http://localhost:9000/mcp
cd mcp_server
cp .env.example .env
uv run classtrack-mcp
```

> **Low on RAM?** Set `VISION_ENABLED=False` in `backend/.env`. The backend then starts without
> loading face recognition, YOLO or PyTorch (about 110 MB instead of about 710 MB). Camera and video
> uploads answer *503 paused*, and everything else works normally.

**Claude Desktop (local mode).** Add this to `claude_desktop_config.json`, restart Claude Desktop, then say *"log me in to ClassTrack"*:

```json
"ClassTrack": {
  "command": "<path>/mcp_server/.venv/Scripts/python.exe",
  "args": ["-m", "classtrack_mcp", "--stdio"],
  "env": { "CLASSTRACK_MCP_BACKEND_URL": "http://localhost:8000" }
}
```

**Run the tests:**
```bash
cp backend/devtools/test_accounts.example.env backend/devtools/test_accounts.env   # fill in IDs
backend/.venv/Scripts/python backend/devtools/run_test_backend.py                  # leave running
cd mcp_server && uv run pytest tests -q
cd backend && uv run --no-project --with pytest --with requests --with pyjwt python -m pytest security_tests -q
```

## 📁 Repository layout

```
.
├── backend/                  Django REST API
│   ├── user_manager/         auth (JWT, roles, device key), profiles, subjects
│   ├── student_manager/      attendance, marks, materials, homework, doubts
│   ├── features/             timetable, events, feedback, resources, AI assistant, alerts
│   ├── dashboard/            admin analytics
│   ├── utils/                face recognition + YOLO model, camera scheduler
│   ├── security_tests/       38 regression tests
│   └── SECURITY.md           the audit and every fix, explained
├── frontend/                 React web app
├── mcp_server/               FastMCP server
│   ├── src/classtrack_mcp/
│   │   ├── auth/             OAuth 2.1 provider, sign-in page, encrypted store
│   │   ├── local/            stdio mode: chat-triggered login
│   │   ├── tools/            46 tools (academics, coursework, files, campus, admin)
│   │   └── server.py         composition root
│   └── tests/                18 end-to-end tests
└── docs/images/              diagrams and photos
```

## 📸 Gallery

> All screenshots use an **anonymised demo copy** of the database (fake names, roll numbers and staff IDs;
> see `backend/devtools/demo_data.py`). No real student data is shown.

### 🧑‍🎓 Students

| | |
|---|---|
| <img src="docs/images/screens/02-student-subjects.webp" alt="Student subjects" width="100%"> | <img src="docs/images/screens/03-student-attendance.webp" alt="Attendance by subject" width="100%"> |
| **My subjects:** every course and its teacher | **Attendance:** per subject, with nudges when it drops |
| <img src="docs/images/screens/04-student-timetable.webp" alt="Timetable" width="100%"> | <img src="docs/images/screens/05-student-marks.webp" alt="Marks" width="100%"> |
| **Timetable:** day by day | **Marks:** every exam, with pass/fail at a glance |

### 👩‍🏫 Staff

| | |
|---|---|
| <img src="docs/images/screens/09-staff-feedback-ai.webp" alt="AI feedback summary" width="100%"> | <img src="docs/images/screens/10-staff-analytics.webp" alt="Subject analytics" width="100%"> |
| **AI feedback summary:** anonymous ratings, summarised by Gemini | **Subject analytics:** pass rates, scores and attendance trends |
| <img src="docs/images/screens/08-staff-marks.webp" alt="Class marks" width="100%"> | <img src="docs/images/screens/11-staff-attendance.webp" alt="Class attendance" width="100%"> |
| **Class marks:** upload or download as Excel | **Class attendance:** searchable, exportable |
| <img src="docs/images/screens/13-staff-materials.webp" alt="Learning materials" width="100%"> | <img src="docs/images/screens/12-staff-doubts.webp" alt="Doubt room" width="100%"> |
| **Learning materials:** targeted by learner level | **Doubt room:** personal and class-wide threads |

### 🏛️ Admins

| | |
|---|---|
| <img src="docs/images/screens/14-admin-dashboard.webp" alt="Academic performance dashboard" width="100%"> | <img src="docs/images/screens/16-admin-class.webp" alt="Class dashboard" width="100%"> |
| **Institution dashboard:** ratings, engagement, departments | **Class dashboard:** subject averages, top students |
| <img src="docs/images/screens/15-admin-classes.webp" alt="Classes" width="100%"> | <img src="docs/images/screens/17-admin-resources.webp" alt="Resource management" width="100%"> |
| **Classes:** every section at a glance | **Resources:** equipment and rooms, usage and servicing |

### 🌐 Accessibility: 16 languages and dark mode

| | |
|---|---|
| <img src="docs/images/screens/20-student-hindi.webp" alt="Timetable in Hindi" width="100%"> | <img src="docs/images/screens/07-translate-menu.webp" alt="Language menu" width="100%"> |
| **The whole app in Hindi**, plus Tamil, Telugu, Bengali and 12 more | **Language menu:** a custom dropdown that drives Google Translate |
| <img src="docs/images/screens/18-admin-dark.webp" alt="Admin dashboard in dark mode" width="100%"> | <img src="docs/images/screens/19-student-attendance-dark.webp" alt="Student attendance in dark mode" width="100%"> |
| **Dark mode:** admin | **Dark mode:** student |

<!--
  Hackathon photos and Claude Desktop screenshots can go here too. See docs/images/README.md.
-->

## 🧠 Engineering highlights

- **One identity, many entry points.** The web app, OAuth clients and local stdio all end up calling
  the same Django permission checks. Local mode sets the *same* request-context variable that OAuth
  mode uses, so all 46 tools work unchanged in both modes.
- **Defence in depth.** MCP-level role filtering hides tools, and Django still enforces ownership on
  every request.
- **Safe file handling for AI agents.** An extension allowlist and size cap mean a prompt-injected
  assistant can't upload `.env` or SSH keys. Downloads are pinned to the backend's own media files, so
  user tokens never go to third-party hosts.
- **Graceful degradation.** Optional AI features (summaries, videos) fail softly and never take down
  core data.
- **Tests that exercise the real protocol.** The OAuth flow, the stdio subprocess and multipart
  uploads all run for real. That's how we caught issues unit tests would have missed: a shadowed
  `timezone` import, PKCE error codes, and pipe deadlocks.
