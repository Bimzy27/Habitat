#!/usr/bin/env python3
"""Cuts the raw recordings into the sounds of the app: src/assets/sound.

    python3 tools/sound.py <folder sound of the project's files> [effects] [music [track ...]] [find]

Needs numpy, scipy and ffmpeg. The raw recordings are too big for this repo: sound/raw has the first ones, sound/raw2 those of the second
round (ElevenLabs and Sonilo for what is short, Lyria 3 Pro for the music, all through Layer AI). What is done to them is in tools/sounds:
blows.py (the hero), foes.py (enemies and bosses), rewards.py (buttons, habits, chests, professions, with its instruments in synth.py and
tunes.py) and music.py. This file has the helpers they share. Everything is judged the way a phone speaker plays it: the lowest notes do
not count, so nothing is loud only on headphones. How it sounds together in the app is measured by tools/listen.mjs.
"""
import re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

SR, OUT, ROOT = 44100, Path(__file__).parent.parent / 'src/assets/sound', Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/sound')
sys.dont_write_bytecode = True
def raw(name, family):
    """A recording by its name: from the second round, or from the first when it is only there. old-... always means the first."""
    return next(f for d, n in ((ROOT / 'raw2' / family, name), (ROOT / 'raw', name.removeprefix('old-'))) for f in d.glob(n + '.*'))
rng = np.random.default_rng(7)

def pcm(f, ch=1):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    return x.reshape(-1, ch) if ch > 1 else x
def save(x, name, rate, sr=SR, kind='mp3'):
    ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', '-ar', str(sr), '-c:a', dict(mp3='libmp3lame', opus='libopus')[kind], '-b:a', rate, '-map_metadata', '-1', str(OUT / f'{name}.{kind}')], input=x.astype(np.float32).tobytes(), check=True)
def cut(x, kind, hz, n=2): return sosfiltfilt(butter(n, hz, kind, fs=SR, output='sos'), x, axis=0)
def db(v): return 10 ** (v / 20)
def loud(x, win=.1):
    """The loudest tenth of a second, as a phone speaker plays it."""
    y = sosfilt(butter(2, 220, 'high', fs=SR, output='sos'), x) ** 2; n = int(win * SR); y = np.pad(y, (0, max(0, n - len(y))))
    c = np.cumsum(np.insert(y, 0, 0)); return np.sqrt((c[n:] - c[:-n]).max() / n)
def soft(x, top=.89): return np.where(abs(x) < top * .7, x, np.sign(x) * top * (.7 + .3 * np.tanh((abs(x) / top - .7) / .3)))
def fade(x, a=.002, b=.03):
    x = x.copy(); n, m = max(1, int(a * SR)), min(len(x), max(1, int(b * SR))); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 2; return x
def pitch(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)

def finish(x, level, low=60, high=None, body=0):
    """body: adds overtones to a deep sound, so a phone speaker has something to play."""
    x = cut(x, 'high', low)
    if body: deep = cut(x, 'low', 220); x = x + body * cut(np.tanh(deep / (abs(deep).max() + 1e-9) * 4), 'high', 180) * abs(x).max()
    if high: x = cut(x, 'low', high)
    return soft(x * db(level) / loud(x))

def tone(freqs, secs, falls, amps=None, at=0, total=None):
    t = np.arange(int(secs * SR)) / SR; y = sum((amps[i] if amps else 1) * np.sin(2 * np.pi * f * t + i) * np.exp(-t / falls[i % len(falls)]) for i, f in enumerate(freqs)); y[:60] *= np.linspace(0, 1, 60)
    out = np.zeros(int((total or at + secs) * SR) + 1); a = int(at * SR); out[a:a + len(y)] += y[:len(out) - a]; return out
def bar(f, at, total, v=1, fall=.28):
    """A struck wooden bar with a soft iron ring: calm, low and short."""
    return v * tone([f, f * 3.93, f * 9.2, f * 2.005], min(1.2, total - at), [fall, fall * .28, .02, fall * .7], [1, .22, .12, .1], at, total)
def hum(f, at, total, v=1, fall=.2):
    """One warm note that swells in and fades."""
    y = tone([f, f * 2], total - at, [fall, fall * .5], [1, .18]); n = int(.014 * SR); y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2; return np.concatenate([np.zeros(int(at * SR)), v * y, np.zeros(9)])[:int(total * SR)]
def clink(f, at, total, v=1): return v * tone([f, f * 1.41, f * 1.93, f * 2.74, f * 3.4], min(.5, total - at), [.09, .07, .06, .035, .02], [1, .7, .6, .5, .3], at, total)
def made():
    """The sounds that are made here."""
    out = {}
    for i in range(4):
        n = 3 + i % 2; out[f'coin-{i + 1}'] = (sum(clink(rng.uniform(2300, 3300), k * rng.uniform(.035, .055), .7, rng.uniform(.5, 1)) for k in range(n)), -25)
    A, C, D, E, G = 220, 261.63, 293.66, 329.63, 392
    # Heard many times a day, so round, low and quiet: no knock at the start and nothing shrill.
    out['done'] = (hum(D, 0, .9, .7) + hum(A * 2, .07, .9), -27)                         # any habit is done, always the same
    out['undone'] = (hum(D, 0, .6), -32)
    out['logged'] = (hum(E, 0, .5, 1, .1), -31)                                          # something was written down
    out['allday'] = (sum(hum(f, i * .14, 2, 1 - i * .15, .4) for i, f in enumerate([D, 2 * A, 2 * D])), -25)
    out['deny'] = (bar(110, 0, .4, 1, .07) + bar(116, .01, .4, .8, .07), -24)
    ring = lambda f, total, v=1, at=0: v * tone([f, f * 2.0, f * 2.76, f * 5.4], total - at, [.5, .35, .25, .08], [1, .3, .35, .15], at, total)
    out['found-0'] = (ring(E, .9) * .8 + bar(A, 0, .9), -23)
    out['found-1'] = (ring(G, 1.1) + ring(2 * E, 1.1, .6, .07), -21)
    out['found-3'] = (ring(D * 2, 1.9, 1) + ring(2 * A * 2, 1.9, .7, .09) + ring(D * 4, 1.9, .55, .18) + bar(D / 2, 0, 1.9, .9, .5), -17)
    return out

def open_(x):
    """The last step for everything but buttons and habits: a little out of the boxy low middle and a little more of what makes a blow clear, at the same loudness. Gently, so nothing gets sharp."""
    q = np.fft.rfftfreq(len(x) + SR // 10, 1 / SR); o = np.log2(np.maximum(q, 1)); g = -6 * np.exp(-((o - np.log2(230)) / .9) ** 2) + 9 / (1 + (1500 / np.maximum(q, 1)) ** 3)
    y = np.fft.irfft(np.fft.rfft(x, len(x) + SR // 10) * db(g), len(x) + SR // 10)[:len(x)]; return fade(y * loud(x) / loud(y), .001, .02)
def effects():
    from sounds import blows, foes, rewards
    done = {**blows.build(), **foes.build(), **rewards.build()}
    done = {n: x if re.match('tap|press|page|done|undone|logged|allday|deny', n) else open_(x) for n, x in done.items()}
    for f in OUT.glob('*.mp3'):
        if not f.stem.startswith('music-') and f.stem not in done: f.unlink()
    with ThreadPoolExecutor(8) as p: list(p.map(lambda n: save(done[n], n, '48k', 32000), done))
    print(len(done), 'effects', round(sum((OUT / f'{n}.mp3').stat().st_size for n in done) / 1024), 'KB')

if __name__ == '__main__':
    sys.modules['sound'] = sys.modules['__main__']; what = sys.argv[2:] or ['music', 'effects']; OUT.mkdir(exist_ok=True)
    if 'effects' in what: effects()
    if 'music' in what or 'find' in what:
        from sounds import music; tracks = [t for t in what if t in music.TRACKS]; [music.find(k) for k in tracks or music.TRACKS] if 'find' in what else music.build(tracks)
