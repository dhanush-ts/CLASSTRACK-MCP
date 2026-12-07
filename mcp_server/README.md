# ClassTrack MCP Server

An **AI-agnostic** [Model Context Protocol](https://modelcontextprotocol.io) server for the
ClassTrack Django backend. Any MCP client (Claude Code, Claude Desktop/web, ChatGPT
connectors, Cursor, VS Code, your own agent) can connect, sign the user in through a
browser popup (OAuth 2.1 + PKCE), and then use ClassTrack as that user.

```
 ┌────────────┐  MCP over HTTP   ┌──────────────────────────────┐  REST + Django JWT  ┌──────────────┐
 │ Claude /   │ ───────────────► │  classtrack-mcp  (FastMCP)   │ ──────────────────► │ Django API   │
 │ ChatGPT /  │ ◄─────────────── │  • OAuth 2.1 auth server     │ ◄────────────────── │ (unchanged)  │
 │ Cursor ... │  Bearer ctk_at_… │  • /login popup              │                     │ /api/...     │
 └────────────┘                  │  • 37 role-aware tools       │                     └──────────────┘
        │  browser popup         │  • SQLite token store        │
        └──────────────────────► │                              │
                                 └──────────────────────────────┘
```

## Quick start

```bash
# 1. the Django backend must be running (default http://localhost:8000)
cd mcp_server
cp .env.example .env          # adjust URLs if needed
uv sync
uv run classtrack-mcp         # serves http://localhost:9000/mcp
```

### Connect a client

| Client | How |
|---|---|
| **Claude Code** | `claude mcp add --transport http classtrack http://localhost:9000/mcp`, then run `/mcp`, pick *classtrack* → *Authenticate*. The browser opens the login page. |
| **Claude Desktop (local, recommended)** | Add to `%APPDATA%\Claude\claude_desktop_config.json` → `mcpServers`:<br>`"ClassTrack": {"command": "D:\done\mcp_server\.venv\Scripts\python.exe", "args": ["-m", "classtrack_mcp", "--stdio"], "env": {"CLASSTRACK_MCP_BACKEND_URL": "http://localhost:8000", "CLASSTRACK_MCP_DB_PATH": "D:\done\mcp_server\classtrack_desktop.sqlite3"}}`<br>Restart Claude Desktop, then say **"log me in to ClassTrack"**. See section 9. |
| **claude.ai / Claude Desktop connectors** | Settings → Connectors → *Add custom connector* → the URL. These connect from Anthropic's cloud, so they need a public **https** URL (see Deploy); `localhost` won't work. |
| **ChatGPT** | Settings → Connectors → *Create* → the URL, auth = OAuth. Needs public **https**. |
| **Cursor / VS Code** | Add `{"url": "http://localhost:9000/mcp"}` to the MCP config; both run the OAuth flow automatically. |
| **Python** | `async with fastmcp.Client("http://localhost:9000/mcp", auth="oauth") as c: ...` |

None of these needs custom code: they all speak the MCP authorization spec, and this server implements it.

## Project layout

```
src/classtrack_mcp/
  __main__.py        entry point: runs Streamable HTTP on /mcp
  config.py          settings from env / .env (CLASSTRACK_MCP_*)
  server.py          composition root: wires everything together
  backend.py         async httpx client for the Django API + error mapping
  session.py         "who is calling?" + per-user Api + role checks
  middleware.py      audit log + never-empty results
  prompts.py         reusable prompt templates (per role)
  auth/
    provider.py      OAuth 2.1 authorization server (FastMCP OAuthProvider)
    login_page.py    the browser popup (GET/POST /login)
    store.py         SQLite: clients, grants, hashed codes/tokens, encrypted JWTs
  tools/
    account.py       whoami, sign_out
    academics.py     subjects, timetable, attendance, marks
    coursework.py    materials, homework, doubts, study assistant
    campus.py        events, feedback, interaction, resource booking
    admin.py         dashboard analytics
tests/               end-to-end tests (real server + real backend + real OAuth)
```

---

# How it works (the tutorial)

## 1. What MCP is

MCP is a standard JSON-RPC protocol between an **AI client** and a **server that
exposes capabilities**:

* **tools**: functions the model can call (`get_marks(subject_id)`)
* **prompts**: canned instructions the user can pick (`weekly_study_plan`)
* **resources**: readable data (not used here)

Because it is a standard, you write the server once and every compliant AI can use it.
That is what makes this layer "AI-free": nothing in here knows about Claude or GPT.

**Transport.** We use *Streamable HTTP*: the client POSTs JSON-RPC to `/mcp`. It works
for remote clients (ChatGPT, claude.ai) and local ones alike. (The other transport,
stdio, only works when the client launches the server as a local subprocess, and it has
no browser login.)

## 2. Why a separate layer instead of code inside Django

The MCP server talks to Django **over HTTP, with the user's own Django JWT**, exactly
like the React frontend does. So:

* Django keeps enforcing its permissions. The MCP layer can't accidentally bypass them.
* No Django/ML/torch dependencies here. It's a small service you can deploy anywhere.
* If the API changes, only `tools/*.py` change.

## 3. Authentication: the popup + callback you asked about

The MCP spec says remote servers use **OAuth 2.1**. That is the same flow as "Sign in
with Google", and it is why Claude/ChatGPT can open a browser for you. Our server plays
**both** roles: the *authorization server* (issues tokens) and the *resource server*
(accepts them on `/mcp`).

```
Client (Claude)                      classtrack-mcp                        Django
     │ POST /mcp (no token)                │                                   │
     │ ◄── 401 WWW-Authenticate: resource_metadata=…/.well-known/oauth-protected-resource/mcp
     │ GET /.well-known/oauth-protected-resource/mcp  → "auth server is me"   │
     │ GET /.well-known/oauth-authorization-server   → endpoints              │
     │ POST /register  (Dynamic Client Registration) → client_id              │
     │ opens browser:  GET /authorize?client_id&redirect_uri&code_challenge&state
     │                     │ provider.authorize() parks request            │
     │                     │ 302 → /login?request=…                        │
     │                 [human types id / role / password]                  │
     │                     │ POST /login ───────────────────────────────►  │ POST /api/user/login/
     │                     │ ◄─────────────────────────── Django JWT ───── │
     │                     │ create grant (JWT encrypted), one-time code   │
     │ ◄── 302 http://localhost:PORT/callback?code=…&state=…               │
     │ POST /token (code + code_verifier)  → access + refresh token        │
     │ POST /mcp  Authorization: Bearer ctk_at_…                           │
     │                     │ load_access_token → user + grant              │
     │                     │ tool runs → GET /api/... Bearer <Django JWT> ►│
```

Key ideas:

* **PKCE.** The client invents a secret `code_verifier` and sends only its SHA-256
  (`code_challenge`) to `/authorize`. To redeem the code at `/token` it must show the
  original verifier, so a stolen code is useless. The MCP SDK checks this for us.
* **Dynamic Client Registration.** Every AI app registers itself on the fly, so you never
  hand out client IDs manually.
* **The password never reaches the AI.** The browser talks to our `/login` directly; the
  client only ever sees an opaque one-time code.
* **Two tokens.** Our `ctk_at_…` token is what the AI holds. The Django JWT stays
  server-side, encrypted, and is only used when we call Django.

### What FastMCP does vs. what we wrote

FastMCP plus the MCP SDK already implement the routes, discovery documents, PKCE checks,
DCR validation and Bearer-token middleware. We subclass `OAuthProvider` and fill in the
storage callbacks (`auth/provider.py`):

| Callback | Our implementation |
|---|---|
| `register_client` / `get_client` | save/load in SQLite |
| `authorize` | **don't** issue a code yet; park the request, redirect to `/login` |
| *(our own)* `complete_login` | after Django accepts the password: grant + code → redirect |
| `load_authorization_code` / `exchange_authorization_code` | one-time codes → access + refresh tokens |
| `load_refresh_token` / `exchange_refresh_token` | **rotation**: old tokens die |
| `load_access_token` | token hash → user claims (`role`, `user_id`, `grant_id`) |
| `revoke_token` | delete the whole grant |

### Storage design (`auth/store.py`)

* **grant** = one login of one user in one app. Codes and tokens hang off it, and
  `ON DELETE CASCADE` makes "sign out" a single delete.
* Codes and tokens are stored as **SHA-256 hashes**, so a leaked DB file leaks no usable tokens.
* The Django JWT must be recoverable, so it's **Fernet-encrypted** with `CLASSTRACK_MCP_SECRET_KEY`.
* SQLite means logins survive restarts (there's a test for it).

## 4. Tools and role-based access

Each tool is an `async def` with type hints. FastMCP turns the signature and docstring
into the JSON Schema the model sees:

```python
@mcp.tool(auth=STAFF, annotations=IDEMPOTENT_WRITE, tags={"marks"})
async def update_mark(
    mark_id: Annotated[int, Field(description="The mark record `id` from get_marks", ge=1)],
    secured: Annotated[int, Field(description="Marks scored", ge=0)],
    total: Annotated[int, Field(description="Maximum marks", ge=1)] = 100,
) -> Any:
    """Set the secured/total marks on one mark record. ..."""
    return await api.patch(f"student/mark/{mark_id}/", {"secured": secured, "total": total})
```

* **`auth=STAFF`** (`session.roles(...)`): FastMCP evaluates it against the token's
  claims. Failing tools are **hidden from `tools/list`** and refused if called anyway. A
  student's AI never sees `update_mark`; an admin's sees the dashboards.
* **`annotations`**: `readOnlyHint` / `destructiveHint` / `idempotentHint` tell clients
  when to ask the human for confirmation.
* **Good descriptions are prompt engineering.** They tell the model which tool to call
  first (`whoami`, `list_subjects`) and where ids come from.
* **Errors** are `ToolError("readable message")`, so the model can fix its call. Django
  401s become "reconnect to sign in again". `mask_error_details=True` hides stack traces.

| Role | Tools |
|---|---|
| everyone | `whoami`, `sign_out`, `ask_study_assistant` |
| student + staff | `list_subjects`, `get_timetable`, `get_marks`, `list_materials`, `list_homework`, `list_homework_submissions`, `list_doubts`, `list_answers`, `answer_doubt` |
| student | `get_my_attendance`, `ask_doubt`, `submit_feedback`, `list_upcoming_events` |
| staff | `get_subject_attendance`, `mark_on_duty`, `update_mark`, `create_homework`, `grade_submission`, `create_event`, `get_feedback`, `book_resource`, `return_resource` |
| staff + admin | `get_class_interaction`, `list_resources`, `list_resource_bookings` |
| admin | `dashboard_overview`, `list_classes`, `class_report`, `search_students`, `student_report`, `search_staff`, `staff_report`, `create_resource`, `mark_resource_serviced` |

### Adding a new tool

1. Find the Django endpoint (e.g. `GET /api/features/foo/<id>/`).
2. In the matching `tools/*.py`, inside `register()`:
   ```python
   @mcp.tool(auth=STAFF_OR_STUDENT, annotations=READ, tags={"foo"})
   async def get_foo(foo_id: Annotated[int, Field(ge=1)]) -> Any:
       """One clear sentence the model will read."""
       return await api.get(f"features/foo/{foo_id}/")
   ```
3. Add an assertion to `tests/test_e2e.py`.

## 5. Middleware

`middleware.py` runs around every tool call:

* `AuditLog` writes `tool=get_marks actor=student:2318010XXstatus=ok ms=14` (no arguments, so no personal data in logs).
* `NeverEmptyResult`: FastMCP sends **zero** content blocks for an empty list, so a model
  would see nothing. We always send `[]`. The e2e tests found this.

## 6. Testing

`tests/` is fully end-to-end. It starts the real MCP server as a subprocess against a
real ClassTrack backend and logs in through the real OAuth flow. FastMCP's own `OAuth`
client is used with only the "browser" step scripted (`HeadlessOAuth`).

It covers: discovery + 401 challenge, wrong password, *Cancel* → `access_denied`, PKCE
(wrong verifier + code replay rejected), refresh-token rotation, revocation, persistence
across restarts, and the full student / staff / admin flows including role-based tool
hiding and writes.

```bash
# backend must be running (default http://127.0.0.1:8765); test accounts come from
# backend/devtools/test_accounts.env (copy test_accounts.example.env) or E2E_* env vars
E2E_BACKEND_URL=http://127.0.0.1:8000 E2E_PASSWORD=... uv run pytest -v
```

## 7. Deploying for ChatGPT / claude.ai

Remote clients need a public **HTTPS** URL:

1. Run behind a reverse proxy with TLS (Caddy/nginx), or test with
   `cloudflared tunnel --url http://localhost:9000`.
2. Set `CLASSTRACK_MCP_PUBLIC_URL=https://your-domain` (it goes into the discovery documents).
3. Set a fixed `CLASSTRACK_MCP_SECRET_KEY`, and keep the SQLite file on persistent disk.
4. Point `CLASSTRACK_MCP_BACKEND_URL` at the Django API (can stay private/internal).

## 8. Working with the hardened backend

The backend was security-hardened afterwards (see `../backend/SECURITY.md`). What that
means for this MCP layer:

* **Two layers of permission.** This server hides tools by role (`auth=STAFF` …), and
  Django now also checks *ownership*: a staff member can only touch subjects they teach,
  a student only their class's subjects. If the AI asks for someone else's subject it
  gets `Not allowed: Only the staff member teaching this subject can do that.`
* **401 vs 403.** `backend.py` maps Django's 401 to "your session expired, reconnect" and
  403 to "Not allowed: <reason>". The model can explain a 403 to the user instead of
  telling them to log in again.
* **Rate limiting.** Django allows 10 login attempts per minute per account. If it's hit
  during the browser login, the login page says "Too many attempts for this account".
* **Secret rotation logs everyone out.** When `JWT_ACCESS_SECRET` changes, the Django
  tokens stored here stop working; tools answer "reconnect to sign in again", and one
  new login fixes it.
* **Testing both together:** start `backend/devtools/run_test_backend.py`, then run
  `uv run pytest` here (11 tests) and `python -m pytest security_tests` in the backend
  (35 tests).


## 9. Local mode: sign in from inside the chat (Claude Desktop)

The Connect button in Claude Desktop/claude.ai needs a **public https URL**, because Anthropic's cloud
connects to your server. On a network that blocks tunnels, that's impossible. So there is a second
way to run the same server: **local (stdio) mode**.

```
Claude Desktop ──starts──► python -m classtrack_mcp --stdio      (JSON-RPC over stdin/stdout)
      │                          │
  "log me in"  ──► login tool ───┤ starts a private web server on 127.0.0.1:<random port>
                                 │ opens your browser at /login?request=<one-time id>
  you type ID + password ────────► POST /login → Django /api/user/login/ → JWT
                                 │ grant saved (JWT encrypted) + local_session row
  login tool returns "Signed in as …" ◄┘   + tools/list_changed notification
```

| Piece | File | What it does |
|---|---|---|
| Entry point | `__main__.py` → `main_stdio()` | `create_server(local=True)`, `mcp.run(transport="stdio")`. Logs go to stderr because stdout is the protocol. |
| Sign-in page | `local/login_server.py` | Uvicorn on `127.0.0.1` + random port, started only when `login` is called. Reuses the same HTML form as OAuth mode. One-time request ids, 10-minute expiry, 5 attempts, Cancel button. |
| Who am I? | `local/identity.py` | Middleware that reads the `local_session` row and puts an `AccessToken` into the **same context variable** OAuth mode uses, so every existing tool and `current_user()` works unchanged. |
| Role filtering | `local/identity.py` | FastMCP skips `auth=` checks on stdio (it trusts the local machine), so the middleware re-applies them: `tools/list` is filtered by role, and calling another role's tool is refused. |
| Chat tools | `local/tools.py` | `login` (opens the browser and waits up to 50 s, else returns the link) and `login_status`. |
| Storage | `auth/store.py` | `local_session` table (one row), plus `get_grant`, `get_local_grant`, `set_local_grant`. A new login revokes the previous local one. |

**Security.** The password is typed only in your browser, never in the chat, and the AI never sees
it. The sign-in page listens on `127.0.0.1`, so only this computer can reach it. The stored Django
JWT is Fernet-encrypted with `classtrack_desktop.key` (next to the database). `sign_out` deletes the grant.

**Settings.** Set `CLASSTRACK_MCP_LOGIN_WAIT_SECONDS` (default 50) for how long `login` waits, and
`CLASSTRACK_MCP_OPEN_BROWSER` (default true) for whether it opens the browser itself.

**Tests.** `tests/test_local_mode.py` drives the real stdio process the way Claude Desktop does and
plays the browser with httpx. It covers chat login, role filtering, restart persistence, sign-out,
wrong password and cancel.

**Troubleshooting.** The log is `%APPDATA%\Claude\logs\mcp-server-ClassTrack.log`, and it prints the
sign-in URL. If the browser didn't open, ask Claude for the link (`login_status` returns it).


## 10. Files: uploads and downloads

The AI can submit homework, publish materials and move marks sheets (`tools/files.py`, helpers in `tools/_files.py`).

| Tool | Role | What it does |
|---|---|---|
| `submit_homework` | student | Uploads the answer file for a homework |
| `upload_material` / `delete_material` | staff | Publishes or permanently removes study material |
| `download_material` | student, staff | Saves a material file |
| `download_marks_template` → `upload_marks_sheet` | staff | Downloads the class .xlsx, fill it, uploads it to set an exam's marks |
| `set_profile_photo` | student | Profile picture |
| `list_resource_types` | admin | Valid types for `create_resource` |

**Where the file comes from.** Each upload takes exactly one of:
- `file_path`: a file on your computer, e.g. "submit `D:\hw\essay.pdf` for homework 12". This is
  **local mode only**: in HTTP mode the server might run elsewhere, so a path would read the server's disk.
- `text_content` + `filename`: text the AI wrote (code, an essay, notes).
- `content_base64` + `filename`: raw bytes, for clients that can attach binary data.

Chat attachments in Claude Desktop reach the model as text or images, not as the original file,
so for PDFs and Word files give the path.

**Guards.** Uploads have a 20 MB limit and an allowlist of document, image, code and zip
extensions, so a prompt-injected AI can't upload `.env`, SSH keys and the like. Downloads only
fetch `/media/` files from the configured backend, because the request carries your login. In
local mode, files are saved to `~/Downloads/ClassTrack` (set `CLASSTRACK_MCP_DOWNLOAD_DIR` to change it).
In HTTP mode they are returned inline.

**Not exposed on purpose.** Camera/video attendance, classroom photos and panic alerts belong to the
attendance device (`X-Device-Key`), not to people. Password change stays in the website, so the
password is never typed into an AI chat.

**Tests.** `tests/test_files.py` runs staff and student as two local-mode servers. Staff uploads
material and homework, the student downloads the material and submits a file from disk, staff
grades it, and staff round-trips the marks sheet. It also covers the role and `.env` guards and the
download host check.
