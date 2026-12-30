#!/usr/bin/env python3
"""Cuts the raw recordings into the sounds of the app: src/assets/sound.

    python3 tools/sound.py <folder with the raw recordings> [music] [effects]

Needs numpy, scipy and ffmpeg. The raw recordings (made with Layer AI: music by Lyria 3 Pro, everything else by Sonilo) are too big for
this repo. They are in the project's files under sound/raw. What is short and clear like a coin is made here from plain sine waves.
Everything is judged the way a phone speaker plays it: the lowest notes do not count, so nothing is loud only on headphones.
"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

SR, OUT = 44100, Path(__file__).parent.parent / 'src/assets/sound'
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

# name: file, loudness in dB, the takes in it [from, to] in seconds, and what else is done to them. pitch makes another voice out of the same recording.
EFFECTS = {
    'swing': ('swing', -25, [(.05, .6), (1.98, 2.45), (3.69, 4.1), (5.54, 6), (8.97, 9.45)], dict(low=250, high=6000)),
    'hit': ('hit1', -17, [(1, 1.22), (2, 2.22), (5, 5.24), (6, 6.24), (8, 8.22), (9, 9.24)], dict(body=.25)),
    'thump': ('hit2', -16, [(.23, .7), (2.92, 3.4), (5.46, 5.95), (8.63, 9.03)], dict(body=.25)),
    'crit': ('crit', -13, [(.29, .98), (2.58, 3.3), (4.88, 5.5), (7.15, 7.9)], dict(body=.2, high=12000)),
    'bow': ('bow', -20, [(.21, .6), (2.62, 3), (5.02, 5.35), (7.48, 7.95)], dict(high=11000)),
    'arrow': ('hit1', -19, [(3, 3.2), (4, 4.18), (7, 7.2)], dict(pitch=1.5, body=.2)),
    'bolt': ('bolt', -20, [(.36, 1.2), (2.75, 3.65), (5.13, 5.95), (7.57, 8.4)], dict(body=.2)),
    'boom': ('boom', -16, [(.16, 1), (2.48, 3.3), (4.96, 5.75)], dict(body=.3)),
    'slam': ('slam', -13, [(.2, 1.4), (3.59, 4.43), (5.49, 6.9)], dict(body=.35)),
    'land': ('hit2', -25, [(.23, .6), (5.46, 5.85)], dict(pitch=.8, high=3000, body=.3)),
    'block': ('block', -17, [(.09, .44), (1.83, 2.1), (5, 5.25), (6.55, 6.8)], dict(body=.2)),
    'parry': ('parry', -20, [(0, .6), (2.04, 2.58), (4.38, 4.86), (6.21, 6.85)], dict(high=9000)),
    'hurt': ('hurt', -19, [(.08, .3), (1.1, 1.3), (2.22, 2.45), (4.37, 4.6)], dict(body=.2)),
    'die-wolf': ('d-wolf', -20, [(.62, 1.35), (2.72, 3.49), (4.82, 5.45)], {}),
    'die-spider': ('d-spider', -23, [(1.55, 2.4), (6.05, 6.95)], dict(high=8000)),
    'die-bat': ('d-bat', -23, [(.32, 1.2), (2.9, 3.7), (5.5, 6.4)], dict(high=8000)),
    'die-ghost': ('d-ghost', -21, [(.27, 1.35)], dict(out=.7)),
    'die-skeleton': ('d-skeleton', -19, [(.04, 1), (2.44, 3.4), (5.94, 6.9)], dict(high=10000)),
    'die-elemental': ('d-elemental', -18, [(.16, 1.3), (4.14, 5.3)], dict(out=.4, body=.2)),
    'die-ogre': ('d-ogre', -17, [(.14, 1.4), (4.75, 6)], dict(out=.4, body=.2)),
    'die-soldier': ('d-soldier', -18, [(.1, .85), (2.81, 3.6), (5.28, 6), (7.91, 8.7)], dict(out=.2, body=.2)),
    **{f'roar-{i}': (f'r-{r}', -12, [(.05, 3.35)], dict(out=.5, body=.2)) for i, r in enumerate(['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse'])},
    'fell': ('bossfall', -11, [(.1, 3.4)], dict(out=.6, body=.3)),
    'gate': ('gate', -18, [(.1, 2.2)], dict(out=.4, body=.2)),
    'surge': ('surge', -15, [(.07, 2.8)], dict(out=.5, body=.2)),
    'chest-drop': ('c-drop', -12, [(.28, 1.2), (3.15, 4), (5.27, 6.05)], dict(body=.35)),
    'chest-shake': ('c-strain', -17, [(.3, .72), (1.2, 1.6), (1.75, 2.15), (2.3, 2.72), (2.5, 2.93)], dict(out=.1, body=.2)),
    'chest-burst': ('c-burst', -14, [(.02, 1.95)], dict(out=.6, high=8000, body=.4)),
    'found-2': ('rare', -19, [(0, 1.6)], dict(out=.8, high=7000)),
    'gem': ('gem', -19, [(.11, .95)], dict(out=.3, high=9000)),
    'equip': ('equip', -19, [(.53, .9), (4.57, 5.1), (6.8, 7.16)], dict(high=10000)),
    'forge': ('anvil', -19, [(.16, .6), (2.2, 2.7), (4.37, 4.85), (6.49, 6.95)], dict(high=9000)),
    'pick': ('pick', -18, [(.11, .6), (2.3, 2.9), (4.62, 5.14)], dict(high=7000)),
    'crumble': ('d-elemental', -20, [(.6, 1.35), (4.6, 5.3)], dict(out=.3, body=.2)),
    'axe': ('axe', -17, [(.26, .5), (2.38, 2.68), (4.43, 4.8), (6.34, 6.75)], dict(high=9000)),
    'timber': ('treefall', -15, [(.14, 2.2)], dict(out=.3, body=.3)),
    'plant': ('plant', -22, [(.2, .62), (2.09, 2.53), (4.09, 4.42)], dict(high=7000)),
    'cast': ('cast', -22, [(.1, 1.43)], dict(high=9000)),
    'bite': ('bite', -18, [(2.72, 3.3)], {}),
    'catch': ('catch', -17, [(.1, 1.4), (2.73, 3.95)], dict(out=.3)),
    'tap': ('u-tap', -26, [(.085, .27), (1.565, 1.76), (3.075, 3.28), (4.555, 4.76)], dict(high=5000, body=.15)),
    'press': ('u-click', -26, [(1.285, 1.36), (5.495, 5.63)], dict(low=200, high=8000)),
    'page': ('u-page', -28, [(1.9, 2.47), (3.57, 4.1), (5.1, 5.66)], dict(low=200, high=8000)),
    'levelup': ('lvl1', -14, [(0, 4.9)], dict(out=1.2)),
    'victory': ('victory', -14, [(.63, 5.6)], dict(out=1.2)),
    'legend': ('legend', -15, [(.06, 3.9)], dict(out=.8, body=.4)),
}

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

def effects(raw):
    done = {}
    for name, (f, level, takes, o) in EFFECTS.items():
        o = dict(o); r = o.pop('pitch', 1); end = o.pop('out', .06); x = pcm(next(raw.glob(f + '.*')))
        for i, (a, b) in enumerate(takes):
            y = fade(x[max(0, int(a * SR)):int(b * SR)], .002, end); y = pitch(y, r) if r != 1 else y; done[name + (f'-{i + 1}' if len(takes) > 1 else '')] = fade(finish(y, level, **o), .001, .02)
    for name, (x, level) in made().items(): done[name] = fade(finish(x, level, low=70), .001, .05)
    with ThreadPoolExecutor(8) as p: list(p.map(lambda n: save(done[n], n, '64k'), done))
    print(len(done), 'effects', round(sum((OUT / f'{n}.mp3').stat().st_size for n in done) / 1024), 'KB')

# Where each track starts over: from b back to a, a whole number of bars apart, where both places sound most alike (tools/sound.py loops finds them).
BEAT = dict(wood=(84, 4), tide=(80, 4), dust=(90, 4), gloam=(76, 4), frost=(78, 3), cinder=(96, 4), eclipse=(72, 4), boss=(126, 4), craft=(72, 4))
TRACKS = ['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse', 'boss', 'craft']
def look(x, h=441, n=4096):
    fr = np.fft.rfftfreq(n, 1 / SR); e = np.geomspace(60, 9000, 49); rows = [np.where((fr >= a) & (fr < b))[0] for a, b in zip(e, e[1:])]; rows = [r if len(r) else np.array([np.argmin(abs(fr - a))]) for r, a in zip(rows, e)]
    w = np.hanning(n); return np.log10(np.array([[s[r].mean() for r in rows] for s in (np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2 for i in range(0, len(x) - n, h))]) + 1e-7)
def seam(x, bpm, per):
    F = look(x); on = np.maximum(0, np.diff(F, axis=0)).sum(1); on -= on.mean(); like = lambda lag: (on[:-lag] * on[lag:]).mean()
    b = max(np.arange(60 / bpm * .93, 60 / bpm * 1.07, .0005), key=lambda b: np.mean([like(int(round(b * m * 100))) for m in (4, 8, 12, 16, 24, 32)])); bar_ = b * per
    level = np.array([np.sqrt((x[i:i + SR] ** 2).mean()) for i in range(0, len(x) - SR, SR // 2)]); ok = np.where(level > np.median(level) * .5)[0]; end = min(len(F) - 30, int((ok[-1] / 2 + .8) * 100)); best = None
    for s in range(int(b * 100) + 2, 2400, 4):
        for n in range(8, 60):
            for d in range(-3, 4):
                e = s + int(round(n * bar_ * 100)) + d
                if e + 80 > end or e - s < 4400: continue
                w = min(300, end - e); v = np.sqrt(((F[s:s + w:6] - F[e:e + w:6]) ** 2).mean()) - .00003 * (e - s) + (.05 if n % 4 else 0) + (.04 if n % 2 else 0)
                if best is None or v < best[0]: best = (v, s / 100, e / 100, n)
    # to the sample: where both places line up best
    _, s, e, n = best; W = int(1.5 * SR); a = x[int(s * SR):int(s * SR) + W]; lags = range(-700, 701, 2); L = max(lags, key=lambda l: float(np.dot(a, x[int(e * SR) + l:int(e * SR) + l + W]))) if int(e * SR) + W + 700 < len(x) else 0
    return s, e + L / SR, n, b
def even(x, want):
    """Brings quiet and loud stretches a little closer together, slowly."""
    p = (cut(x, 'high', 100) ** 2).mean(1); n = 3 * SR; c = np.cumsum(np.concatenate([[0], np.pad(p, (n // 2, n - n // 2), mode='reflect')])); r = np.sqrt(np.maximum(1e-10, (c[n:] - c[:-n]) / n))[:len(x)]
    g = (want / r) ** .55; g = np.clip(g, db(-9), db(9)); return x * g[:, None]
def round_(x, length, fade_):
    """Makes a recording go round without a seam for as long as this."""
    out = np.zeros((length, 2)); step = len(x) - fade_; n = max(1, round(length / step)); step = length / n; size = int(step) + fade_; w = np.ones(size); r = np.sqrt(np.linspace(0, 1, fade_)); w[:fade_] = r; w[-fade_:] = r[::-1]
    for i in range(n): idx = (int(i * step) + np.arange(size)) % length; np.add.at(out, idx, x[:size] * w[:, None]) if size <= len(x) else np.add.at(out, idx[:len(x)], x * w[:len(x), None])
    return out
LEAD = .1
# Each track is made twice: MP3 for the website, because every browser plays it, and Opus for the phone app, a third smaller (see tools/slim.mjs).
def music(raw):
    def one(k):
        x = pcm(raw / f'm-{k}.mp3', 2); s, e, n, b = seam(x.mean(1), *BEAT[k]); want = db(-21); y = even(x, want); S, E, X = int(s * SR), int(e * SR), int(b * SR)
        loop = y[S:E].copy(); r = np.linspace(0, 1, X)[:, None]; loop[-X:] = loop[-X:] * np.sqrt(1 - r) + y[S - X:S] * np.sqrt(r); L = len(loop)
        amb = next(raw.glob(f'a-{k}.*'), None)
        if amb:
            a = cut(pcm(amb, 2), 'high', 130); a = a[int(.3 * SR):-int(.2 * SR)]; p = np.sqrt((a ** 2).mean()); a = np.clip(a / p, -4, 4); loop = loop + round_(a, L, 2 * SR) * db(-37 if k == 'tide' else -35)
        loop = cut(loop, 'high', 45, 1); loop = soft(loop * want / np.sqrt((cut(loop, 'high', 150) ** 2).mean()) * db(2))
        lead, tail = int(LEAD * SR), int(.4 * SR); whole = np.concatenate([loop[-lead:], loop, loop[:tail]]); save(whole, f'music-{k}', '80k', 32000); save(whole, f'music-{k}', '48k', 48000, 'opus'); return k, L / SR, f'{k:8} {60 / b:5.1f} bpm, {n} bars, {s:.2f} to {e:.2f}, {L / SR:.3f} s, {(OUT / f"music-{k}.mp3").stat().st_size // 1024} KB'
    with ThreadPoolExecutor(4) as p: all_ = list(p.map(one, TRACKS))
    for a in all_: print(a[2])
    (OUT / 'loops.json').write_text('{ ' + ', '.join(f'"{k}": {L:.4f}' for k, L, _ in all_) + ' }\n')

if __name__ == '__main__':
    raw, what = Path(sys.argv[1]), sys.argv[2:] or ['music', 'effects']; OUT.mkdir(exist_ok=True)
    if 'effects' in what: effects(raw)
    if 'music' in what: music(raw)
