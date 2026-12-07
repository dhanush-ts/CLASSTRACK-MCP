# Screenshot tooling

The screenshots in `docs/images/screens/` were captured from the real app, running on an
**anonymised demo copy** of the database. No real student data is ever used.

```bash
# 1. demo backend: copies db.sqlite3, then fakes names, roll numbers, staff IDs and comments
cd backend && DEMO_DATA=1 .venv/Scripts/python devtools/run_test_backend.py 8766
# 2. demo frontend pointed at it (port 4173 is in the backend's CORS list)
cd frontend && VITE_API_URL=http://127.0.0.1:8766/api/ npx vite --port 4173
# 3. capture (Playwright drives your installed Edge; no browser download)
uv run --no-project --with playwright --with httpx python docs/tools/capture_app.py raw
# optional: the MCP sign-in page (start an MCP server on :9100 pointed at :8766 first)
uv run --no-project --with playwright --with httpx python docs/tools/capture_mcp_signin.py raw
# 4. browser frames + hero collage → WebP
uv run --no-project --with pillow python docs/tools/frame.py raw docs/images/screens
```
