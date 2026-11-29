"use strict";
const VIDEO = /video=1/.test(location.search);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches && !VIDEO;
const IMG = __IMAGES__;
const AUD = __AUDIO__;
const CFG = __CONFIG__;
const NOTES = __NOTES__;
const W = 1920, H = 1080, N = CFG.length;
const $ = id => document.getElementById(id);
const stage = $("stage"), canvas = $("gl");
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const E = { out: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), cub: t => 1 - Math.pow(1 - t, 3),
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, inC: t => t * t * t, back: t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
let vnow = 0;
const now = () => VIDEO ? vnow : performance.now();

/* ---------- text: split into animatable units ---------- */
function splitText(el, mode) {
  const units = [];
  const walk = node => [...node.childNodes].forEach(c => {
    if (c.nodeType === 3) {
      const frag = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(tok => {
        if (!tok) return;
        if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(" ")); return; }
        if (mode === "chars") {
          const w = document.createElement("span"); w.className = "w";
          [...tok].forEach(ch => { const u = document.createElement("span"); u.className = "u"; u.textContent = ch; u.dataset.c = ch; w.appendChild(u); units.push(u); });
          frag.appendChild(w);
        } else if (mode === "words") {
          const m = document.createElement("span"); m.className = "wm";
          const i = document.createElement("span"); i.className = "wi"; i.textContent = tok; m.appendChild(i); frag.appendChild(m); units.push(i);
        } else {
          const w = document.createElement("span"); w.className = "lw"; w.textContent = tok; frag.appendChild(w); units.push(w);
        }
      });
      c.replaceWith(frag);
    } else if (c.nodeType === 1) {
      if (mode === "lines" && c.tagName === "B") { c.classList.add("lw"); units.push(c); return; }
      walk(c);
    }
  });
  walk(el);
  return units;
}
const SPLIT = { chars: "chars", flip: "chars", decode: "chars", words: "words", converge: "lines", lines: "lines", linesL: "lines",
  linesUp: "lines", sweep: "lines", split: "lines" };
const slides = [...document.querySelectorAll(".slide")];
const tracks = slides.map(s => [...s.querySelectorAll("[data-a]")].map(el => {
  const kind = el.dataset.a, tr = { el, kind, t: parseFloat(el.dataset.t || "0") };
  if (SPLIT[kind]) tr.units = splitText(el, SPLIT[kind]);
  if (kind === "flip") el.classList.add("flipw");
  if (kind.startsWith("point")) { tr.dm = el.querySelector(".dm"); tr.tx = el.querySelector("span"); }
  return tr;
}));
function groupLines() {
  tracks.forEach(ts => ts.forEach(tr => {
    if (!tr.units || SPLIT[tr.kind] !== "lines") return;
    const groups = []; let top = null; const W0 = tr.el.offsetWidth || 1;
    tr.units.forEach(u => { const y = u.offsetTop; if (top === null || Math.abs(y - top) > 6) { groups.push([]); top = y; } groups[groups.length - 1].push(u); u.__x = u.offsetLeft / W0; });
    tr.groups = groups;
  }));
}
const P = (lt, d, dur) => clamp((lt - d) / dur);
function setS(el, o, tf, blur) {
  el.style.opacity = o.toFixed(3); el.style.transform = tf;
  el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
}
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+<>=";
function enter(tr, lt) {
  const t = lt - tr.t, el = tr.el;
  switch (tr.kind) {
    case "chars": tr.units.forEach((u, k) => { const e = E.out(P(t, k * 0.022, 0.9)); setS(u, e, `translateY(${((1 - e) * 12).toFixed(2)}px)`, (1 - e) * 6); }); break;
    case "flip": tr.units.forEach((u, k) => { const e = E.out(P(t, k * 0.03, 1.1));
      u.style.transformOrigin = "50% 85%"; setS(u, Math.min(1, e * 1.6), `rotateX(${(-100 * (1 - e)).toFixed(2)}deg) translateY(${((1 - e) * 10).toFixed(2)}px)`, 0); }); break;
    case "decode": tr.units.forEach((u, k) => {
      const at = k * 0.035 + hash(k, 3) * 0.35, ch = u.dataset.c;
      if (t < at - 0.5) { u.style.opacity = "0"; return; }
      u.style.opacity = "1";
      const show = t >= at ? ch : GLYPHS[Math.floor(hash(k, Math.floor(t * 22)) * GLYPHS.length)];
      if (u.textContent !== show) u.textContent = show;
      u.style.color = t >= at ? "" : "var(--terra)"; }); break;
    case "words": tr.units.forEach((u, k) => { const e = E.out(P(t, k * 0.075, 1.3)); u.style.transform = `translateY(${((1 - e) * 108).toFixed(2)}%)`; }); break;
    case "converge": tr.units.forEach((u, k) => { const e = E.out(P(t, k * 0.05, 1.6));
      const dx = (hash(k, 1) - 0.5) * 220, dy = (hash(k, 2) - 0.5) * 120, r = (hash(k, 5) - 0.5) * 30;
      setS(u, Math.min(1, e * 1.4), `translate(${(dx * (1 - e)).toFixed(2)}px, ${(dy * (1 - e)).toFixed(2)}px) rotate(${(r * (1 - e)).toFixed(2)}deg)`, (1 - e) * 8); }); break;
    case "lines": (tr.groups || [tr.units]).forEach((g, k) => { const e = E.out(P(t, k * 0.09, 1.15)); g.forEach(u => setS(u, e, `translateY(${((1 - e) * 22).toFixed(2)}px)`, (1 - e) * 5)); }); break;
    case "linesL": (tr.groups || [tr.units]).forEach((g, k) => { const e = E.out(P(t, k * 0.1, 1.2)); g.forEach(u => setS(u, e, `translateX(${((1 - e) * -46).toFixed(2)}px)`, (1 - e) * 4)); }); break;
    case "linesUp": (tr.groups || [tr.units]).forEach((g, k) => { const e = E.out(P(t, k * 0.11, 1.4)); g.forEach(u => setS(u, e, `translateY(${((1 - e) * 60).toFixed(2)}px)`, (1 - e) * 7)); }); break;
    case "sweep": (tr.groups || [tr.units]).forEach((g, k) => g.forEach(u => { const e = E.cub(P(t, k * 0.12 + (u.__x || 0) * 0.55, 0.55));
      setS(u, e, "none", (1 - e) * 3); u.style.textShadow = e > 0.02 && e < 0.98 ? `0 0 ${(14 * (1 - e)).toFixed(1)}px rgba(255,236,210,${(0.9 * (1 - e)).toFixed(2)})` : ""; })); break;
    case "split": (tr.groups || [tr.units]).forEach((g, k) => { const e = E.io(P(t, k * 0.1, 1.0));
      g.forEach(u => { u.style.opacity = e > 0 ? "1" : "0"; u.style.clipPath = `inset(${((1 - e) * 50).toFixed(2)}% 0 ${((1 - e) * 50).toFixed(2)}% 0)`; u.style.transform = "none"; u.style.filter = "none"; }); }); break;
    case "rule": case "rulec": { const e = E.io(P(t, 0, 1.1)); el.style.transform = `scaleX(${e.toFixed(4)})`; break; }
    case "fadeup": { const e = E.out(P(t, 0, 1.2)); setS(el, e, `translateY(${((1 - e) * 26).toFixed(2)}px)`, (1 - e) * 6); break; }
    case "slideR": { const e = E.out(P(t, 0, 1.3)); setS(el, e, `translateX(${((1 - e) * 70).toFixed(2)}px)`, (1 - e) * 6); break; }
    case "frame": { const e = E.io(P(t, 0, 1.6)); el.style.opacity = e.toFixed(3); el.style.clipPath = `inset(${((1 - e) * 50).toFixed(2)}% 0)`; break; }
    case "point": case "pointFlip": case "pointSweep": case "pointConv": case "pointSplit": case "pointUp": {
      const a = E.out(P(t, 0, 0.9)), b = E.out(P(t, 0.1, 1.1)), x = tr.tx;
      tr.dm.style.transform = `rotate(${(45 - 135 * (1 - a)).toFixed(2)}deg) scale(${a.toFixed(3)})`;
      if (tr.kind === "point") setS(x, b, `translateX(${((1 - b) * -28).toFixed(2)}px)`, (1 - b) * 4);
      else if (tr.kind === "pointFlip") { x.style.transformOrigin = "0 100%"; setS(x, Math.min(1, b * 1.5), `perspective(600px) rotateX(${(-90 * (1 - b)).toFixed(2)}deg)`, 0); }
      else if (tr.kind === "pointSweep") { const e = E.cub(P(t, 0.05, 0.9)); x.style.opacity = "1"; x.style.filter = "none"; x.style.transform = "none";
        x.style.webkitMaskImage = x.style.maskImage = e < 1 ? `linear-gradient(90deg, #000 ${(e * 130 - 30).toFixed(1)}%, transparent ${(e * 130).toFixed(1)}%)` : "none"; }
      else if (tr.kind === "pointConv") setS(x, b, `translateX(${((1 - b) * 90).toFixed(2)}px)`, (1 - b) * 6);
      else if (tr.kind === "pointSplit") { const e = E.io(P(t, 0.05, 0.9)); x.style.opacity = e > 0 ? "1" : "0"; x.style.filter = "none"; x.style.transform = "none";
        x.style.clipPath = `inset(0 ${((1 - e) * 100).toFixed(2)}% 0 0)`; }
      else setS(x, b, `translateY(${((1 - b) * 34).toFixed(2)}px)`, (1 - b) * 5);
      break; }
    case "quote": { const e = E.out(P(t, 0, 1.7)); el.style.opacity = e.toFixed(3); el.style.letterSpacing = ((1 - e) * 0.16).toFixed(4) + "em";
      el.style.filter = e < 0.99 ? `blur(${((1 - e) * 6).toFixed(2)}px)` : "none"; break; }
    case "quoteSweep": { const e = E.cub(P(t, 0, 1.5)); el.style.opacity = "1";
      el.style.webkitMaskImage = el.style.maskImage = e < 1 ? `linear-gradient(100deg, #000 ${(e * 135 - 35).toFixed(1)}%, transparent ${(e * 135).toFixed(1)}%)` : "none"; break; }
  }
}
function leave(trs, et) {
  trs.forEach((tr, j) => { const e = E.cub(P(et, j * 0.03, 0.5)); const el = tr.el;
    el.style.opacity = (1 - e).toFixed(3); el.style.transform = `translateY(${(-16 * e).toFixed(2)}px)`;
    el.style.filter = e > 0.02 ? `blur(${(5 * e).toFixed(2)}px)` : "none"; });
}
function resetSlide(i) {
  tracks[i].forEach(tr => {
    ["opacity", "transform", "filter", "letterSpacing", "clipPath", "maskImage", "webkitMaskImage"].forEach(k => tr.el.style[k] = "");
    if (tr.kind === "rule" || tr.kind === "rulec") tr.el.style.transform = "scaleX(0)";
    if (tr.kind === "decode") tr.units.forEach(u => { u.textContent = u.dataset.c; u.style.color = ""; });
  });
}

/* ---------- WebGL camera ---------- */
const FS = `precision highp float;
uniform vec2 uBuf; uniform sampler2D tA, tB; uniform vec4 pA, pB, dA, dB, aA, aB, uPortal;
uniform float uMode, uP, uTime, uZA, uZB, uBlurA, uBlurB, uPAlpha, uGlow, uLightB, uFlash, uSB, uDark, uE, uCrack, uCrackLen, uCraneY, uCraneV;
uniform vec2 uCA, uCB, uFB, uSlit, uSwayA, uSwayB, uOffA, uOffB, uFxA, uFxB, uLight, uRC, uCutC, uCutN;
const vec2 RES = vec2(1920.0, 1080.0);
const vec3 BG = vec3(0.043, 0.043, 0.047);
const vec3 WARM = vec3(1.0, 0.925, 0.82);
const vec3 TERRA = vec3(0.83, 0.60, 0.49);
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec2 mirror(vec2 s) { return 1.0 - abs(1.0 - mod(s, 2.0)); }
vec2 panelUV(vec4 pn, float asp, vec2 s) {
  vec2 wh = pn.zw - pn.xy; vec2 q = (s - pn.xy) / wh; float pa = (wh.x * RES.x) / (wh.y * RES.y);
  if (asp > pa) q.x = 0.5 + (q.x - 0.5) * pa / asp; else q.y = 0.5 + (q.y - 0.5) * asp / pa;
  return q;
}
float nearAt(vec4 pn, vec4 dr, vec4 ia, vec2 s) {
  if (ia.y < 0.5) return 0.0;
  vec2 q = abs(panelUV(pn, ia.x, s) - dr.xy) / dr.zw; float m = max(q.x, q.y);
  return m < 1.0 ? 0.0 : 1.0 - 1.0 / pow(m, 0.85);
}
vec3 voidBg(vec2 s) {
  vec2 px = s * RES; vec2 c = vec2(960.0 + 70.0 * sin(uTime * 0.11), 540.0 + 34.0 * cos(uTime * 0.09));
  vec2 d = (px - c) / vec2(860.0, 500.0);
  return BG + vec3(0.036, 0.027, 0.020) * exp(-dot(d, d));
}
float shaft(vec2 px) {
  vec2 r = vec2(px.x * 0.80 + px.y * 0.60, -px.x * 0.60 + px.y * 0.80);
  float b = 0.55 * (0.5 + 0.5 * sin(r.x / 150.0 + uTime * 0.22)) + 0.45 * (0.5 + 0.5 * sin(r.x / 61.0 - uTime * 0.37 + 1.7));
  return pow(b, 4.0);
}
float dust(vec2 px) {
  float m = 0.0;
  for (int L = 0; L < 2; L++) {
    float fl = float(L), cs = mix(64.0, 118.0, fl);
    vec2 q = px + vec2(uTime * mix(5.0, 9.0, fl), -uTime * mix(8.0, 13.0, fl));
    vec2 id = floor(q / cs), f = fract(q / cs);
    float h = hash(id + fl * 17.0);
    vec2 pos = vec2(hash(id + 3.1), hash(id + 7.7)) * 0.8 + 0.1 + 0.07 * vec2(sin(uTime * 0.7 + h * 6.28), cos(uTime * 0.5 + h * 6.28));
    float r = mix(1.5, 2.6, fl) / cs;
    float tw = 0.5 + 0.5 * sin(uTime * (1.0 + h * 2.0) + h * 20.0);
    m += (1.0 - smoothstep(0.0, r, length(f - pos))) * step(0.58, h) * tw * mix(0.6, 1.0, fl);
  }
  return m;
}
vec3 comp(sampler2D t, vec4 pn, vec4 ia, vec2 fx, vec2 s) {
  s = mirror(s);
  if (ia.y < 0.5) return voidBg(s);
  vec2 px = s * RES; vec2 lo = pn.xy * RES; vec2 hi = pn.zw * RES;
  float w = step(lo.x, px.x) * step(px.x, hi.x) * step(lo.y, px.y) * step(px.y, hi.y);
  if (pn.x > 0.001) w *= smoothstep(lo.x, lo.x + 150.0, px.x);
  if (pn.z < 0.999) w *= 1.0 - smoothstep(hi.x - 150.0, hi.x, px.x);
  if (pn.y > 0.001) w *= smoothstep(lo.y, lo.y + 150.0, px.y);
  if (pn.w < 0.999) w *= 1.0 - smoothstep(hi.y - 150.0, hi.y, px.y);
  vec3 c = BG;
  if (w > 0.0) {
    c = texture2D(t, clamp(panelUV(pn, ia.x, s), 0.0005, 0.9995)).rgb;
    if (fx.x > 0.0) c += WARM * shaft(px) * 0.13 * fx.x * (0.3 + lum(c));
    if (fx.y > 0.0) c += WARM * dust(px) * 0.75 * fx.y * (0.25 + lum(c));
  }
  c *= mix(1.0 - ia.z, 1.0, smoothstep(0.04, 0.66, s.x));
  return mix(voidBg(s), c, w);
}
vec3 view(sampler2D t, vec4 pn, vec4 dr, vec4 ia, vec2 fx, vec2 s0, vec2 c, float Z, float blur, vec2 off, vec2 sw) {
  vec3 acc = vec3(0.0); float cnt = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 s = c + (s0 - c) * (1.0 - blur * float(i) / 8.0);
    vec2 src = s;
    if (Z > 1.0001) {
      float n = nearAt(pn, dr, ia, s); src = c + (s - c) / pow(Z, 0.7 + 0.6 * n);
      n = nearAt(pn, dr, ia, src); src = c + (s - c) / pow(Z, 0.7 + 0.6 * n);
    }
    src += off + sw * (0.15 + nearAt(pn, dr, ia, src)) * 0.012;
    acc += comp(t, pn, ia, fx, src); cnt += 1.0;
    if (blur < 0.0005) break;
  }
  return acc / cnt;
}
vec3 VA(vec2 s, float blur) { return view(tA, pA, dA, aA, uFxA, s, uCA, uZA, blur, uOffA, uSwayA); }
vec3 VB(vec2 s, float blur) { return view(tB, pB, dB, aB, uFxB, s, uFB, uZB, blur, uOffB, uSwayB); }
void main() {
  vec2 st = vec2(gl_FragCoord.x / uBuf.x, 1.0 - gl_FragCoord.y / uBuf.y);
  vec2 px = st * RES; vec3 col;
  if (uMode < 0.5) {
    col = VA(st, 0.0);
  } else if (uMode < 1.5) {                       // PORTAL: walk through the doorway (uDark: into darkness)
    col = VA(st, uBlurA) * (1.0 - 0.55 * uDark * uP);
    vec2 h = uPortal.zw; float r = min(16.0, min(h.x, h.y) * 0.25);
    vec2 q = abs(px - uPortal.xy) - h + r;
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    float m = (1.0 - smoothstep(-1.5, 1.5, sd)) * uPAlpha;
    if (m > 0.001) col = mix(col, mix(VB(uFB + (st - uCB) / uSB, uBlurB), WARM, uLightB), m);
    col += WARM * exp(-abs(sd) / 26.0) * uGlow;
    col = mix(col, WARM, uFlash);
  } else if (uMode < 2.5) {                       // SLIT: a line of light opens on the first space
    col = voidBg(st);
    float dy = abs(px.y - 540.0), dx = abs(px.x - 960.0);
    float band = (1.0 - smoothstep(uSlit.y - 1.5, uSlit.y + 1.5, dy)) * (1.0 - smoothstep(uSlit.x - 2.0, uSlit.x + 2.0, dx));
    if (band > 0.001) col = mix(col, mix(VB(uFB + (st - uCB) / uSB, uBlurB), WARM, uLightB), band);
    float edge = abs(dy - uSlit.y), xm = 1.0 - smoothstep(uSlit.x - 60.0, uSlit.x + 20.0, dx);
    col += WARM * (exp(-edge / 2.5) * 0.85 + exp(-edge / 46.0) * 0.32) * uGlow * xm;
  } else if (uMode < 3.5) {                       // FADE (going back)
    col = mix(VA(st, 0.0), VB(st, 0.0), uP);
  } else if (uMode < 4.5) {                       // LOUVERS: the wall turns into rotating fins
    float NS = 12.0, wd = RES.x / NS, i = floor(px.x / wd), cx = (i + 0.5) * wd;
    float q = clamp((uP - i / (NS - 1.0) * 0.42) / 0.58, 0.0, 1.0); q = q * q * (3.0 - 2.0 * q);
    float th = 3.14159265 * q, c = cos(th), s = sin(th), u = (px.x - cx) / (wd * 0.5);
    float leak = pow(sin(3.14159265 * uP), 1.5);
    col = mix(BG * 0.5, WARM * 0.55, leak * (0.5 + 0.5 * cos(u * 3.14159265 * 0.5)));
    if (abs(u) <= abs(c) && abs(c) > 0.002) {
      float uf = u / abs(c); bool front = c > 0.0;
      float z = s * uf * (front ? -1.0 : 1.0);
      float persp = 1.0 / (1.0 - 0.24 * z);
      vec2 src = vec2((cx + uf * wd * 0.5) / RES.x, 0.5 + (st.y - 0.5) / persp);
      if (abs(src.y - 0.5) <= 0.5) {
        vec3 face = front ? VA(src, 0.0) : VB(src, 0.0);
        float shade = 0.45 + 0.55 * abs(c);
        col = face * shade + WARM * pow(s, 6.0) * 0.12 * (0.6 + 0.4 * uf);
      }
    }
  } else if (uMode < 5.5) {                       // EXPOSURE: light floods the room and develops the next one
    float k = smoothstep(0.42, 0.58, uP), bump = pow(sin(3.14159265 * uP), 2.0);
    vec3 base = mix(VA(st, 0.0), VB(st, 0.0), k);
    vec3 rays = vec3(0.0); vec2 dir = st - uLight;
    for (int i = 1; i <= 10; i++) {
      vec2 sp = st - dir * (float(i) / 10.0) * 0.38;
      vec3 c = k < 0.5 ? VA(sp, 0.0) : VB(sp, 0.0);
      rays += WARM * max(lum(c) - 0.5, 0.0) * (1.0 - float(i) / 11.0);
    }
    vec3 e = base * (1.0 + 5.5 * bump);
    col = mix(base, e / (1.0 + e * 0.4), bump) + rays * (0.12 + 0.55 * bump) * 0.22;
    col = mix(col, WARM * 0.98, 0.82 * pow(bump, 3.0));
  } else if (uMode < 6.5) {                       // RIPPLE: a drop in the courtyard pool spreads the next space
    vec2 c = uRC * RES; float d = length(px - c); vec2 dir = (px - c) / max(d, 1.0);
    float rmax = length(max(c, RES - c)) + 80.0, front = pow(uP, 1.15) * rmax * 1.06;
    float band = exp(-abs(d - front) / 95.0), wave = sin((d - front) / 24.0) * band, amp = 30.0 * (1.0 - 0.55 * uP);
    vec2 off = dir * wave * amp / RES;
    float inside = 1.0 - smoothstep(front - 5.0, front + 5.0, d);
    float trail = d < front ? sin((front - d) / 38.0) * exp(-(front - d) / 240.0) * 12.0 * (1.0 - uP) : 0.0;
    vec3 a = vec3(0.0), b = vec3(0.0);
    if (inside < 0.999) a = band > 0.12 ? vec3(VA(st + off, 0.0).r, VA(st + off * 1.35, 0.0).g, VA(st + off * 1.7, 0.0).b) : VA(st + off, 0.0);
    if (inside > 0.001) { vec2 ob = off + dir * trail / RES; b = band > 0.12 ? vec3(VB(st + ob, 0.0).r, VB(st + ob * 1.35, 0.0).g, VB(st + ob * 1.7, 0.0).b) : VB(st + ob, 0.0); }
    col = mix(a, b, inside) + WARM * exp(-abs(d - front) / 7.0) * 0.32 * (1.0 - uP);
  } else if (uMode < 7.5) {                       // CUT: one cut opens the wall
    vec2 c = uCutC * RES, n = normalize(uCutN), tg = vec2(-n.y, n.x);
    float s = dot(px - c, n), along = dot(px - c, tg), g = uE * 1350.0;
    if (abs(s) < g) {
      col = VB(uFB + (st - uFB) / uSB, 0.0) + WARM * exp(-(g - abs(s)) / 34.0) * 0.45 * (1.0 - uE);
    } else {
      float sg = sign(s); vec2 qq = px - n * sg * g - tg * sg * g * 0.12;
      qq = c + (qq - c) / (1.0 + 0.10 * uE);
      col = VA(qq / RES, 0.0) + TERRA * exp(-(abs(s) - g) / 5.0) * 0.9 * step(0.0005, uE);
    }
    float lm = 1.0 - smoothstep(uCrackLen - 30.0, uCrackLen, along);
    col += WARM * (exp(-abs(s) / 1.8) + exp(-abs(s) / 55.0) * 0.28) * uCrack * lm;
  } else {                                        // CRANE: the camera tilts up to the towers of the future
    vec3 acc = vec3(0.0); float GAP = 170.0;
    for (int i = 0; i < 8; i++) {
      float wy = px.y + uCraneY + (float(i) / 7.0 - 0.5) * uCraneV * 110.0;
      float kx = 1.0 + 0.07 * uCraneV * (st.y - 0.5);
      float wx = 960.0 + (px.x - 960.0) / kx;
      vec3 cc;
      if (wy >= 0.0) cc = VA(vec2(wx, wy) / RES, 0.0);
      else if (wy <= -GAP) cc = VB(vec2(wx, wy + RES.y + GAP) / RES, 0.0);
      else cc = BG + WARM * 0.07 * exp(-abs(wy + GAP * 0.5) / 50.0);
      acc += cc;
    }
    col = acc / 8.0;
  }
  vec2 v = (st - 0.5) * vec2(1.0, 0.86);
  col *= 1.0 - 0.36 * pow(clamp(length(v) * 1.35, 0.0, 1.0), 2.2);
  col += (hash(floor(px) + fract(uTime * 7.13) * 91.7) - 0.5) * 0.038;
  gl_FragColor = vec4(col, 1.0);
}`;
let gl = null, prog = null, U = {}, TEX = {}, blank = null;
const UNAMES = ["uBuf", "tA", "tB", "pA", "pB", "dA", "dB", "aA", "aB", "uPortal", "uMode", "uP", "uTime", "uZA", "uZB", "uBlurA", "uBlurB", "uPAlpha",
  "uGlow", "uLightB", "uFlash", "uSB", "uDark", "uE", "uCrack", "uCrackLen", "uCraneY", "uCraneV", "uCA", "uCB", "uFB", "uSlit", "uSwayA", "uSwayB",
  "uOffA", "uOffB", "uFxA", "uFxB", "uLight", "uRC", "uCutC", "uCutN"];
function initGL() {
  try { gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: VIDEO, powerPreference: "high-performance" }); } catch (_) { gl = null; }
  if (!gl) return false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.error(e); gl = null; return false; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  UNAMES.forEach(n => U[n] = gl.getUniformLocation(prog, n));
  gl.uniform1i(U.tA, 0); gl.uniform1i(U.tB, 1);
  blank = makeTex(null);
  return true;
}
function makeTex(img) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([11, 11, 12]));
  return t;
}
const pics = {};
function loadImages() {
  return Promise.all(Object.entries(IMG).map(([k, src]) => new Promise(res => {
    const im = new Image(); im.onload = () => { pics[k] = im; res(); }; im.onerror = () => res(); im.src = src;
  })));
}
function focal(i) { const c = CFG[i]; if (!c.img) return [0.5, 0.5]; const p = c.panel; return [p[0] + c.door[0] * (p[2] - p[0]), p[1] + c.door[1] * (p[3] - p[1])]; }
function doorHalf(i) { const c = CFG[i]; if (!c.img) return [170, 250]; const p = c.panel; return [c.door[2] * (p[2] - p[0]) * W, c.door[3] * (p[3] - p[1]) * H]; }
function idleState(i, t) {
  const c = CFG[i], r = reduce ? 0 : 1, e = 1 - Math.exp(-Math.max(0, t) / 7);
  let Z = 1, off = [0, 0], orb = [0, 0];
  switch (c.idle) {
    case "pan": Z = 1 + 0.075 * e * r; off = [0.026 * Math.sin(Math.max(0, t) * 0.11) * r, 0]; break;
    case "tilt": Z = 1 + 0.085 * e * r; off = [0, -0.032 * e * r]; break;
    case "orbit": Z = 1 + 0.035 * e * r; orb = [Math.sin(t * 0.33) * 1.6 * e * r, (Math.cos(t * 0.27) - 1) * 1.2 * e * r]; break;
    default: Z = 1 + 0.055 * e * r;
  }
  return { Z, off, orb };
}
function bindSlot(slot, i, st) {
  const c = CFG[i], A = slot === "A";
  gl.activeTexture(A ? gl.TEXTURE0 : gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, c.img && TEX[c.img] ? TEX[c.img] : blank);
  const p = c.panel || [0, 0, 1, 1], d = c.door || [0.5, 0.5, 0.1, 0.1];
  const asp = c.img && pics[c.img] ? pics[c.img].naturalWidth / pics[c.img].naturalHeight : 1;
  gl.uniform4f(A ? U.pA : U.pB, p[0], p[1], p[2], p[3]); gl.uniform4f(A ? U.dA : U.dB, d[0], d[1], d[2], d[3]);
  gl.uniform4f(A ? U.aA : U.aB, asp, c.img && TEX[c.img] ? 1 : 0, c.shade || 0, 0);
  gl.uniform2f(A ? U.uFxA : U.uFxB, reduce ? 0 : (c.shaft || 0), reduce ? 0 : (c.dust || 0));
  const f = focal(i);
  if (A) gl.uniform2f(U.uCA, f[0], f[1]); else gl.uniform2f(U.uFB, f[0], f[1]);
  gl.uniform1f(A ? U.uZA : U.uZB, st.Z);
  gl.uniform2f(A ? U.uOffA : U.uOffB, st.off[0], st.off[1]);
  gl.uniform2f(A ? U.uSwayA : U.uSwayB, sway[0] + st.orb[0], sway[1] + st.orb[1]);
}

/* ---------- state ---------- */
let cur = 0, tStart = 0, trans = null, leaving = null, leaveState = null, sway = [0, 0], swayT = [0, 0];
const MODES = { portal: 1, slit: 2, fade: 3, louver: 4, exposure: 5, ripple: 6, cut: 7, crane: 8, dark: 1 };
const TRD = { portal: 2.7, slit: 2.5, fade: 0.9, louver: 2.5, exposure: 2.7, ripple: 2.5, cut: 2.5, crane: 2.4, dark: 2.6 };
const TXT = { portal: 2.05, slit: 1.75, fade: 0.35, louver: 1.75, exposure: 1.5, ripple: 1.55, cut: 1.65, crane: 1.7, dark: 2.2, none: 0.5 };
const ZERO = { Z: 1, off: [0, 0], orb: [0, 0] };
function go(i, how) {
  if (i < 0 || i >= N || i === cur) return;
  const t = (now() - tStart) / 1000;
  if (trans && t < trans.dur * 0.9 && how !== "jump") return;
  const kind = reduce || i !== cur + 1 || how === "jump" ? "fade" : CFG[i].enter;
  leaveState = trans && t < trans.dur ? ZERO : idleState(cur, t - (trans ? trans.dur : 0));
  if (leaving !== null && leaving !== cur) { slides[leaving].classList.remove("live"); resetSlide(leaving); }
  leaving = cur;
  trans = { from: cur, to: i, kind, mode: MODES[kind], dur: TRD[kind] };
  cur = i; tStart = now();
  resetSlide(cur); slides[cur].classList.add("live");
  chrome(); sound(kind); notes();
  if (!gl) fallbackShow();
}
function chrome() {
  const on = !!CFG[cur].img;
  $("top").classList.toggle("off", !on); $("bar").classList.toggle("off", !on);
  const k = CFG.slice(0, cur + 1).filter(c => c.img).length, tot = CFG.filter(c => c.img).length;
  $("count").textContent = String(k).padStart(2, "0") + " / " + String(tot).padStart(2, "0");
  $("fill").style.width = (100 * Math.max(0, k - 1) / Math.max(1, tot - 1)) + "%";
}

/* ---------- render ---------- */
function frame() {
  const T = now(), t = (T - tStart) / 1000;
  sway[0] += (swayT[0] - sway[0]) * 0.05; sway[1] += (swayT[1] - sway[1]) * 0.05;
  if (VIDEO) sway = [Math.sin(T / 1000 * 0.31) * 0.5, Math.cos(T / 1000 * 0.23) * 0.4];
  const ts = TXT[trans ? trans.kind : "none"];
  tracks[cur].forEach(tr => enter(tr, t - ts));
  if (leaving !== null) {
    if (t < 1.0) leave(tracks[leaving], t); else { slides[leaving].classList.remove("live"); resetSlide(leaving); leaving = null; }
  }
  if (!gl) return;
  gl.uniform2f(U.uBuf, canvas.width, canvas.height);
  gl.uniform1f(U.uTime, T / 1000);
  const inT = trans && t < trans.dur;
  if (!inT) {
    bindSlot("A", cur, idleState(cur, t - (trans ? trans.dur : 0)));
    gl.uniform1f(U.uMode, 0);
  } else {
    const p = clamp(t / trans.dur), A = trans.from, B = trans.to, fA = focal(A), fB = focal(B), k = trans.kind;
    bindSlot("A", A, leaveState); bindSlot("B", B, ZERO);
    gl.uniform1f(U.uMode, trans.mode); gl.uniform1f(U.uP, p);
    if (k === "portal" || k === "dark") {
      const dark = k === "dark" ? 1 : 0, z0 = leaveState.Z;
      gl.uniform1f(U.uDark, dark);
      gl.uniform1f(U.uZA, z0 * Math.exp(Math.log(3.6) * Math.pow(ss(0, 1, p), 1.8)));
      gl.uniform1f(U.uBlurA, 0.24 * ss(0.08, 0.8, p));
      const h = doorHalf(A), cx = fA[0] * W, cy = fA[1] * H, zf = Math.pow(z0, 0.7);
      const gmax = 1.08 * Math.max((Math.max(cx, W - cx) + 24) / (h[0] * zf), (Math.max(cy, H - cy) + 24) / (h[1] * zf));
      const G = zf * Math.exp(Math.log(gmax) * Math.pow(ss(0.06, 0.92, p), 2.1));
      gl.uniform4f(U.uPortal, cx, cy, h[0] * G, h[1] * G);
      gl.uniform1f(U.uPAlpha, ss(0, 0.12, p));
      gl.uniform1f(U.uGlow, (dark ? 0.12 : 0.62) * ss(0, 0.15, p) * (1 - ss(0.68, 0.94, p)));
      const m = E.io(ss(0.15, 1, p));
      gl.uniform2f(U.uCB, lerp(fA[0], fB[0], m), lerp(fA[1], fB[1], m));
      gl.uniform1f(U.uSB, lerp(0.55, 1, E.cub(ss(0.12, 1, p))));
      gl.uniform1f(U.uBlurB, 0.16 * (1 - ss(0.35, 1, p)));
      gl.uniform1f(U.uLightB, dark ? 0 : 0.9 * (1 - ss(0.12, 0.8, p)));
      gl.uniform1f(U.uFlash, dark ? 0 : 0.26 * Math.exp(-Math.pow((p - 0.84) / 0.07, 2)));
    } else if (k === "slit") {
      gl.uniform2f(U.uSlit, 960 * E.cub(ss(0, 0.32, p)), 540 * E.io(ss(0.28, 1, p)));
      gl.uniform1f(U.uGlow, ss(0, 0.1, p) * (1 - ss(0.72, 1, p)));
      gl.uniform2f(U.uCB, fB[0], fB[1]); gl.uniform1f(U.uSB, lerp(1.14, 1, E.cub(ss(0.25, 1, p))));
      gl.uniform1f(U.uLightB, 0.7 * (1 - ss(0.3, 0.95, p))); gl.uniform1f(U.uBlurB, 0.1 * (1 - ss(0.3, 1, p)));
    } else if (k === "fade") {
      gl.uniform1f(U.uP, E.io(p));
    } else if (k === "exposure") {
      gl.uniform2f(U.uLight, 0.3, -0.12);
    } else if (k === "ripple") {
      gl.uniform2f(U.uRC, fB[0], fB[1]);
    } else if (k === "cut") {
      gl.uniform2f(U.uCutC, 0.51, 0.5); gl.uniform2f(U.uCutN, 0.942, 0.335);
      gl.uniform1f(U.uE, E.io(ss(0.22, 1, p)));
      gl.uniform1f(U.uCrack, ss(0, 0.06, p) * (1 - ss(0.3, 0.55, p)));
      gl.uniform1f(U.uCrackLen, lerp(-720, 760, E.out(ss(0, 0.24, p))));
      gl.uniform2f(U.uFB, fB[0], fB[1]); gl.uniform1f(U.uSB, lerp(1.16, 1, E.cub(ss(0.2, 1, p))));
    } else if (k === "crane") {
      gl.uniform1f(U.uCraneY, -(H + 170) * E.io(p));
      gl.uniform1f(U.uCraneV, Math.pow(Math.sin(Math.PI * p), 1.5));
    }
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function loop() { frame(); requestAnimationFrame(loop); }

/* ---------- fallback without WebGL ---------- */
function fallbackShow() {
  const fb = $("fallback");
  if (!fb.childElementCount) CFG.forEach(c => { const d = document.createElement("div"); d.className = "fb";
    const p = c.panel || [0, 0, 1, 1]; Object.assign(d.style, { left: p[0] * 100 + "%", top: p[1] * 100 + "%", width: (p[2] - p[0]) * 100 + "%", height: (p[3] - p[1]) * 100 + "%" });
    if (c.img) d.style.backgroundImage = `url("${IMG[c.img]}")`; fb.appendChild(d); });
  [...fb.children].forEach((d, i) => d.classList.toggle("on", i === cur && !!CFG[i].img));
}

/* ---------- sound ---------- */
let actx = null, master = null, bufs = {}, soundOn = true, padStarted = false;
function b64buf(s) { const bin = atob(s.split(",")[1]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a.buffer; }
function initAudio() {
  if (actx || VIDEO) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = soundOn ? 1 : 0; master.connect(actx.destination);
    Object.entries(AUD).forEach(([k, s]) => actx.decodeAudioData(b64buf(s)).then(b => { bufs[k] = b; if (k === "pad") startPad(); }).catch(() => {}));
  } catch (_) { actx = null; }
}
function startPad() {
  if (padStarted || !bufs.pad) return; padStarted = true;
  const src = actx.createBufferSource(), g = actx.createGain(); src.buffer = bufs.pad; src.loop = true;
  g.gain.setValueAtTime(0, actx.currentTime); g.gain.linearRampToValueAtTime(0.42, actx.currentTime + 4);
  src.connect(g); g.connect(master); src.start();
}
function play(k, vol) { if (!actx || !bufs[k]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = bufs[k]; g.gain.value = vol; s.connect(g); g.connect(master); s.start(); }
function sound(kind) { if (!actx) return; if (actx.state === "suspended") actx.resume(); if (kind !== "fade") play(kind, 0.9); }
function toggleSound() { soundOn = !soundOn; $("bSound").setAttribute("aria-pressed", String(soundOn)); if (master) master.gain.setTargetAtTime(soundOn ? 1 : 0, actx.currentTime, 0.1); }

/* ---------- notes, sizing, controls ---------- */
function notes() { $("notes").innerHTML = "<b>SPEAKER NOTES</b>" + NOTES[cur].replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }
function fit() {
  const cs = getComputedStyle(document.body);
  const aw = innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = innerHeight;
  const s = Math.min(aw / W, ah / H);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  const dpr = VIDEO ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  let bw = VIDEO ? W : Math.round(W * s * dpr); bw = Math.max(960, Math.min(2560, bw));
  canvas.width = bw; canvas.height = Math.round(bw * H / W);
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}
const next = () => { initAudio(); hintOff(); go(cur + 1); }, prev = () => go(cur - 1);
function hintOff() { $("hint").classList.add("gone"); }
function full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); } catch (_) {} }
stage.addEventListener("click", next);
$("bNext").addEventListener("click", e => { e.stopPropagation(); next(); });
$("bPrev").addEventListener("click", e => { e.stopPropagation(); prev(); });
$("bSound").addEventListener("click", e => { e.stopPropagation(); initAudio(); toggleSound(); });
$("bNotes").addEventListener("click", e => { e.stopPropagation(); const n = $("notes"); n.hidden = !n.hidden; $("bNotes").setAttribute("aria-pressed", String(!n.hidden)); });
$("bFull").addEventListener("click", e => { e.stopPropagation(); initAudio(); full(); });
addEventListener("keydown", e => {
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
  else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === "Home") go(0, "jump"); else if (e.key === "End") go(N - 1, "jump");
  else if (e.key === "f" || e.key === "F") { initAudio(); full(); }
  else if (e.key === "m" || e.key === "M") { initAudio(); toggleSound(); }
  else if (e.key === "n" || e.key === "N") $("bNotes").click();
});
let tx = null;
stage.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
stage.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
  if (Math.abs(dx) > 40) { e.preventDefault(); dx < 0 ? next() : prev(); } });
addEventListener("mousemove", e => {
  swayT = [(e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2];
  $("ui").classList.remove("idle"); clearTimeout(window.__idle); window.__idle = setTimeout(() => $("ui").classList.add("idle"), 2600);
});
addEventListener("resize", fit);
try { navigator.wakeLock && navigator.wakeLock.request("screen").catch(() => {}); } catch (_) {}

/* ---------- boot ---------- */
const booted = (async () => {
  const hasGL = initGL(); fit();
  await Promise.all([loadImages(), document.fonts.ready.catch(() => {})]);
  if (hasGL) Object.keys(pics).forEach(k => TEX[k] = makeTex(pics[k]));
  groupLines();
  slides.forEach((_, i) => resetSlide(i));
  slides[0].classList.add("live"); chrome(); notes();
  if (!hasGL) fallbackShow();
  stage.classList.add("ready");
  if (VIDEO) { stage.style.transition = "none"; ["hint", "ui"].forEach(id => $(id).hidden = true); }
  else { tStart = now(); requestAnimationFrame(loop); setTimeout(hintOff, 9000); }
})();
window.__pres = { booted, count: N,
  start: () => { vnow = 0; tStart = 0; frame(); },
  go: (i, ms) => { vnow = ms; go(i); frame(); },
  at: ms => { vnow = ms; frame(); } };
