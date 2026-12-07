"""Capture the MCP OAuth sign-in page by starting a real authorization flow."""
import base64
import hashlib
import secrets
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

MCP = "http://localhost:9100"
OUT = Path(sys.argv[1])

for _ in range(60):
    try:
        httpx.get(MCP + "/health", timeout=2)
        break
    except Exception:
        time.sleep(1)

client = httpx.post(MCP + "/register", json={
    "client_name": "Claude", "redirect_uris": ["http://localhost:33418/oauth/callback"],
    "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"],
    "token_endpoint_auth_method": "none"}).json()
verifier = secrets.token_urlsafe(48)
challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
r = httpx.get(MCP + "/authorize", params={
    "response_type": "code", "client_id": client["client_id"],
    "redirect_uri": "http://localhost:33418/oauth/callback", "code_challenge": challenge,
    "code_challenge_method": "S256", "state": "demo", "scope": "classtrack",
    "resource": MCP + "/mcp"}, follow_redirects=False)
login_url = r.headers["location"]
print("login page:", login_url.split("?")[0])

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_context(viewport={"width": 1100, "height": 760}).new_page()
    page.goto(login_url)
    time.sleep(1)
    page.screenshot(path=str(OUT / "21-mcp-signin.png"))
    print("saved 21-mcp-signin")
    browser.close()
