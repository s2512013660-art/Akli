"""Soundtrack for the preview clip, mirroring the page: ambient loop fading in, slit sound at slide 2, portal sound at every later slide."""
import numpy as np, wave
SR = 44100; S = '/tmp/claude-0/-home-user-Akli/f9c96550-ab82-582b-b5de-f01374c2875c/scratchpad/'
HOLD = [6, 7.5, 8, 8, 8, 8, 8, 8.5, 6]; total = sum(HOLD); n = int(SR * total)
pad = np.load(S + 'audio2/w_pad.npy'); pad = pad / np.max(np.abs(pad)) * 0.7
pad = np.concatenate([pad] * (n // len(pad) + 1))[:n]
t = np.arange(n) / SR
out = pad * 0.42 * (np.clip(t / 4.0, 0, 1) * np.clip((total - t) / 3.0, 0, 1))[:, None]
starts = np.cumsum([0] + HOLD[:-1])
def add(name, at, g):
    x = np.load(S + 'audio2/' + name + '.npy'); i = int(SR * at); seg = x[:max(0, min(len(x), n - i))]
    out[i:i + len(seg)] += (seg * g)[:, None]
SND = [None, 'c_slit', 'w_portal', 'c_grid', 'c_door', 't_ripple', 'c_cut', 'c_skyline', 'w_dark']
for k, nm in enumerate(SND):
    if nm: add(nm, starts[k], 0.9)
out /= max(1, np.max(np.abs(out)) / 0.9)
with wave.open(S + 'web2/mix2.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out * 32767).astype('<i2').tobytes())
print('mix', total, 's')
