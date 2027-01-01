"""The rewards family: buttons, habits, chests, finds, professions. Same shape as tools/sound.py.

New options: shelf=(hz, dB) turns down everything above a place gently (a cut-off sounds dull, a shelf sounds soft), and
dip=(hz, dB, octaves) takes a little out around one place, sheen is explained below. Raw files that begin with old- are the first recordings (sound/raw in the project's files). A name may have takes from several files:
then the file is None and each take is (file, from, to).
"""
import numpy as np, sound as S
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from .synth import *
from . import tunes
def shelf(x, hz, gain):
    """Everything above hz comes down (or up) by gain dB, over about an octave, without moving anything in time."""
    q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * 10 ** (gain / 20 / (1 + (hz / np.maximum(q, 1)) ** 4)), len(x))
def finish(x, level, low=60, high=None, body=0, shelf_=None, dip_=None):
    if shelf_: x = shelf(x, *shelf_)
    if dip_: x = dip(x, *dip_)
    return limit(S.finish(x, level, low=low, high=high, body=body), level + 14)
def limit(x, top):
    """A knock may stand 14 dB above how loud it feels and no more: the gain steps back a few milliseconds early and comes up slowly, so nothing bites. Then back to the level."""
    want = S.loud(x); t = S.db(top)
    for _ in range(3):
        g = np.minimum(1, t / np.maximum(maximum_filter1d(abs(x), int(.006 * SR)), 1e-9)); g = uniform_filter1d(g, int(.006 * SR)); x = x * g; x = x * want / S.loud(x)
    return x

def part(x, a, b): p = np.abs(np.fft.rfft(x)) ** 2; q = np.fft.rfftfreq(len(x), 1 / SR); return p[(q >= a) & (q < b)].sum()
def start(x): e = np.convolve(abs(x), np.ones(66) / 66, 'same'); return int(np.argmax(e > e.max() * .3))
def sheen(y, x, want=-14, dies=.07, above=1100):
    """The new recordings have the weight, the old ones the detail a phone needs, but far too much of it and ringing. So the top of an old take goes over a new one:
    lined up at the blow, gone in `dies` seconds (the ring is what gets on people's nerves), and as loud as makes 2 to 8 kHz `want` dB of the whole."""
    o = np.zeros(len(y)); x = shelf(hp(x, above), 4200, -7); n = start(y) - start(x); x = x[max(0, -n):]; n = max(0, n); x = x[:len(o) - n]; o[n:n + len(x)] = x * np.exp(-np.maximum(0, np.arange(len(x)) / SR - .02) / dies)
    lack = S.db(want) ** 2 * part(y, 0, SR / 2) - part(y, 2000, 8000); return y if lack <= 0 else y + o * np.sqrt(lack / part(o, 2000, 8000))
# A new option, sheen=(file, [(from, to), ...], want, dies): see above, one take for each.
EFFECTS = {
    'page': ('page', -30, [(6.95, 7.33), (2.72, 3.1), (4.8, 5.18)], dict(low=250, high=8000, out=.16, shelf=(3000, -3))),
    'chest-drop': ('chest-drop', -17, [(.05, .78), (2.42, 3.1), (4.7, 5.46)], dict(low=75, body=.2, out=.2, dip=(150, -3), sheen=('old-c-drop', [(.28, 1.2), (3.15, 4), (5.27, 6.05)], -15, .22))),
    'chest-shake': (None, -21, [('chest-shake-a', .15, .59), ('chest-shake-a', 2.34, 2.78), ('chest-shake-a', 4.85, 5.29), ('chest-shake-b', 2.66, 3.1), ('chest-shake-b', 6.79, 7.23)], dict(out=.16, body=.1, low=90, sheen=('old-c-strain', [(.3, .72), (1.2, 1.6), (1.75, 2.15), (2.3, 2.72), (2.5, 2.93)], -19, .3), shelf=(1800, -3))),
    'equip': (None, -23, [('equip-b', .97, 1.36), ('equip-b', 2.79, 3.22), ('equip-b', 4.96, 5.32)], dict(out=.08, low=110, sheen=('old-equip', [(.53, .9), (4.57, 5.1), (6.8, 7.16)], -14, .12))),
    'forge': ('forge', -22, [(.23, .63), (1.57, 1.96), (3.6, 3.96), (5.89, 6.25)], dict(out=.18, body=.15, low=80, dip=(970, -6, .25), sheen=('old-anvil', [(.16, .6), (2.2, 2.7), (4.37, 4.85), (6.49, 6.95)], -14, .035))),
    'pick': (None, -23, [('pick-a', .14, .49), ('pick-a', 6.11, 6.4), ('pick-b', 4.07, 4.4), ('pick-b', 6.07, 6.4)], dict(out=.12, shelf=(1400, -7), body=.3, low=85, dip=(870, -5, .3), sheen=('old-pick', [(.11, .6), (2.3, 2.9), (4.62, 5.14), (2.3, 2.9)], -16, .05))),
    'crumble': (None, -24, [('crumble-a', .06, .86), ('crumble-a', 2.57, 3.37), ('crumble-b', .15, .95)], dict(out=.45, low=90, sheen=('old-d-elemental', [(.6, 1.35), (4.6, 5.3), (.16, 1)], -14, .5))),
    'axe': (None, -22, [('axe-b', 5.92, 6.2), ('axe-b', 3.7, 4.0), ('axe-a', 6.12, 6.4), ('axe-b', .25, .55)], dict(out=.14, body=.2, low=85, sheen=('old-axe', [(.26, .5), (2.38, 2.68), (4.43, 4.8), (6.34, 6.75)], -14, .05))),
    'timber': ('timber-b', -19, [(.2, 2.35)], dict(out=.6, high=9000, shelf=(2400, -6), low=80, body=.2)),
    'bite': ('bite', -22, [(.03, .5)], dict(out=.15, sheen=('old-bite', [(2.72, 3.3)], -16, .12))),
    'catch': ('catch', -22, [(.1, 1.35), (3.95, 5.2)], dict(out=.6, high=9000, shelf=(2200, -3), low=110)),
}
def take(stem, a, b): x = S.pcm(S.raw(stem, 'rewards')); return x[max(0, int(a * SR)):int(b * SR)]
def level_(x): return x / S.loud(x) * .1
OLD_TAP = [(.085, .2), (1.565, 1.68), (3.075, 3.19), (4.555, 4.67)]
def tap(i):
    """The taps of before, which the judge liked every time, without their long tail."""
    return S.fade(hp(S.cut(take('old-u-tap', *OLD_TAP[i]), 'low', 5000), 170), .0015, .05)
def plant(i):
    """A hand packs the earth, and a few leaves move."""
    o = np.zeros(int(.4 * SR)); put(o, level_(take('plant-thump', *[(.735, 1.1), (2.785, 3.1), (5.815, 6.2)][i])), 0); put(o, level_(shelf(lp(take('plant-leaves', *[(.18, .53), (2.08, 2.43), (4.09, 4.4)][i]), 6000), 2600, -5)), .02, [.33, .33, .5][i]); return S.fade(o, .003, .12)
def cast(ours=True):
    """The rod swishes (recorded, its hiss taken down), then a wooden reel lets the line run and slows."""
    o = np.zeros(int(1.15 * SR)); y = S.fade(shelf(lp(take('cast', .1, .72), 4500), 1500, -9), .07, .3); put(o, level_(y), 0); at, i = .36, 0
    while at < 1.06: put(o, tunes.wood(330 + 26 * (i % 3), .06, .008, 40 + i, .5, 1500), at, .11 * np.sin(np.pi * (1.1 - at) / .76) ** .8); at += .03 + .055 * ((at - .36) / .7) ** 1.6; i += 1
    return S.fade(o, .005, .06)
def press(i):
    """The same leather, lower and with a wooden key under it."""
    n = int(.155 * SR); o = np.zeros(n); y = S.pitch(take('old-u-tap', *[(.085, .27), (1.565, 1.76), (4.555, 4.76)][i]), [.8, .84, .77][i]); w = tunes.press(i)
    put(o, level_(hp(y, 150)), 0); put(o, level_(w), max(0, start(y) - start(w)) / SR, .55); return S.fade(o, .0015, .06)
def burst():
    """The lid, then light: a warm breath with the first notes of the finds in it."""
    o = np.zeros(int(1.75 * SR)); put(o, level_(sheen(take('chest-burst', .07, 1.3), take('old-c-burst', .02, 1.9), -15, .5)), 0, 1); put(o, level_(lp(air(1.75, .22, 200, 1500, seed=8, rise=1), 2600)), 0, .38)
    for i, k in enumerate('D3 A3 D4 F#4 A4 D5'.split()): put(o, string(hz(k), 1.3, .55, i), .1 + i * .045, .05)
    put(o, drum(73.4, .7), 0, .12); return S.fade(space(o, .15, .9), .001, .5)
# name: how it is made, loudness in dB
def old(name):
    """made() of tools/sound.py as it is: the one quiet note of a habit was good."""
    return S.made()[name][0]
# The kalimba versions of done, undone, logged and allday in tunes.py are nice, but not proven nicer, so they are not used.
MADE = {**{f'tap-{i + 1}': (lambda i=i: tap(i), -30) for i in range(4)}, **{f'press-{i + 1}': (lambda i=i: press(i), -28) for i in range(3)},
    **{f'plant-{i + 1}': (lambda i=i: plant(i), -26) for i in range(3)},
    'cast': (cast, -26),
    'deny': (tunes.deny, -28), 'done': (lambda: old('done'), -27), 'undone': (lambda: old('undone'), -32), 'logged': (lambda: old('logged'), -31), 'allday': (lambda: old('allday'), -25),
    'chest-burst': (burst, -18), 'found-0': (tunes.found0, -25), 'found-1': (tunes.found1, -23.5), 'found-2': (tunes.found2, -22), 'found-3': (tunes.found3, -20.5), 'legend': (tunes.legend, -18.5),
    'gem': (tunes.gem, -25), 'levelup': (tunes.levelup, -18.5), 'victory': (tunes.victory, -18.5), 'surge': (tunes.surge, -21)}

def build():
    done = {}
    for name, (f, lv, takes, o) in EFFECTS.items():
        o = dict(o); end = o.pop('out', .06); sh = o.pop('shelf', None); dp = o.pop('dip', None); top = o.pop('sheen', None)
        for i, t in enumerate(takes):
            stem, a, b = t if f is None else (f, *t); y = take(stem, a, b)
            if top: y = sheen(y, take(top[0], *top[1][i]), *top[2:])
            y = S.fade(y, .002, end); done[name + (f'-{i + 1}' if len(takes) > 1 else '')] = S.fade(finish(y, lv, shelf_=sh, dip_=dp, **o), .0015, .03)
    for name, (fn, lv) in MADE.items(): done[name] = S.fade(finish(fn(), lv, low=70), .001, .05)
    return done
