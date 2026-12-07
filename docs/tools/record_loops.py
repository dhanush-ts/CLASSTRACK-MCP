"""Record the README gallery as looping, browser-framed animated WebPs.

Each clip is stop-motion: the script performs one small step (scroll, mouse move, click), takes a
screenshot, and assigns that frame a duration. Clips end where they start, so they loop seamlessly.

Needs the anonymised demo stack running (see docs/tools/README.md):
    uv run --no-project --with playwright --with httpx --with pillow python docs/tools/record_loops.py docs/images/screens [names...]
"""
import io
import json
import sys
import time
from pathlib import Path

import httpx
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright

API = "http://127.0.0.1:8766/api/"
WEB = "http://localhost:4173"
OUT = Path(sys.argv[1])
ONLY = set(sys.argv[2:])
OUT.mkdir(parents=True, exist_ok=True)
ACC = json.loads((Path(__file__).resolve().parents[2] / "backend" / "devtools" / ".demo_accounts.json").read_text())

VIEW = (1440, 900)
WIDTH = 900                      # width of the screenshot inside the frame
MOVE, HOLD = 90, 900             # frame durations (ms)
FONT_B = ImageFont.truetype(r"C:\Windows\Fonts\seguisb.ttf", 14)


# ------------------------------------------------------------------ framing
class Framer:
    """Browser-window chrome and shadow, drawn once per clip and reused for every frame."""

    def __init__(self, title, pad=30, bar=36):
        self.pad, self.bar = pad, bar
        h = round(VIEW[1] * WIDTH / VIEW[0])
        self.win_size = (WIDTH, h + bar)
        chrome = Image.new("RGB", self.win_size, "#eef2f7")
        d = ImageDraw.Draw(chrome)
        for i, c in enumerate(("#ff5f57", "#febc2e", "#28c840")):
            d.ellipse((14 + i * 18, 13, 24 + i * 18, 23), fill=c)
        pw = min(420, WIDTH - 180)
        x0 = (WIDTH - pw) // 2
        d.rounded_rectangle((x0, 7, x0 + pw, 29), 11, fill="#ffffff")
        tw = d.textlength(title, font=FONT_B)
        d.text(((WIDTH - tw) / 2, 9), title, font=FONT_B, fill="#344054")
        self.chrome = chrome
        self.mask = Image.new("L", self.win_size, 0)
        ImageDraw.Draw(self.mask).rounded_rectangle((0, 0, WIDTH - 1, self.win_size[1] - 1), 12, fill=255)
        size = (WIDTH + pad * 2, self.win_size[1] + pad * 2)
        shadow = Image.new("RGBA", size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rounded_rectangle((pad, pad + 8, pad + WIDTH, pad + self.win_size[1] + 8),
                                                 14, fill=(15, 23, 42, 70))
        self.base = shadow.filter(ImageFilter.GaussianBlur(14))

    def __call__(self, png: bytes) -> Image.Image:
        shot = Image.open(io.BytesIO(png)).convert("RGB").resize(
            (WIDTH, self.win_size[1] - self.bar), Image.LANCZOS)
        win = self.chrome.copy()
        win.paste(shot, (0, self.bar))
        win.putalpha(self.mask)
        out = self.base.copy()
        out.alpha_composite(win, (self.pad, self.pad))
        return out


class Clip:
    def __init__(self, page, title):
        self.page, self.framer, self.frames, self.durations = page, Framer(title), [], []

    def snap(self, ms=MOVE, repeat=1):
        img = self.framer(self.page.screenshot())
        for _ in range(repeat):
            self.frames.append(img)
            self.durations.append(ms)

    def save(self, name):
        path = OUT / f"{name}.webp"
        self.frames[0].save(path, save_all=True, append_images=self.frames[1:], duration=self.durations,
                            loop=0, quality=72, method=4)
        print(f"{name:32s} {len(self.frames):3d} frames {path.stat().st_size // 1024:5d} KB", flush=True)


# ------------------------------------------------------------------ app helpers
def token(kind):
    r = httpx.post(API + "user/login/", json={"id": str(ACC[kind]), "user_type": kind, "password": ACC["password"]})
    r.raise_for_status()
    return r.json()["token"]


def settle(page, extra=1.5):
    try:
        page.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    time.sleep(extra)


def login(page, kind, dark=False):
    tok = token(kind)
    page.goto(WEB + "/")
    page.evaluate("""([t, k, d]) => { localStorage.clear();
        localStorage.setItem('jwt', JSON.stringify(t));
        localStorage.setItem('teacher', JSON.stringify(k === 'staff'));
        localStorage.setItem('admin', JSON.stringify(k === 'admin'));
        localStorage.setItem('dark', JSON.stringify(d)); }""", [tok, kind, dark])
    return tok


def first_subject(tok):
    return httpx.get(API + "user/subject/", headers={"Authorization": f"Bearer {tok}"}).json()[0]["id"]


def menu(page, label):
    page.get_by_text(label, exact=True).first.click()
    settle(page)


FIND_SCROLLER = """() => {
  let best = document.scrollingElement, extra = best.scrollHeight - best.clientHeight;
  for (const e of document.querySelectorAll('*')) {
    const s = getComputedStyle(e);
    if (!/(auto|scroll)/.test(s.overflowY) || e.clientHeight < 300) continue;
    const x = e.scrollHeight - e.clientHeight;
    if (x > extra) { extra = x; best = e; }
  }
  best.style.scrollBehavior = 'auto';
  window.__sc = best;
  return extra;
}"""


def ease(t):
    return 3 * t * t - 2 * t * t * t


# ------------------------------------------------------------------ motions
def sweep(clip, rows=(0.42, 0.72), x0=0.28, x1=0.95, steps=12):
    """Glide the mouse across the content so charts show tooltips and rows highlight."""
    page = clip.page
    for y in rows:
        for i in range(steps + 1):
            page.mouse.move(VIEW[0] * (x0 + (x1 - x0) * i / steps), VIEW[1] * y, steps=3)
            time.sleep(0.12)
            clip.snap()
    page.mouse.move(VIEW[0] * 0.5, 5)
    time.sleep(0.3)


def scroll(clip, cap=950, steps=14):
    page = clip.page
    extra = min(page.evaluate(FIND_SCROLLER), cap)
    if extra < 60:
        return
    page.mouse.move(VIEW[0] * 0.5, 5)
    for path in (range(1, steps + 1), range(steps - 1, -1, -1)):
        for i in path:
            page.evaluate("y => { window.__sc.scrollTop = y }", int(extra * ease(i / steps)))
            time.sleep(0.08)
            clip.snap()
        if path.start == 1:
            clip.snap(HOLD)


def tour(clip, do_sweep=True, do_scroll=True):
    clip.snap(HOLD, 1)
    if do_sweep:
        sweep(clip)
        clip.snap(HOLD // 2)
    if do_scroll:
        scroll(clip)
    clip.snap(HOLD)


# ------------------------------------------------------------------ the gallery
def student(page, path=None, item=None, home_subject=False):
    tok = login(page, "student")
    page.goto(WEB + (f"/nwhm/home/{first_subject(tok)}" if home_subject else "/nwhm"))
    settle(page, 2.5)
    if item:
        menu(page, item)


def staff(page, item=None):
    tok = login(page, "staff")
    page.goto(WEB + f"/nwhm/home/{first_subject(tok)}")
    settle(page, 2.5)
    if item:
        menu(page, item)


def admin(page, path="/admin", item=None, dark=False):
    login(page, "admin", dark)
    page.goto(WEB + path)
    settle(page, 3)
    if item:
        menu(page, item)


def translate_menu(clip):
    page = clip.page
    student(page)
    clip.snap(HOLD)
    page.get_by_role("button", name="English").first.click()
    time.sleep(0.6)
    clip.snap(HOLD // 2)
    items = page.get_by_role("menuitemradio")
    for i in range(min(items.count(), 9)):
        items.nth(i).hover()
        time.sleep(0.15)
        clip.snap(220)
    clip.snap(HOLD // 2)
    page.keyboard.press("Escape")
    time.sleep(0.5)
    clip.snap(HOLD)


def hindi(clip):
    page = clip.page
    student(page, item="Table")
    clip.snap(HOLD)
    page.get_by_role("button", name="English").first.click()
    time.sleep(0.6)
    opt = page.get_by_role("menuitemradio").filter(has_text="Hindi").first
    opt.hover()
    time.sleep(0.3)
    clip.snap(HOLD // 2)
    opt.click()
    for _ in range(14):              # Google Translate rewrites the page over a few seconds
        time.sleep(0.45)
        clip.snap(160)
    time.sleep(2)
    clip.snap(HOLD)
    scroll(clip, steps=10)
    clip.snap(HOLD * 2)


SCREENS = {
    # name: (window title, setup, kwargs for tour  |  custom recorder)
    "02-student-subjects": ("Student · My subjects", lambda p: student(p), {}),
    "03-student-attendance": ("Student · Attendance", lambda p: student(p, item="Attendance"), {}),
    "04-student-timetable": ("Student · Timetable", lambda p: student(p, item="Table"), {}),
    "05-student-marks": ("Student · Marks", lambda p: student(p, home_subject=True), {}),
    "08-staff-marks": ("Staff · Class marks", lambda p: staff(p), {}),
    "09-staff-feedback-ai": ("Staff · AI feedback summary", lambda p: staff(p, "Feedback"), {}),
    "10-staff-analytics": ("Staff · Subject analytics", lambda p: staff(p, "Dashboard"), {}),
    "11-staff-attendance": ("Staff · Class attendance", lambda p: staff(p, "Overall Attendance"), {}),
    "12-staff-doubts": ("Staff · Doubt room", lambda p: staff(p, "Doubt room"), {}),
    "13-staff-materials": ("Staff · Learning materials", lambda p: staff(p, "Learning Path"), {}),
    "14-admin-dashboard": ("Admin · Academic performance", lambda p: admin(p), {}),
    "15-admin-classes": ("Admin · Classes", lambda p: admin(p, item="Classes"), {}),
    "16-admin-class": ("Admin · Class dashboard", lambda p: admin(p, "/admin/1"), {}),
    "17-admin-resources": ("Admin · Resources", lambda p: admin(p, item="Resource"), {}),
    "18-admin-dark": ("Admin · Dark mode", lambda p: admin(p, dark=True), {}),
    "19-student-attendance-dark": ("Student · Dark mode",
                                   lambda p: (login(p, "student", True), p.goto(WEB + "/nwhm"),
                                              settle(p, 2.5), menu(p, "Attendance")), {}),
    "07-translate-menu": ("16-language translation", translate_menu, None),
    "20-student-hindi": ("Student · Hindi (Google Translate)", hindi, None),
}

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge", headless=True)
    for name, (title, setup, opts) in SCREENS.items():
        if ONLY and name not in ONLY:
            continue
        ctx = browser.new_context(viewport={"width": VIEW[0], "height": VIEW[1]})
        page = ctx.new_page()
        clip = Clip(page, title)
        try:
            if opts is None:
                setup(clip)
            else:
                setup(page)
                tour(clip, **opts)
            clip.save(name)
        except Exception as e:
            print(f"{name:32s} FAILED: {str(e)[:160]}", flush=True)
        finally:
            ctx.close()
    browser.close()
