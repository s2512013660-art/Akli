"""Procedural night sky (stars + milky way) and a separate soft cloud layer, for a slowly panning background."""
import numpy as np
from PIL import Image
OUT = "/tmp/claude-0/-home-user-Akli/f9c96550-ab82-582b-b5de-f01374c2875c/scratchpad/web3/assets/"
rng = np.random.default_rng(11)
W, H = 3600, 1080

def noise(w, h, cell):
    g = rng.random((max(2, h // cell + 2), max(2, w // cell + 2))).astype(np.float32)
    im = Image.fromarray(g, mode="F").resize((w + 2 * cell, h + 2 * cell), Image.BICUBIC)
    return np.asarray(im)[cell:cell + h, cell:cell + w]

def fbm(w, h, base, octaves=5, gain=0.5):
    s, a, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    cell = base
    for _ in range(octaves):
        s += a * noise(w, h, max(2, int(cell))); tot += a; a *= gain; cell /= 2
    return s / tot

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
v = yy / H
top, mid, bot = np.array([5, 8, 22]), np.array([10, 18, 44]), np.array([22, 36, 74])
sky = np.where(v[..., None] < 0.55, top + (mid - top) * (v[..., None] / 0.55), mid + (bot - mid) * ((v[..., None] - 0.55) / 0.45)).astype(np.float32)
# milky way: a soft diagonal band with dust
line = 0.78 * H - (xx / W) * 0.55 * H - 120 * np.sin(xx / W * 3.1)
d = (yy - line) / 230.0
band = np.exp(-d * d)
n1, n2 = fbm(W, H, 260, 6), fbm(W, H, 90, 5)
glow = band * (0.55 + 0.9 * (n1 - 0.5)) * (0.75 + 0.5 * n2)
dust = np.clip((fbm(W, H, 120, 5) - 0.52) * 3.0, 0, 1) * np.exp(-(d * 1.6) ** 2)
glow = np.clip(glow - 0.55 * dust, 0, None)
col = np.array([58, 64, 118]) * 0.55 + np.array([120, 92, 110]) * 0.25 * n1[..., None]
sky += glow[..., None] * col * 1.05
# stars: many faint, few bright, much denser inside the band (vectorised splats)
def splat(n, bright_scale, dens_band):
    sx = rng.random(n) * W; sy = rng.random(n) * H
    bl = 0.78 * H - sx / W * 0.55 * H - 120 * np.sin(sx / W * 3.1)
    keep = rng.random(n) < (1 - dens_band) + dens_band * np.exp(-((sy - bl) / 260.0) ** 2)
    sx, sy = sx[keep], sy[keep]
    b = np.clip(rng.pareto(2.4, len(sx)) * 0.22 * bright_scale + 0.06, 0, 2.6)
    tint = rng.random(len(sx))
    c = np.where(tint[:, None] < 0.18, [255, 232, 206], np.where(tint[:, None] > 0.72, [206, 222, 255], [246, 247, 255])).astype(np.float32)
    out = np.zeros((H, W, 3), np.float32)
    x0, y0 = sx.astype(int), sy.astype(int)
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            r2 = dx * dx + dy * dy
            f = np.exp(-r2 / (0.3 + 0.5 * b * b))
            m = (f > 0.02) & (x0 + dx >= 0) & (x0 + dx < W) & (y0 + dy >= 0) & (y0 + dy < H)
            np.add.at(out, (y0[m] + dy, x0[m] + dx), c[m] * (b[m] * f[m])[:, None])
    return out
stars = splat(26000, 1.0, 0.55) + splat(60000, 0.35, 0.92)
sky = np.clip(sky + stars * 0.9, 0, 255)
Image.fromarray(sky.astype(np.uint8)).save(OUT + "sky.jpg", quality=92, optimize=True, progressive=True)
# clouds along the top edge, on their own layer so they drift faster than the stars
CW, CH = 4200, 470
cy, cx = np.mgrid[0:CH, 0:CW].astype(np.float32)
f = fbm(CW, CH, 340, 6) * 0.65 + fbm(CW, CH, 120, 5) * 0.35
fall = np.clip(1 - cy / CH, 0, 1) ** 1.6
a = np.clip((f - 0.47) / 0.22, 0, 1) * fall
a = a ** 1.3
shade = np.clip((fbm(CW, CH, 80, 4) - 0.3) * 1.4, 0, 1)
light = 0.55 + 0.45 * shade * (1 - cy / CH)
rgb = np.stack([150 + 80 * light, 162 + 76 * light, 190 + 60 * light], -1)
img = np.concatenate([np.clip(rgb, 0, 255), (np.clip(a, 0, 1) * 235)[..., None]], -1).astype(np.uint8)
Image.fromarray(img, "RGBA").save(OUT + "clouds.webp", "WEBP", quality=82, method=6)
print("ok")
