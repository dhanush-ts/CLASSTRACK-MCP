"""Browser-frame the screenshots and build a hero collage."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, DST = Path(sys.argv[1]), Path(sys.argv[2])
DST.mkdir(parents=True, exist_ok=True)
FONT = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 15)
FONT_B = ImageFont.truetype(r"C:\Windows\Fonts\seguisb.ttf", 15)

TITLES = {
    "01-signin": "Sign in", "02-student-subjects": "Student · My subjects",
    "03-student-attendance": "Student · Attendance", "04-student-timetable": "Student · Timetable",
    "05-student-marks": "Student · Marks", "07-translate-menu": "16-language translation",
    "08-staff-marks": "Staff · Class marks", "09-staff-feedback-ai": "Staff · AI feedback summary",
    "10-staff-analytics": "Staff · Subject analytics", "11-staff-attendance": "Staff · Class attendance",
    "12-staff-doubts": "Staff · Doubt room", "13-staff-materials": "Staff · Learning materials",
    "14-admin-dashboard": "Admin · Academic performance", "15-admin-classes": "Admin · Classes",
    "16-admin-class": "Admin · Class dashboard", "17-admin-resources": "Admin · Resources",
    "18-admin-dark": "Admin · Dark mode", "19-student-attendance-dark": "Student · Dark mode",
    "20-student-hindi": "Student · Hindi (Google Translate)", "21-mcp-signin": "ClassTrack MCP · Sign in for Claude",
}


def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255)
    return m


def window(shot: Image.Image, title: str, width: int) -> Image.Image:
    """Screenshot inside a browser window with title bar."""
    shot = shot.convert("RGB")
    h = round(shot.height * width / shot.width)
    shot = shot.resize((width, h), Image.LANCZOS)
    bar = 44
    win = Image.new("RGB", (width, h + bar), "#eef2f7")
    d = ImageDraw.Draw(win)
    for i, c in enumerate(("#ff5f57", "#febc2e", "#28c840")):
        d.ellipse((18 + i * 22, 16, 30 + i * 22, 28), fill=c)
    pill_w = min(520, width - 220)
    x0 = (width - pill_w) // 2
    d.rounded_rectangle((x0, 9, x0 + pill_w, 35), 13, fill="#ffffff")
    tw = d.textlength(title, font=FONT_B)
    d.text(((width - tw) / 2, 13), title, font=FONT_B, fill="#344054")
    win.paste(shot, (0, bar))
    win.putalpha(rounded_mask(win.size, 14))
    return win


def with_shadow(win: Image.Image, pad=36) -> Image.Image:
    canvas = Image.new("RGBA", (win.width + pad * 2, win.height + pad * 2), (0, 0, 0, 0))
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((pad, pad + 10, pad + win.width, pad + win.height + 10),
                                             16, fill=(15, 23, 42, 70))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(win, (pad, pad))
    return canvas


framed = {}
for f in sorted(SRC.glob("*.png")):
    if f.stem not in TITLES:
        continue
    img = with_shadow(window(Image.open(f), TITLES[f.stem], 1280 if f.stem != "21-mcp-signin" else 900))
    framed[f.stem] = img
    out = DST / f"{f.stem}.webp"
    img.save(out, "WEBP", quality=86, method=6)
    print(f"{out.name:34s} {out.stat().st_size // 1024:4d} KB")

# ---------------------------------------------------------------- hero collage
W, H = 1600, 760
hero = Image.new("RGBA", (W, H))
top, bottom = (0, 42, 99), (0, 74, 173)
grad = ImageDraw.Draw(hero)
for y in range(H):
    t = y / H
    grad.line([(0, y), (W, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))


def place(name, width, xy):
    src = Image.open(SRC / f"{name}.png")
    hero.alpha_composite(with_shadow(window(src, TITLES[name], width), pad=30), xy)


place("18-admin-dark", 760, (20, 30))
place("20-student-hindi", 760, (820, 30))
place("09-staff-feedback-ai", 980, (280, 130))
hero.convert("RGB").save(DST / "hero.webp", "WEBP", quality=88, method=6)
print("hero.webp", (DST / "hero.webp").stat().st_size // 1024, "KB")
