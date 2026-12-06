"""Morph-style presentation (like the reference): fixed night sky, arched photos flying in/out, title -> header morph, sliding bar."""
import base64, json, re, sys, html, os, io, math
from PIL import Image
S = "/tmp/claude-0/-home-user-Akli/f9c96550-ab82-582b-b5de-f01374c2875c/scratchpad/"
OUT = sys.argv[1] if len(sys.argv) > 1 else S + "web3/dist/index.html"
src = open(S + "upload_tools/edit8.py").read(); ns = {}; sys.argv = ["x", "a", "b", "c"]
exec(src[:src.index("prs = Presentation(SRC)")].split("import copy as _copy")[0], ns)
D, SCRIPTS = ns["D"], ns["SCRIPTS"]
e = lambda s: html.escape(s, quote=False)
md = lambda s: re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(s))
def b64file(p, mime): return f"data:{mime};base64," + base64.b64encode(open(p, "rb").read()).decode()
def b64img(p, maxw):
    im = Image.open(p).convert("RGB")
    if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=84, optimize=True, progressive=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
A2 = S + "web2/assets/"; A3 = S + "web3/assets/"; F = S + "web2/fonts/node_modules/@fontsource/"
IMGS = {k: b64img(A2 + k + ".jpg", 2400 if k == "s4" else 2200 if k == "title" else 1400) for k in ["title", "s3", "s4", "s5", "s6", "s7", "s8"]}

# ornament: a small field of eight-point stars (as in Baghdad and Damascus courtyard houses)
def star(cx, cy, r):
    pts = []
    for k in range(16):
        a = math.pi / 8 * k - math.pi / 2; rr = r if k % 2 == 0 else r * 0.62
        pts.append(f"{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}")
    return f'<polygon points="{" ".join(pts)}"/><circle cx="{cx}" cy="{cy}" r="{r * 0.3:.1f}"/>'
ORN = ('<svg viewBox="0 0 200 200" width="100%" height="100%" fill="none" stroke="#E59B72" stroke-width="1.4" stroke-linejoin="round">'
       + "".join(star(50 + 100 * i, 50 + 100 * j, 44) for i in range(2) for j in range(2))
       + '<path d="M50 6V194M150 6V194M6 50H194M6 150H194" stroke-opacity=".35"/></svg>')

HEAD_S = {"type": "head", "text": "Empty Space", "x": 0, "y": 34, "w": 1920, "fs": 44, "ls": 0.18, "op": 0.9, "z": 6}
BAR = lambda: {"type": "bar", "z": 7, "enter": {"fade": True}}
def content(di, kick, t0=0.0, part="all"):
    d = D[di]
    head = (f'<div class="kick" data-a="fadeup" data-t="{t0:.2f}">{e(kick)}</div>'
            f'<h2 class="ttl" data-a="words" data-t="{t0 + 0.08:.2f}">{e(d["title"])}</h2><div class="slot"></div>'
            f'<p class="p" data-a="lines" data-t="{t0 + 0.45:.2f}">{e(d["para"])}</p>')
    tp = 0.85 if part == "all" else 0.6
    pts = '<ul class="pts">' + "".join(f'<li data-a="point" data-t="{t0 + tp + k * 0.12:.2f}"><i class="dm"></i><span>{md(p)}</span></li>' for k, p in enumerate(d["pts"])) + '</ul>'
    q = f'<p class="q" data-a="fadeup" data-t="{t0 + tp + 0.45:.2f}">{e(d["quote"])}</p>'
    if part == "head": return f'<div class="col">{head}</div>'
    if part == "rest": return f'<div class="col">{pts}{q}</div>'
    return f'<div class="col">{head}{pts}{q}</div>'
def photo(img, focus, x, y, w, h, shape="arch", enter=None, exit=None):
    return {"type": "photo", "img": img, "focus": focus, "shape": shape, "x": x, "y": y, "w": w, "h": h, "z": 3, "enter": enter or {}, "exit": exit or {}}
def text(x, y, w, htm): return {"type": "text", "x": x, "y": y, "w": w, "z": 4, "html": htm}

names = ["علي احمد عبد الكاظم", "مرتضى ضياء هاتف", "علي السجاد محمد جواد", "يوسف شريف رضا", "مصطفى محمد فلاح"]
FOC = {"title": [0.758, 0.6], "s3": [0.505, 0.62], "s4": [0.51, 0.82], "s5": [0.5, 0.79], "s6": [0.5, 0.46], "s7": [0.47, 0.55], "s8": [0.5, 0.47]}
SL = []
SL.append({"pan": 0, "els": {"bar": BAR(), "nm": text(460, 280, 1000,
    '<div class="col center"><div class="kick" data-a="fadeup" data-t="0.1">University English · Group Presentation</div>'
    '<h2 class="ar-h" data-a="fadeup" data-t="0.35">أعضاء المجموعة</h2><div class="slot c"></div><ol class="ar-names">'
    + "".join(f'<li data-a="fadeup" data-t="{0.75 + k * 0.12:.2f}">{n}</li>' for k, n in enumerate(names)) + '</ol></div>')}})
SL.append({"pan": 220, "counted": True, "els": {
    "head": {"type": "head", "text": "Empty Space", "x": 0, "y": 262, "w": 1920, "fs": 300, "ls": 0.03, "op": 1, "z": 2, "enter": {"dy": 170, "fade": True, "dur": 1.35, "delay": 0.15}},
    "ph_title": photo("title", FOC["title"], 690, 395, 540, 760, enter={"dy": 760, "gray": True, "dur": 1.3}, exit={"dx": 1150, "dy": 220}),
    "bar": BAR(),
    "t1": text(0, 186, 1920, '<div class="col center"><div class="kick" data-a="fadeup" data-t="0.2">The architecture of</div><div class="slot c"></div></div>'),
    "t1b": text(120, 880, 560, '<p class="tag" data-a="fadeup" data-t="0.6">Form. Movement.<br>Possibility.</p>'),
    "t1c": text(1400, 878, 400, '<p class="small" data-a="lines" data-t="0.8">Every building begins with emptiness. The walls simply give it a shape.</p>')}})
SL.append({"pan": 440, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s3": photo("s3", FOC["s3"], 150, 190, 600, 920, enter={"dx": -900, "dy": 120}, exit={"dx": -1000, "dy": 150}),
    "x2": text(880, 215, 880, content(1, "01 · Purpose"))}})
SL.append({"pan": 660, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s4": photo("s4", FOC["s4"], 0, 612, 1920, 468, shape="band", enter={"dy": 560}, exit={"dy": 600}),
    "orn": {"type": "orn", "x": 1650, "y": 150, "w": 210, "h": 210, "op": 0.55, "z": 1, "enter": {"fade": True, "rot": -30, "dur": 1.6, "delay": 0.45}, "exit": {"fade": True}},
    "x3a": text(140, 150, 820, content(3, "02 · Memory", part="head")),
    "x3b": text(1040, 182, 560, content(3, "02 · Memory", part="rest"))}})
SL.append({"pan": 880, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s5": photo("s5", FOC["s5"], 1170, 180, 600, 920, enter={"dx": 900, "dy": 80}, exit={"dx": 1000, "dy": 120}),
    "x4": text(140, 215, 900, content(4, "03 · Light"))}})
SL.append({"pan": 1100, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s6": photo("s6", FOC["s6"], 150, 225, 640, 640, shape="circle", enter={"dx": -900, "dy": 200, "rot": -90}, exit={"dx": -1000, "dy": -80, "rot": -60}),
    "x5": text(880, 215, 880, content(5, "04 · Community"))}})
SL.append({"pan": 1320, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s7": photo("s7", FOC["s7"], 1170, 180, 600, 920, enter={"dx": 300, "dy": 820}, exit={"dx": 1000, "dy": 200}),
    "x6": text(140, 215, 900, content(7, "05 · The Opening"))}})
SL.append({"pan": 1540, "counted": True, "els": {"head": HEAD_S, "bar": BAR(),
    "ph_s8": photo("s8", FOC["s8"], 150, 150, 600, 950, enter={"dy": 900}, exit={"dy": 900}),
    "x7": text(880, 215, 880, content(9, "06 · The Future"))}})
end = {"head": HEAD_S, "bar": BAR(), "xe": text(0, 205, 1920,
    '<div class="col center"><div class="thanks" data-a="words" data-t="0">Thank you</div><div class="slot c"></div>'
    '<p class="tag" data-a="fadeup" data-t="0.5">Questions &amp; discussion</p></div>')}
for k, key in enumerate(["title", "s3", "s4", "s5", "s6", "s7", "s8"]):
    end["ph_" + key] = photo(key, FOC[key], 187 + k * 226, 720, 190, 280, enter={"dy": 520, "delay": 0.06 * k}, exit={"dy": 520})
SL.append({"pan": 1680, "els": end})

NOTES = ["Group members slide. Pause for a moment, then click to open the title.",
         SCRIPTS[0][0], SCRIPTS[1][0], SCRIPTS[3][0], SCRIPTS[4][0], SCRIPTS[5][0], SCRIPTS[7][0], SCRIPTS[9][0],
         "Thank the audience and invite questions."]
fonts = {"AN400": "anton/files/anton-latin-400-normal.woff2", "CG600": "cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2",
         "CG500I": "cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2", "MR300": "manrope/files/manrope-latin-300-normal.woff2",
         "MR400": "manrope/files/manrope-latin-400-normal.woff2", "MR600": "manrope/files/manrope-latin-600-normal.woff2",
         "AM400": "amiri/files/amiri-arabic-400-normal.woff2", "AM700": "amiri/files/amiri-arabic-700-normal.woff2"}
t = open(S + "web3/morph_src.html").read()
for k, p in fonts.items(): t = t.replace(f"__F_{k}__", b64file(F + p, "font/woff2"))
t = t.replace("__SKY__", b64file(A3 + "sky.jpg", "image/jpeg")).replace("__CLOUDS__", b64file(A3 + "clouds.webp", "image/webp"))
t = t.replace("__IMAGES__", json.dumps(IMGS)).replace("__AUDIO__", json.dumps({k: b64file(A2 + k + ".mp3", "audio/mpeg") for k in ["pad", "soft"]}))
t = t.replace("__SLIDES__", json.dumps(SL, ensure_ascii=False)).replace("__NOTES__", json.dumps(NOTES, ensure_ascii=False)).replace("__ORNAMENT__", json.dumps(ORN))
assert not re.findall(r"__[A-Z][A-Z0-9_]*__", t), re.findall(r"__[A-Z][A-Z0-9_]*__", t)[:5]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(t)
open(OUT.replace(".html", "_offline.html"), "w", encoding="utf-8").write(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '</head>\n<body>\n' + t + '\n</body>\n</html>\n')
print("built", OUT, round(len(t) / 1e6, 2), "MB")
