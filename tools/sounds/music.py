"""Cuts the raw music into loops and lays a bed of the place under each.

    python3 tools/sound.py <sound> music [track ...]

m-<track>.mp3 is the music (Lyria 3 Pro), a-<track>.flac the place (Sonilo). Writes music-<track>.mp3, music-<track>.opus and loops.json.
For each track: cut it on two downbeats (LOOP), take the slow ups and downs out, bring its tone near the common one, add the bed, and set the loudness in LUFS.
"""
import json, re, subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.signal import butter, lfilter, sosfilt, sosfiltfilt, welch

SR, LEAD = 44100, .1
from sound import OUT, ROOT
RAW = ROOT / 'raw2/music'
TRACKS = ['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse', 'boss', 'craft']
# beats a minute (the recordings keep them to the millisecond), the downbeat a loop starts on (seconds), how many bars of four it has, and over how many beats its end melts into its start.
# `python3 tools/sound.py <sound> find [track ...]` lists where both places sound most alike.
LOOP = dict(wood=(80, 3, 20, 2), tide=(80, 1.2, 20, 1), dust=(90, 2.667, 26, 2), gloam=(75, 3.2, 16, 2), frost=(78, 3.077, 26, 2), cinder=(75, 48, 16, 2), eclipse=(70, 10.286, 24, 2), boss=(95, 5.053, 26, 1), craft=(70, 6, 16, 1))
LUFS = -16                         # every track alike, peaks below -1.5 dB
# how far the bed lies under the music in LU, its lowest and highest notes (Hz), and by how many half steps it is moved (a bed that hums has to hum in the key of the music)
BED = dict(wood=(13, 160, 5500, 0), tide=(12, 140, 4200, 0), dust=(12, 140, 3800, 0), gloam=(13, 110, 3000, 0), frost=(14, 110, 2200, 0), cinder=(14, 150, 4500, 0), eclipse=(14, 90, 3000, -.76), craft=(15, 300, 6500, 0))
# the tone all tracks are brought near to: share of each band in dB
BANDS = [(45, 110), (110, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 9000)]
GOAL = [-7.5, -8, -6, -7, -11, -15.5, -22]   # less below 250 Hz and more above 1 kHz than most scores have: in the first mix the low end of music and fight together was mud

def db(v): return 10 ** (v / 20)
def pcm(f, ch=2): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float).reshape(-1, ch)
def save(x, name, rate, sr, kind): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-ar', str(sr), '-c:a', dict(mp3='libmp3lame', opus='libopus')[kind], '-b:a', rate, '-map_metadata', '-1', str(OUT / f'{name}.{kind}')], input=x.astype(np.float32).tobytes(), check=True)
def cut(x, kind, hz, n=2): return sosfiltfilt(butter(n, hz, kind, fs=SR, output='sos'), x, axis=0)
def soft(x, top): return np.where(abs(x) < top * .7, x, np.sign(x) * top * (.7 + .3 * np.tanh((abs(x) / top - .7) / .3)))
def lufs(x):
    """Integrated loudness, as EBU R128 measures it."""
    r = subprocess.run(['ffmpeg', '-nostats', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])

def look(x, h=441, n=4096):
    fr = np.fft.rfftfreq(n, 1 / SR); e = np.geomspace(60, 9000, 49); rows = [np.where((fr >= a) & (fr < b))[0] for a, b in zip(e, e[1:])]; rows = [r if len(r) else np.array([np.argmin(abs(fr - a))]) for r, a in zip(rows, e)]
    w = np.hanning(n); return np.log10(np.array([[s[r].mean() for r in rows] for s in (np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2 for i in range(0, len(x) - n, h))]) + 1e-7)
def find(k):
    """Pairs of downbeats, whole bars apart, by how much the second after, the second before and the three seconds on both sides differ."""
    x = cut(even(pcm(RAW / f'm-{k}.mp3')), 'high', 42, 1).mean(1); bpm, first, *_ = LOOP[k]; bar = 240 / bpm; F = look(x); d = lambda a, b: np.sqrt(((a - b) ** 2).mean()); out = []
    downs = [t for t in np.arange(first % bar, len(F) / 100 - 8, bar) if t > 1.1]
    for s in downs:
        for e in downs:
            n = round((e - s) / bar)
            if not 48 <= e - s <= 92 or n % 2: continue
            S, E = int(round(s * 100)), int(round(e * 100)); a, c, t = d(F[S:S + 100], F[E:E + 100]), d(F[S - 100:S], F[E - 100:E]), d(F[S:S + 300].mean(0), F[E - 300:E].mean(0)); out.append((a + c + .7 * t + (.1 if n % 4 else 0), s, e, n, e - s))
    print(k); [print('  ', *(f'{v:7.2f}' for v in r)) for r in sorted(out)[:9]]
def even(x, much=.55, most=8, secs=3, low=100):
    """Brings quiet and loud stretches closer together, slowly."""
    p = (cut(x, 'high', low) ** 2).mean(1); n = int(secs * SR); c = np.cumsum(np.concatenate([[0], np.pad(p, (n // 2, n - n // 2), mode='reflect')])); r = np.sqrt(np.maximum(1e-12, (c[n:] - c[:-n]) / n))[:len(x)]
    g = (np.median(r) / r) ** much; return x * np.clip(g, db(-most), db(most))[:, None]
def tone(x):
    """A gentle equaliser towards GOAL: two thirds of the way, at most 6 dB for a band, smooth between them."""
    F, P = welch(x.mean(1), SR, nperseg=8192); t = P[(F > 45) & (F < 9000)].sum(); have = np.array([10 * np.log10(P[(F >= a) & (F < b)].sum() / t + 1e-9) for a, b in BANDS]); g = np.clip((np.array(GOAL) - have) * .67, -6, 6)
    n = 16384; f = np.fft.rfftfreq(n, 1 / SR); mid = [np.sqrt(a * b) for a, b in BANDS]; G = db(np.interp(np.log(np.maximum(f, 1)), np.log(mid), g)); h = np.roll(np.fft.irfft(G), n // 2) * np.hanning(n)
    m = len(x) + n; k = 1 << int(np.ceil(np.log2(m))); H = np.fft.rfft(h, k); return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], k) * H, k)[n // 2:n // 2 + len(x)] for c in range(2)], 1), g
def round_(x, length, lap):
    """Makes a recording go round without a seam for as long as this. Every second time it comes mirrored, so a bird is not always on the same side."""
    out = np.zeros((length, 2)); step = len(x) - lap; n = max(1, int(np.ceil(length / step))); step = length / n; size = min(len(x), int(step) + lap); w = np.ones(size); r = np.sqrt(np.linspace(0, 1, lap)); w[:lap] = r; w[-lap:] = r[::-1]
    for i in range(n): np.add.at(out, (int(i * step) + np.arange(size)) % length, x[:size, ::-1 if i % 2 else 1] * w[:, None])
    return out
def drips(L):
    """A few drops falling far away in a cave, each with its echoes."""
    rng = np.random.default_rng(5); out = np.zeros((L, 2)); at = 4.0
    while at < L / SR - 6:
        f, side = rng.uniform(620, 980), rng.uniform(.25, .75); t = np.arange(int(.16 * SR)) / SR; d = np.sin(2 * np.pi * (f * t + f * 1.1 * t ** 2)) * np.exp(-t / .03) * np.minimum(1, t / .004)
        for i in range(9): j = int((at + i * .137 + rng.uniform(0, .05)) * SR); v = .62 ** i * (1 if i else .8); p = side if not i else rng.uniform(.15, .85); out[j:j + len(d)] += v * d[:, None] * [[1 - p, p]]
        at += rng.uniform(7, 13)
    return cut(out, 'low', 1800, 1)
def forest(L):
    """Wind in the leaves, and a bird that sings five times in the whole loop: always somewhere else, never at even distances."""
    w, b = pcm(next(RAW.glob('a-leaves.*'))), pcm(next(RAW.glob('a-wood.*'))); c = even(cut(cut(w, 'high', 180), 'low', 2600, 1)[int(3 * SR):int(13.5 * SR)], .6, 12, 2); out = round_(c / np.sqrt((c ** 2).mean()), L, 2 * SR)
    c = even(cut(cut(b, 'high', 250), 'low', 5000, 1)[int(2 * SR):int(12 * SR)], .6, 12, 2); out += .7 * round_(c / np.sqrt((c ** 2).mean()), L, 2 * SR); b = cut(cut(b, 'high', 1800), 'low', 4200, 1).mean(1)
    for part, (i, j), v, p, r in zip((.07, .26, .41, .66, .87), ((12.3, 13.7), (0, 1.5), (14, 17), (12.3, 13.7), (0, 1.5)), (1, .7, .9, .6, .8), (.25, .7, .4, .8, .35), (.92, .88, .95, .85, .94)):
        d = b[int(i * SR):int(j * SR)]; d = np.interp(np.arange(0, len(d) - 1, r), np.arange(len(d)), d); m = int(.15 * SR); e = np.minimum(1, np.minimum(np.arange(len(d)), np.arange(len(d))[::-1]) / m); d = d * e / (abs(d).max() + 1e-9) * 2.6 * v; o = int(part * L); out[o:o + len(d)] += d[:, None] * [[1 - p, p]]
        for q in (.11, .19, .31): oo = o + int(q * SR); out[oo:oo + len(d)] += .3 * (1 - q) * d[:, None] * [[p, 1 - p]]      # so it is far away
    return out
def bed(k, L):
    f = next(RAW.glob(f'a-{k}.*'), None)
    if not f or k not in BED: return None
    under, lo, hi, move = BED[k]
    if k == 'wood': return forest(L), under
    a = pcm(f); r = 2 ** (move / 12)
    if move: t = np.arange(0, len(a) - 1, r); a = np.stack([np.interp(t, np.arange(len(a)), a[:, c]) for c in range(2)], 1)
    p = np.sqrt(np.convolve((a ** 2).mean(1), np.ones(SR // 2) / (SR // 2), 'same')); ok = np.where(p > np.median(p) * .4)[0]; a = a[ok[0]:ok[-1]]     # the fades at both ends go
    a = cut(cut(a, 'high', lo), 'low', hi, 1); a = even(a, .6, 12, 2, lo); q = np.sqrt((a ** 2).mean()); a = round_(soft(a / q, 6), L, int(2.5 * SR))
    if k == 'gloam': a = a + 1.1 * drips(L)
    if k == 'cinder': c = cut(cut(pcm(next(RAW.glob('a-craft.*'))), 'high', 1200), 'low', 5500, 1); a = a + .45 * round_(soft(c / np.sqrt((c ** 2).mean()), 6), L, 2 * SR)     # embers
    return a, under
def quiet(loop):
    """Goes up where the music leaves room and down where it is full: 3 dB either way."""
    n = SR; p = (cut(loop, 'high', 150) ** 2).mean(1); c = np.cumsum(np.concatenate([[0], p[-n // 2:], p, p[:n - n // 2]])); r = np.sqrt((c[n:] - c[:-n]) / n)[:len(loop)]; return np.clip((np.median(r) / r) ** .7, db(-3), db(3))[:, None]
def one(k):
    bpm, s, n, melt = LOOP[k]; b = 60 / bpm; e = s + n * 4 * b; x = pcm(RAW / f'm-{k}.mp3'); y = cut(even(x), 'high', 42, 1); y, g = tone(y)
    S, E, X = int((s - .012) * SR), int((e - .012) * SR), int(min(melt * b, s - .1) * SR)      # a hair before the beat, so the stroke on it stays whole
    loop = y[S:E].copy(); r = np.linspace(0, 1, X)[:, None]; loop[-X:] = loop[-X:] * np.sqrt(1 - r) + y[S - X:S] * np.sqrt(r); L = len(loop); loop *= db(-20 - lufs(loop)); m = bed(k, L)
    if m: a, under = m; a = a * quiet(loop); loop = loop + a * db(-20 - under - lufs(a))
    v = soft(loop * db(LUFS - lufs(loop)), .8); v *= db(LUFS - lufs(v)); lead, tail = int(LEAD * SR), int(.4 * SR); whole = np.concatenate([v[-lead:], v, v[:tail]])
    save(whole, f'music-{k}', '80k', 32000, 'mp3'); save(whole, f'music-{k}', '44k', 48000, 'opus')
    return k, L / SR, f'{k:8}{60 / b:6.1f} bpm {n} bars {s:.2f} to {e:.2f} {L / SR:.3f} s, peak {abs(v).max():.2f}, tone {np.round(g, 1).tolist()}, mp3 {(OUT / f"music-{k}.mp3").stat().st_size // 1024} KB, opus {(OUT / f"music-{k}.opus").stat().st_size // 1024} KB'

def build(todo=()):
    todo = todo or TRACKS; f = OUT / 'loops.json'; loops = json.loads(f.read_text()) if f.exists() else {}
    with ThreadPoolExecutor(4) as p:
        for k, L, says in p.map(one, todo): loops[k] = L; print(says, flush=True)
    f.write_text('{ ' + ', '.join(f'"{k}": {loops[k]:.4f}' for k in TRACKS if k in loops) + ' }\n'); print('all opus', sum(x.stat().st_size for x in OUT.glob('*.opus')) / 1e6, 'MB')
