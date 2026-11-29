"""Calm version: one photo frame glides between layouts; quiet text motion; single soft sound. Builds artifact + offline file."""
import base64, json, re, sys, html, os
S = "/tmp/claude-0/-home-user-Akli/f9c96550-ab82-582b-b5de-f01374c2875c/scratchpad/"
OUT = sys.argv[1] if len(sys.argv) > 1 else S + "web2/dist3/index.html"
src = open(S + "upload_tools/edit8.py").read(); ns = {}; sys.argv = ["x", "a", "b", "c"]
exec(src[:src.index("prs = Presentation(SRC)")].split("import copy as _copy")[0], ns)
D, SCRIPTS = ns["D"], ns["SCRIPTS"]
b64 = lambda p, mime: f"data:{mime};base64," + base64.b64encode(open(p, "rb").read()).decode()
A = S + "web2/assets/"; F = S + "web2/fonts/node_modules/@fontsource/"
fonts = {"CG500": "cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2",
         "CG600": "cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2",
         "CG500I": "cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2",
         "MR300": "manrope/files/manrope-latin-300-normal.woff2", "MR400": "manrope/files/manrope-latin-400-normal.woff2",
         "MR600": "manrope/files/manrope-latin-600-normal.woff2",
         "AM400": "amiri/files/amiri-arabic-400-normal.woff2", "AM700": "amiri/files/amiri-arabic-700-normal.woff2"}
e = lambda s: html.escape(s, quote=False)
md = lambda s: re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(s))
CFG = [{"img": None},
       {"img": "title", "panel": [0, 0, 1, 1], "door": [0.758, 0.62], "shade": 0.72, "enter": {"k": "reveal"}},
       {"img": "s3", "panel": [0.433, 0, 1, 1], "door": [0.505, 0.62], "enter": {"k": "morph", "style": 0}},
       {"img": "s4", "panel": [0, 0, 1, 0.432], "door": [0.51, 0.82], "enter": {"k": "morph", "style": 1, "dir": [0, 1]}},
       {"img": "s5", "panel": [0, 0, 0.567, 1], "door": [0.50, 0.79], "enter": {"k": "morph", "style": 2}},
       {"img": "s6", "panel": [0.433, 0, 1, 1], "door": [0.50, 0.46], "enter": {"k": "morph", "style": 1, "dir": [1, 0]}},
       {"img": "s7", "panel": [0, 0, 0.5, 1], "door": [0.47, 0.55], "enter": {"k": "morph", "style": 0}},
       {"img": "s8", "panel": [0.433, 0, 1, 1], "door": [0.50, 0.47], "enter": {"k": "morph", "style": 1, "dir": [0, -1]}},
       {"img": None, "enter": {"k": "close"}}]
names = ["علي احمد عبد الكاظم", "مرتضى ضياء هاتف", "علي السجاد محمد جواد", "يوسف شريف رضا", "مصطفى محمد فلاح"]
sl = ['<section class="slide"><div class="frame" data-a="fade" data-t="0.1"></div><div class="center">'
      '<div class="kicker" data-a="fadeup" data-t="0.3">University English · Group Presentation</div>'
      '<h2 class="ar-h" data-a="fadeup" data-t="0.55">أعضاء المجموعة</h2><div class="rule c" data-a="rulec" data-t="0.9"></div><ol class="ar-names">'
      + "".join(f'<li data-a="fadeup" data-t="{1.05 + k * 0.12:.2f}">{n}</li>' for k, n in enumerate(names)) + '</ol></div></section>',
      '<section class="slide"><div class="col" style="left:140px;width:980px">'
      '<div class="kicker" data-a="fadeup" data-t="0">University English · Architecture</div>'
      '<h1 class="h xl" data-a="words" data-t="0.1">The Architecture of Empty Space</h1><div class="rule" data-a="rule" data-t="0.7"></div>'
      '<p class="tag" data-a="fadeup" data-t="0.9">Form. Movement. Possibility.</p>'
      '<p class="p" style="max-width:600px" data-a="lines" data-t="1.1">Every building begins with emptiness. The walls simply give it a shape.</p></div></section>']
for di, kick, lay in [(1, "01 · Purpose", "L"), (3, "02 · Memory", "T"), (4, "03 · Light", "R5"), (5, "04 · Community", "L"),
                      (7, "05 · The Opening", "R7"), (9, "06 · The Future", "L")]:
    d = D[di]
    head = (f'<div class="kicker" data-a="fadeup" data-t="0">{e(kick)}</div><h2 class="h" data-a="words" data-t="0.1">{e(d["title"])}</h2>'
            f'<div class="rule" data-a="rule" data-t="0.55"></div><p class="p" data-a="lines" data-t="0.7">{e(d["para"])}</p>')
    pts = '<ul class="pts">' + "".join(f'<li data-a="point" data-t="{1.15 + k * 0.1:.2f}"><i class="dm"></i><span>{md(p)}</span></li>'
                                      for k, p in enumerate(d["pts"])) + '</ul>'
    q = f'<p class="q" data-a="fadeup" data-t="1.55">{e(d["quote"])}</p>'
    if lay == "T":
        sl.append(f'<section class="slide"><div class="col" style="left:120px;width:780px;top:470px;bottom:40px">{head}</div>'
                  f'<div class="col" style="left:1010px;width:790px;top:470px;bottom:40px">{pts}{q}</div></section>')
    else:
        left, w = {"L": (120, 650), "R5": (1180, 640), "R7": (1065, 700)}[lay]
        sl.append(f'<section class="slide"><div class="col" style="left:{left}px;width:{w}px">{head}{pts}{q}</div></section>')
sl.append('<section class="slide"><div class="center"><div class="kicker" data-a="fadeup" data-t="0">The Architecture of Empty Space</div>'
          '<h2 class="h xxl" data-a="words" data-t="0.1">Thank you.</h2><div class="rule c" data-a="rulec" data-t="0.6"></div>'
          '<p class="tag" data-a="fadeup" data-t="0.8">Questions &amp; discussion</p></div></section>')
NOTES = ["Group members slide. Pause for a moment, then click to open the title.",
         SCRIPTS[0][0], SCRIPTS[1][0], SCRIPTS[3][0], SCRIPTS[4][0], SCRIPTS[5][0], SCRIPTS[7][0], SCRIPTS[9][0],
         "Thank the audience and invite questions."]
t = open(S + "web2/parts_head.html").read() + open(S + "web2/parts_body.html").read() + "<script>\n" + open(S + "web2/script3.js").read() + "</script>\n"
for k, p in fonts.items():
    t = t.replace(f"__F_{k}__", b64(F + p, "font/woff2"))
t = t.replace("__SLIDES__", "\n".join("  " + s for s in sl))
t = t.replace("__IMAGES__", json.dumps({k: b64(A + k + ".jpg", "image/jpeg") for k in ["title", "s3", "s4", "s5", "s6", "s7", "s8"]}))
t = t.replace("__AUDIO__", json.dumps({k: b64(A + k + ".mp3", "audio/mpeg") for k in ["pad", "soft"]}))
t = t.replace("__CONFIG__", json.dumps(CFG)).replace("__NOTES__", json.dumps(NOTES, ensure_ascii=False))
assert not re.findall(r"__[A-Z][A-Z0-9_]*__", t), re.findall(r"__[A-Z][A-Z0-9_]*__", t)[:5]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(t)
open(OUT.replace(".html", "_offline.html"), "w", encoding="utf-8").write(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '</head>\n<body>\n' + t + '\n</body>\n</html>\n')
print("built", OUT, round(len(t) / 1e6, 2), "MB")
