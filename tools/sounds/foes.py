"""Foes: small deaths, boss roars, the fall of a boss, the gate.

EFFECTS has the format of tools/sound.py, with two differences: a take may name its own recording, (from, to, 'stem'), and the options
go to finish() below, which is the one of tools/sound.py plus tilt, mid and press. Starts are a few ms before the first sound."""
import numpy as np
from sound import SR, raw, pcm, cut, db, loud, soft, fade, pitch as repitch
from scipy.signal import butter, sosfiltfilt
from scipy.ndimage import uniform_filter1d, maximum_filter1d

def band(x, a, b, n=1): return sosfiltfilt(butter(n, [a, b], 'band', fs=SR, output='sos'), x)
def press(x, by, win=.02):
    """Evens a recording out: by 0 leaves it, by 1 makes every moment equally loud. Tames a hard knock in front of a soft body."""
    e = np.sqrt(np.maximum(0, uniform_filter1d(x ** 2, int(win * SR))) + 1e-12); return x * (np.maximum(e, e.max() * .05) / e.max()) ** -by
def tame(x, crest):
    """Holds every peak to crest dB over the loudest tenth of a second: the knock in front stays, but it no longer pricks. Turns down, never clips."""
    top = loud(x) * db(crest); n = int(.003 * SR); g = np.minimum(1, top / (maximum_filter1d(abs(x), 2 * n) + 1e-9)); return x * uniform_filter1d(g, n)
def finish(x, level, low=60, high=None, body=0, tilt=0, mid=0, squash=0, crest=11):
    """low, high, body: as in tools/sound.py. tilt: dB taken off below 150 Hz, which a phone cannot play and headphones play too much.
    mid: dB added around 300 to 900 Hz, where a phone speaks. squash, crest: see press() and tame()."""
    x = cut(x, 'high', low)
    if tilt: x = x - (1 - db(-tilt)) * cut(x, 'low', 150, 1)
    if mid: x = x + (db(mid) - 1) * band(x, 300, 900)
    if squash: x = press(x, squash)
    if body: deep = cut(x, 'low', 220); x = x + body * cut(np.tanh(deep / (abs(deep).max() + 1e-9) * 4), 'high', 180) * abs(x).max()
    if high: x = cut(x, 'low', high)
    for _ in range(3): x = tame(x, crest)
    return soft(x * db(level) / loud(x))

# name: (recording, loudness, takes, options). out: length of the fade, in: of the start, pitch: below 1 is deeper and longer.
# under: a second, softer recording below the first: (stem, where it starts for each take, dB against the first, pitch, highest Hz).
BOSS = dict(low=60, high=4500, tilt=14, mid=9, body=.15, squash=.25, crest=9)
SOFT = {'in': .008}
EFFECTS = {
    # a body of fur lands, and a little air goes with it
    'die-wolf': ('f-wolf-b', -24, [(.385, .83), (3.99, 4.43), (6.85, 7.3), (1.82, 2.26, 'f-wolf-a')], dict(low=100, high=2400, tilt=10, mid=5, out=.2, crest=10, under=('f-ghost-c', [2.36, 4.52, 6.82, .31], -7, 1, 1500), **SOFT)),
    # a hollow husk is pressed flat; the crack of the shell, pitched down, is only a garnish on it
    'die-spider': ('f-spider-c', -26, [(.33, .80), (2.34, 2.81), (4.40, 4.87), (6.43, 6.90)], dict(low=110, high=1700, pitch=.95, tilt=8, mid=5, out=.2, crest=9, under=('f-spider-a', [2.33, 4.40, 6.76, .15], -5, .6, 1500), **SOFT)),
    'die-bat': ('f-bat-c', -25, [(1.44, 1.86), (2.79, 3.32), (5.84, 6.26), (7.23, 7.67)], dict(low=120, high=2200, pitch=.92, tilt=6, mid=2, out=.16, crest=9, **SOFT)),
    # cloth and moved air, no note in it: every try with a note sounded like somebody sighing
    'die-ghost': ('f-ghost-c', -26, [(.20, .76), (2.25, 2.82), (4.39, 4.94), (6.70, 7.27)], dict(low=110, high=1700, pitch=1, mid=3, tilt=4, out=.2, crest=10, **{'in': .05})),
    'die-skeleton': ('f-skeleton-b', -25, [(6.39, 6.87), (4.85, 5.33), (2.46, 2.94), (.60, 1.02)], dict(low=140, high=2000, pitch=.86, out=.25, squash=.1, crest=9, under=('f-wolf-b', [3.99, .385, 6.85, 3.99], -4, 1, 800), **SOFT)),
    # big stones knock together, on the soft ground of the first recording
    'die-elemental': ('f-elemental-c', -23, [(1.045, 1.50), (1.465, 1.92), (5.00, 5.46), (5.925, 6.38)], dict(low=100, high=2000, pitch=.86, tilt=8, mid=3, out=.25, crest=9, squash=.1, under=('f-elemental-a', [.12, 3.36, 5.41, .12], -3, .9, 800), **SOFT)),
    'die-ogre': ('f-ogre-a', -22, [(.32, .88), (2.18, 2.72), (4.11, 4.65), (6.06, 6.62)], dict(low=80, high=1600, tilt=9, mid=6, body=.12, out=.25, crest=9, **SOFT)),
    # a stuffed saddle lands; the armour is only a dull clatter below it
    'die-soldier': ('f-soldier-c', -23, [(.12, .62), (2.64, 3.14), (3.89, 4.37), (6.67, 7.17)], dict(low=100, high=2600, tilt=4, mid=2, out=.2, crest=9, under=('f-soldier-a', [.20, 2.20, 4.15, 6.11], -4, .85, 1100), **SOFT)),
    'roar-0': ('r-wood2', -14, [(.05, 2.85)], dict(BOSS, out=.7, **{'in': .2})),
    'roar-1': ('r-tide2', -14, [(.05, 2.85)], dict(BOSS, out=.6, **{'in': .12})),
    'roar-2': ('r-dust2', -14, [(.15, 2.90)], dict(BOSS, low=80, tilt=20, out=.7, **{'in': .1})),
    'roar-3': ('r-gloam2', -15, [(0, 2.75)], dict(BOSS, low=80, tilt=20, squash=.35, out=.9, **{'in': .35})),
    'roar-4': ('r-frost2', -14, [(.05, 2.85)], dict(BOSS, high=3000, out=.7, **{'in': .2})),
    'roar-5': ('r-cinder2', -14, [(.05, 2.85)], dict(BOSS, out=.7, **{'in': .2})),
    'roar-6': ('r-eclipse2', -14, [(.05, 2.34)], dict(BOSS, low=50, tilt=8, mid=5, high=2500, pitch=.82, squash=.15, out=.9, **{'in': .2})),
    'gate': ('gate2', -20, [(0, 1.85)], dict(low=90, high=4000, tilt=5, crest=10, out=.6, **{'in': .12})),
}
def fell():
    """A colossus topples: one deep impact (the heavy body of the ogres at half speed), the recording as debris that settles, so it is
    a blow with a tail and not one long roar, and a low fifth under it that swells in and rings out: the hint of a victory."""
    n = int(3.05 * SR); t = np.arange(n) / SR; fit = lambda y: np.pad(y, (0, n))[:n]; one = lambda y: y / loud(y)
    blow = pcm(raw('f-ogre-a', 'foes'))[int(.33 * SR):int(.95 * SR)]; blow = repitch(blow, .55); blow = one(finish(fade(blow, .004, .4), 0, low=45, tilt=6, mid=8, body=.3, crest=9))
    rubble = one(finish(pcm(raw('bossfall2', 'foes'))[int(.03 * SR):], 0, low=70, high=3800, tilt=14, mid=6, crest=10))
    rubble = fit(rubble) * (.25 + .75 * np.clip(t / .12, 0, 1)) * np.exp(-np.maximum(0, t - .3) / 1)
    ring = sum(v * np.sin(2 * np.pi * f * t * (1 + d) + i) for i, (f, v) in enumerate([(73.4, .8), (110, 1), (146.8, .9), (220, .55), (293.7, .28), (440, .1)]) for d in (-.0012, .0012))
    ring = one(ring * np.clip(t / .35, 0, 1) ** 1.5 * np.exp(-np.maximum(0, t - .5) / 1))
    return {'fell': (fade(fit(blow) * 1.25 + rubble * .8 + ring * .5, .003, .6), -13, dict(low=45, crest=10))}
MADE = {'fell': fell}

def build(only=None):
    out = {}
    for name, (stem, level, takes, o) in EFFECTS.items():
        o = dict(o); r = o.pop('pitch', 1); end = o.pop('out', .06); a_ = o.pop('in', .003); under = o.pop('under', None)
        for i, (a, b, *other) in enumerate(takes):
            x = pcm(raw((other or [stem])[0], 'foes')); y = x[max(0, int(a * SR)):int(b * SR)]
            if r != 1: y = repitch(y, r)
            if under:
                stem2, at, v, r2, top = under; z = pcm(raw(stem2, 'foes')); z = cut(repitch(z[int(at[i] * SR):int(at[i] * SR) + int(len(y) * r2) + 2], r2), 'low', top); z = cut(np.pad(z, (0, len(y)))[:len(y)], 'high', 90)
                y = cut(y, 'high', o.get('low', 60)); y = y / loud(y) + z * db(v) / loud(z)
            y = finish(y, level, **o); y = fade(y, a_, end); y = fade(y * db(level) / loud(y), .002, .02); out[name + (f'-{i + 1}' if len(takes) > 1 else '')] = soft(y)
    for f in MADE.values():
        for name, (x, level, o) in f().items(): out[name] = fade(finish(x, level, **o), .002, .05)
    return out
