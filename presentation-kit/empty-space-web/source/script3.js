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
const lerp4 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
const E = { out: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), cub: t => 1 - Math.pow(1 - t, 3),
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, sine: t => 0.5 - 0.5 * Math.cos(Math.PI * t) };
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
        if (mode === "words") {
          const m = document.createElement("span"); m.className = "wm";
          const i = document.createElement("span"); i.className = "wi"; i.textContent = tok; m.appendChild(i); frag.appendChild(m); units.push(i);
        } else { const w = document.createElement("span"); w.className = "lw"; w.textContent = tok; frag.appendChild(w); units.push(w); }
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
const slides = [...document.querySelectorAll(".slide")];
const tracks = slides.map(s => [...s.querySelectorAll("[data-a]")].map(el => {
  const kind = el.dataset.a, tr = { el, kind, t: parseFloat(el.dataset.t || "0") };
  if (kind === "words" || kind === "lines") tr.units = splitText(el, kind);
  if (kind === "point") { tr.dm = el.querySelector(".dm"); tr.tx = el.querySelector("span"); }
  return tr;
}));
function groupLines() {
  tracks.forEach(ts => ts.forEach(tr => {
    if (tr.kind !== "lines") return;
    const groups = []; let top = null;
    tr.units.forEach(u => { const y = u.offsetTop; if (top === null || Math.abs(y - top) > 6) { groups.push([]); top = y; } groups[groups.length - 1].push(u); });
    tr.groups = groups;
  }));
}
const P = (lt, d, dur) => clamp((lt - d) / dur);
function setS(el, o, y, blur) {
  el.style.opacity = o.toFixed(3); el.style.transform = `translateY(${y.toFixed(2)}px)`;
  el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
}
function enter(tr, lt) {
  const t = lt - tr.t, el = tr.el;
  switch (tr.kind) {
    case "words": tr.units.forEach((u, k) => { const e = E.out(P(t, k * 0.06, 1.1)); u.style.transform = `translateY(${((1 - e) * 135).toFixed(2)}%)`; }); break;
    case "lines": (tr.groups || [tr.units]).forEach((g, k) => { const e = E.out(P(t, k * 0.07, 1.0)); g.forEach(u => setS(u, e, (1 - e) * 14, (1 - e) * 3)); }); break;
    case "rule": case "rulec": { const e = E.io(P(t, 0, 0.9)); el.style.transform = `scaleX(${e.toFixed(4)})`; break; }
    case "fadeup": { const e = E.out(P(t, 0, 1.0)); setS(el, e, (1 - e) * 14, (1 - e) * 3); break; }
    case "fade": { const e = E.sine(P(t, 0, 1.2)); el.style.opacity = e.toFixed(3); break; }
    case "point": { const a = E.out(P(t, 0, 0.8)), b = E.out(P(t, 0.06, 1.0));
      tr.dm.style.transform = `rotate(45deg) scale(${a.toFixed(3)})`; setS(tr.tx, b, (1 - b) * 12, (1 - b) * 3); break; }
  }
}
function leave(trs, et) {
  trs.forEach((tr, j) => { const e = E.cub(P(et, j * 0.018, 0.38)); const el = tr.el;
    el.style.opacity = (1 - e).toFixed(3); el.style.transform = `translateY(${(-10 * e).toFixed(2)}px)`;
    el.style.filter = e > 0.02 ? `blur(${(3 * e).toFixed(2)}px)` : "none"; });
}
function resetSlide(i) {
  tracks[i].forEach(tr => {
    ["opacity", "transform", "filter"].forEach(k => tr.el.style[k] = "");
    if (tr.kind === "rule" || tr.kind === "rulec") tr.el.style.transform = "scaleX(0)";
  });
}

/* ---------- WebGL: one photo frame that glides between layouts ---------- */
const FS = `precision highp float;
uniform vec2 uBuf; uniform sampler2D tA, tB;
uniform vec4 uRect, uImgA, uImgB;
uniform float uZA, uZB, uMix, uStyle, uBlur, uShade, uTime, uDim, uOpen;
uniform vec2 uDir;
const vec2 RES = vec2(1920.0, 1080.0);
const vec3 BG = vec3(0.043, 0.043, 0.047);
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 voidBg(vec2 s) {
  vec2 c = vec2(960.0 + 50.0 * sin(uTime * 0.06), 540.0 + 24.0 * cos(uTime * 0.05));
  vec2 d = (s * RES - c) / vec2(880.0, 520.0);
  return BG + vec3(0.032, 0.024, 0.018) * exp(-dot(d, d));
}
vec2 cover(vec2 q, vec4 img, float pasp, float z, out vec2 wv) {
  wv = img.x > pasp ? vec2(pasp / img.x, 1.0) : vec2(1.0, img.x / pasp);
  wv /= z;
  vec2 c = clamp(img.zw, wv * 0.5, 1.0 - wv * 0.5);
  return c + (q - 0.5) * wv;
}
vec3 samp(sampler2D t, vec2 uv, vec2 d) {
  vec3 c = texture2D(t, uv).rgb;
  if (d.x > 0.00001) {
    c = c * 0.25 + 0.125 * (texture2D(t, uv + vec2(d.x, 0.0)).rgb + texture2D(t, uv - vec2(d.x, 0.0)).rgb
      + texture2D(t, uv + vec2(0.0, d.y)).rgb + texture2D(t, uv - vec2(0.0, d.y)).rgb
      + texture2D(t, uv + d * 0.7).rgb + texture2D(t, uv - d * 0.7).rgb);
  }
  return c;
}
void main() {
  vec2 st = vec2(gl_FragCoord.x / uBuf.x, 1.0 - gl_FragCoord.y / uBuf.y);
  vec2 px = st * RES;
  vec3 bg = voidBg(st), col = bg;
  vec2 lo = uRect.xy * RES, hi = uRect.zw * RES, sz = max(hi - lo, vec2(1.0));
  float F = 150.0;
  float w = step(lo.x, px.x) * step(px.x, hi.x) * step(lo.y, px.y) * step(px.y, hi.y);
  w *= mix(1.0, smoothstep(lo.x, lo.x + F, px.x), smoothstep(0.0, 0.03, uRect.x));
  w *= mix(1.0, 1.0 - smoothstep(hi.x - F, hi.x, px.x), smoothstep(0.0, 0.03, 1.0 - uRect.z));
  w *= mix(1.0, smoothstep(lo.y, lo.y + F, px.y), smoothstep(0.0, 0.03, uRect.y));
  w *= mix(1.0, 1.0 - smoothstep(hi.y - F, hi.y, px.y), smoothstep(0.0, 0.03, 1.0 - uRect.w));
  if (w > 0.0) {
    vec2 q = (px - lo) / sz; float pasp = sz.x / sz.y; vec2 wa, wb;
    vec2 ua = cover(q, uImgA, pasp, uZA, wa), ub = cover(q, uImgB, pasp, uZB, wb);
    vec3 a = uImgA.y > 0.5 ? samp(tA, ua, uBlur * wa / sz) : bg;
    vec3 b = uImgB.y > 0.5 ? samp(tB, ub, uBlur * wb / sz) : bg;
    float m = uMix;
    if (uStyle > 0.5 && uStyle < 1.5) {           // soft directional wipe, edge 66% of the frame wide
      float edge = mix(-1.05, 1.05, uMix);
      m = 1.0 - smoothstep(edge - 0.33, edge + 0.33, dot(q - 0.5, uDir));
    } else if (uStyle > 1.5) {                     // the brightest parts of the next photo appear first
      float th = 1.25 - 1.7 * uMix;
      m = smoothstep(th - 0.34, th + 0.34, lum(b));
    }
    vec3 c = mix(a, b, m);
    c *= mix(1.0 - uShade, 1.0, smoothstep(0.04, 0.66, st.x));
    col = mix(bg, c, w * (1.0 - uDim));
  }
  if (uOpen < 0.999) {                             // a soft opening from the centre line (first slide only)
    float hh = uOpen * 820.0;
    col = mix(bg, col, 1.0 - smoothstep(hh - 260.0, hh + 60.0, abs(px.y - 540.0)));
  }
  vec2 v = (st - 0.5) * vec2(1.0, 0.86);
  col *= 1.0 - 0.3 * pow(clamp(length(v) * 1.35, 0.0, 1.0), 2.2);
  col += (hash(floor(px) + fract(uTime * 7.13) * 91.7) - 0.5) * 0.016;
  gl_FragColor = vec4(col, 1.0);
}`;
let gl = null, prog = null, U = {}, TEX = {}, blank = null;
const UNAMES = ["uBuf", "tA", "tB", "uRect", "uImgA", "uImgB", "uZA", "uZB", "uMix", "uStyle", "uBlur", "uShade", "uTime", "uDim", "uOpen", "uDir"];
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
const FULL = [0, 0, 1, 1];
const panel = i => CFG[i].panel || FULL;
const idleZoom = t => reduce ? 1 : 1 + 0.03 * (1 - Math.exp(-Math.max(0, t) / 12));
function bindImg(slot, i) {
  const c = CFG[i], A = slot === "A", has = !!(c.img && TEX[c.img]);
  gl.activeTexture(A ? gl.TEXTURE0 : gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, has ? TEX[c.img] : blank);
  const asp = has ? pics[c.img].naturalWidth / pics[c.img].naturalHeight : 1, d = c.door || [0.5, 0.5];
  gl.uniform4f(A ? U.uImgA : U.uImgB, asp, has ? 1 : 0, d[0], d[1]);
}

/* ---------- state ---------- */
let cur = 0, tStart = 0, trans = null, leaving = null, leaveZoom = 1;
const DUR = { reveal: 1.9, morph: 1.35, close: 1.7, back: 0.75 };
const TXT = { reveal: 1.15, morph: 1.0, close: 1.25, back: 0.3, none: 0.4 };
function go(i, how) {
  if (i < 0 || i >= N || i === cur) return;
  let t = (now() - tStart) / 1000;
  if (trans && t < trans.dur) { leaveZoom = 1; }          // a click during a transition: finish it and move on
  else leaveZoom = idleZoom(t - (trans ? trans.dur : 0));
  const en = CFG[i].enter || {};
  const kind = reduce || i !== cur + 1 || how === "jump" ? "back" : (en.k || "morph");
  if (leaving !== null && leaving !== cur) { slides[leaving].classList.remove("live"); resetSlide(leaving); }
  leaving = cur;
  trans = { from: cur, to: i, kind, style: kind === "morph" ? (en.style || 0) : 0, dir: en.dir || [1, 0], dur: DUR[kind] };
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
  tracks[cur].forEach(tr => enter(tr, t - TXT[trans ? trans.kind : "none"]));
  if (leaving !== null) {
    if (t < 0.8) leave(tracks[leaving], t); else { slides[leaving].classList.remove("live"); resetSlide(leaving); leaving = null; }
  }
  if (!gl) return;
  gl.uniform2f(U.uBuf, canvas.width, canvas.height);
  gl.uniform1f(U.uTime, T / 1000);
  const inT = trans && t < trans.dur;
  let rect, zA = 1, zB = 1, mix = 0, style = 0, blur = 0, shade, dim = 0, open = 1, dir = [1, 0];
  if (!inT) {
    bindImg("A", cur); bindImg("B", cur);
    rect = panel(cur); zA = idleZoom(t - (trans ? trans.dur : 0)); shade = CFG[cur].shade || 0;
  } else {
    const p = clamp(t / trans.dur), A = trans.from, B = trans.to, k = trans.kind;
    bindImg("A", A); bindImg("B", B);
    shade = lerp(CFG[A].shade || 0, CFG[B].shade || 0, E.io(p));
    if (k === "reveal") {                                   // names -> title: a soft opening on the first space
      rect = panel(B); mix = 1; zB = lerp(1.1, 1, E.cub(p)); open = E.io(ss(0, 1, p));
    } else if (k === "close") {                             // last slide -> thank you: the frame narrows like a closing door
      const pa = panel(A), cx = pa[0] + (CFG[A].door ? CFG[A].door[0] : 0.5) * (pa[2] - pa[0]);
      rect = lerp4(pa, [cx - 0.004, pa[1] + 0.06, cx + 0.004, pa[3] - 0.06], E.io(ss(0, 0.9, p)));
      zA = leaveZoom * (1 + 0.04 * E.io(p)); dim = ss(0.35, 1, p);
    } else {                                                // the photo frame glides to its new place and the picture changes inside it
      const e = E.io(p);
      rect = lerp4(panel(A), panel(B), e);
      zA = leaveZoom * (1 + 0.035 * e); zB = lerp(1.06, 1, E.cub(p));
      style = trans.style; dir = trans.dir;
      mix = style === 0 ? ss(0.12, 0.88, p) : style === 1 ? E.io(ss(0.05, 0.95, p)) : ss(0.05, 1, p);
      blur = style === 0 ? 3.5 * Math.sin(Math.PI * p) : 0;
      if (k === "back") { mix = ss(0.1, 0.9, p); style = 0; blur = 0; }
    }
  }
  gl.uniform4f(U.uRect, rect[0], rect[1], rect[2], rect[3]);
  gl.uniform1f(U.uZA, zA); gl.uniform1f(U.uZB, zB); gl.uniform1f(U.uMix, mix); gl.uniform1f(U.uStyle, style);
  gl.uniform1f(U.uBlur, blur); gl.uniform1f(U.uShade, shade); gl.uniform1f(U.uDim, dim); gl.uniform1f(U.uOpen, open);
  const dl = Math.hypot(dir[0], dir[1]) || 1; gl.uniform2f(U.uDir, dir[0] / dl, dir[1] / dl);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function loop() { frame(); requestAnimationFrame(loop); }

/* ---------- fallback without WebGL ---------- */
function fallbackShow() {
  const fb = $("fallback");
  if (!fb.childElementCount) CFG.forEach(c => { const d = document.createElement("div"); d.className = "fb";
    const p = c.panel || FULL; Object.assign(d.style, { left: p[0] * 100 + "%", top: p[1] * 100 + "%", width: (p[2] - p[0]) * 100 + "%", height: (p[3] - p[1]) * 100 + "%" });
    if (c.img) d.style.backgroundImage = `url("${IMG[c.img]}")`; fb.appendChild(d); });
  [...fb.children].forEach((d, i) => d.classList.toggle("on", i === cur && !!CFG[i].img));
}

/* ---------- sound: a quiet ambient bed and a soft breath of air on each change ---------- */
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
  g.gain.setValueAtTime(0, actx.currentTime); g.gain.linearRampToValueAtTime(0.22, actx.currentTime + 5);
  src.connect(g); g.connect(master); src.start();
}
function play(k, vol) { if (!actx || !bufs[k]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = bufs[k]; g.gain.value = vol; s.connect(g); g.connect(master); s.start(); }
function sound(kind) { if (!actx) return; if (actx.state === "suspended") actx.resume(); if (kind !== "back") play("soft", 0.8); }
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
addEventListener("mousemove", () => {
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
