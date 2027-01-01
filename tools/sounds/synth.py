"""Instruments of the rewards family. Everything in D major pentatonic (D E F# A B)."""
import numpy as np
from scipy.signal import butter, sosfiltfilt, sosfilt
SR = 44100
N = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate('C C# D D# E F F# G G# A A# B'.split())}
def hz(s): return N[s[:-1]] * 2 ** (int(s[-1]) - 4)          # 'D4' is 293.66
def lp(x, f, n=2): return sosfiltfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, n=2): return sosfiltfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, n=2): return sosfiltfilt(butter(n, [a, b], 'band', fs=SR, output='sos'), x)
def noise(n, seed): return np.random.default_rng(seed).standard_normal(n)
def up(y, ms):
    """A soft start: half a cosine."""
    n = int(ms * SR / 1000); y[:n] *= .5 - .5 * np.cos(np.pi * np.arange(n) / n); return y
def put(out, y, at, v=1):
    a = int(at * SR); y = y[:max(0, len(out) - a)]; out[a:a + len(y)] += v * y; return out
def partials(f, secs, rows, soft=3):
    """rows: (ratio, loudness, seconds until it has fallen to a third)"""
    t = np.arange(int(secs * SR)) / SR; y = np.zeros(len(t))
    for i, (r, a, d) in enumerate(rows):
        if f * r < 9000: y += a * np.sin(2 * np.pi * f * r * t + i * 1.3) * np.exp(-t / d)
    return up(y, soft)
def felt(secs, f, seed, v):
    """The touch of a finger or a felt mallet: a dull breath of wood, no click."""
    n = int(secs * SR); y = np.zeros(n); m = min(n, int(.05 * SR)); k = lp(noise(m + 400, seed), f)[200:200 + m] * np.exp(-np.arange(m) / (.009 * SR)); y[:m] = k / (abs(k).max() + 1e-9) * v; return up(y, 2)
def kalimba(f, secs=1, fall=.3, seed=1):
    """A tine on a wooden box: a clean low note, one high partial that is gone at once, and the box."""
    y = partials(f, secs, [(1, 1, fall), (1.0035, .28, fall * 1.2), (2.01, .10, fall * .5), (3.0, .04, fall * .3), (5.42, .07, .035)], 3); return y + felt(secs, 700, seed, .16)
def bell(f, secs=1.5, fall=.5, seed=2):
    """A small bell struck with felt: the octave and the soft minor third of a cast bell kept low, two voices that drift."""
    return partials(f, secs, [(1, 1, fall), (1.004, .45, fall * 1.1), (2, .22, fall * .6), (2.005, .12, fall * .6), (3.0, .09, fall * .35), (4.2, .05, .09), (5.4, .03, .05)], 5) + felt(secs, 900, seed, .07)
def harp(f, secs=2, fall=.7, seed=3):
    """A plucked string: each overtone dies sooner than the one below."""
    rows = [(n * np.sqrt(1 + .00012 * n * n), abs(np.sin(np.pi * n * .31)) / n ** 1.65, fall / (1 + .55 * (n - 1))) for n in range(1, 12)]
    return partials(f, secs, rows, 2.5) + .3 * partials(f * 1.0022, secs, rows[:4], 4) + felt(secs, 1200, seed, .05)
def horn(f, secs, rise=.12, out=.3, bright=1., seed=4, players=3):
    """Horns: the louder the brighter, as brass is. Three players, never quite together."""
    n = int(secs * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); y = np.zeros(n)
    for p in range(players):
        late = p * .012; env = np.clip((t - late) / rise, 0, 1) ** 1.3; env *= np.clip((secs - t) / out, 0, 1) ** 1.5; env *= .86 + .14 * np.sin(np.pi * np.clip(t / secs, 0, 1))
        vib = 1 + .0016 * np.sin(2 * np.pi * (4.6 + .3 * p) * t + r.uniform(0, 6)) * np.clip(t / .5, 0, 1) + r.uniform(-.0018, .0018) - .012 * np.exp(-t / .035)
        ph = 2 * np.pi * np.cumsum(f * vib) / SR
        for k in range(1, 15):
            fk = f * k; shape = 1 / (1 + ((fk - 380) / 420) ** 2 * (1 if fk > 380 else .35)) # the horn's own warmth around 400 Hz
            y += shape * env ** (1 + .28 * k / bright) * np.exp(-max(0, fk - 900) / (900 * bright)) * np.sin(k * ph + p * k)
    b = bp(noise(n, seed + 9), 250, 1100) * .02 * np.clip(t / .03, 0, 1) * np.clip((secs - t) / out, 0, 1); return up(y / players + b, 8)
def air(secs, peak, low, high, seed=5, rise=1.6, fall=2.2):
    """A warm breath: swells to its peak and goes."""
    n = int(secs * SR); t = np.arange(n) / SR; e = np.where(t < peak, (t / peak) ** rise, np.exp(-(t - peak) / (secs - peak) * fall * 2)) * np.clip((secs - t) / .1, 0, 1); y = bp(noise(n, seed), low, high, 1); return y / np.sqrt((y ** 2).mean()) * .25 * e
def drum(f=73.4, secs=.6, v=1, seed=6):
    """A big soft drum with the felt on it: an octave above is there for a phone's speaker."""
    t = np.arange(int(secs * SR)) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .03))) / SR
    return v * (up(np.sin(ph) * np.exp(-t / .16) + .45 * np.sin(2 * ph) * np.exp(-t / .1) + .25 * np.sin(3.1 * ph) * np.exp(-t / .06), 4) + felt(secs, 500, seed, .3))
def space(x, wet=.12, size=.9):
    """A little room of soft echoes, dark, so that layers sit together. The tail stays inside the length that is given."""
    n = int(size * SR); r = lp(noise(n, 77), 2600) * np.exp(-np.arange(n) / (size * SR / 5)); r[:int(.012 * SR)] = 0; r /= np.sqrt((r ** 2).sum())
    w = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(r, len(x) + n), len(x) + n)[:len(x)]; return x + wet * hp(w, 180)

# ---- real instruments, one note each, played at the speed that puts them in tune
import subprocess
from functools import lru_cache
import sound as S
PITCH = {'kalimba': 294.1, 'harp': 164.5, 'horn-high': 334.4, 'horn-low': 224.7} # measured by FFT
@lru_cache(None)
def sample(name):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(S.raw(name, 'rewards')), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    e = np.sqrt(np.convolve(x ** 2, np.ones(220) / 220, 'same')); a = max(0, int(np.argmax(e > e.max() * .04)) - 90); x = x[a:]; return x / abs(x).max()
def real(name, f, secs, out=.08, skip=0.):
    x = sample(name); r = f / PITCH[name]; n = int(secs * SR); i = skip * SR * r + np.arange(n) * r; y = np.interp(i, np.arange(len(x)), x, right=0); m = min(n, int(out * SR)); y[-m:] *= (.5 + .5 * np.cos(np.pi * np.arange(m) / m)); return up(y, 1.5)
def tine(f, secs=1, fall=.35, seed=1):
    """The recorded kalimba, with its fading made as long as it should be, and a little of the wooden box."""
    t = np.arange(int(secs * SR)) / SR; y = real('kalimba', f, secs, min(.25, secs * .5)); return up(y * np.exp(-t / fall * .35), 7) + .3 * kalimba(f, secs, fall, seed)
def string(f, secs=2, fall=.7, seed=3):
    """Half the recorded harp, half the string made above: the one is alive, the other is round."""
    return .42 * lp(real('harp', f, secs, min(.5, secs * .5)), 3200) + .62 * harp(f, secs, fall, seed)
def brass(f, secs, rise=.12, out=.3, bright=1., seed=4):
    """Recorded French horns with the made ones behind them for the bite."""
    n = int(secs * SR); t = np.arange(n) / SR; name = 'horn-low' if f < 260 else 'horn-high'; y = real(name, f * (1 + .0012 * ((seed % 3) - 1)), secs, out); e = np.clip((t + .004) / rise, 0, 1) ** .9
    h = horn(f, secs, rise, out, bright, seed); return .75 * y * e / (np.sqrt((y ** 2).mean()) + 1e-9) * np.sqrt((h ** 2).mean()) + .6 * h
def dip(x, f0, gain, wide=1.):
    """Takes a little out around one place (gain in dB)."""
    q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * 10 ** (gain / 20 * np.exp(-(np.log2(np.maximum(q, 1) / f0) / wide) ** 2)), len(x))
