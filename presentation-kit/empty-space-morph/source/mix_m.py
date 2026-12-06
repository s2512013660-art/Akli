"""Soundtrack for the calm preview: quiet ambient bed (gain 0.22) and the soft air sound at each slide change, as on the page."""
import numpy as np, wave
SR = 44100; S = '/tmp/claude-0/-home-user-Akli/f9c96550-ab82-582b-b5de-f01374c2875c/scratchpad/'
HOLD = [4.5, 6, 6.5, 6.5, 6.5, 6.5, 6.5, 6.5, 5]; total = sum(HOLD); n = int(SR * total)
pad = np.load(S + 'audio2/w_pad.npy'); pad = pad / np.max(np.abs(pad)) * 0.7
pad = np.concatenate([pad] * (n // len(pad) + 1))[:n]
t = np.arange(n) / SR
starts = np.cumsum([0] + HOLD[:-1])
fade_in = np.clip((t - starts[1]) / 5.0, 0, 1)          # the page starts the bed on the first click
out = pad * 0.22 * (fade_in * np.clip((total - t) / 3.0, 0, 1))[:, None]
soft = np.load(S + 'audio2/w_soft.npy')
for k in range(1, len(HOLD)):
    i = int(SR * starts[k]); seg = soft[:max(0, min(len(soft), n - i))]; out[i:i + len(seg)] += (seg * 0.8)[:, None]
out *= 0.7 / max(1e-6, np.max(np.abs(out)))
with wave.open(S + 'web3/mix_m.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out * 32767).astype('<i2').tobytes())
print('mix', total, 's, peak', round(float(np.max(np.abs(out))), 3), 'rms dB', round(20 * np.log10(np.sqrt(np.mean(out ** 2)) + 1e-9), 1))
