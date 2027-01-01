"""The sounds of the hero fighting: cuts for tools/sound.py, which has the helpers and writes the files.

EFFECTS has the format of tools/sound.py (name: raw file, loudness in dB, takes, options). A take may also be (file, from, to) or
(file, from, to, pitch), when the takes of one sound come from several recordings or one is played slower.
LAYERED holds what is put together from several recordings or made here: name: (loudness in dB, function() -> [takes]).
"""
import numpy as np
from scipy.signal import sosfilt
from sound import SR, raw as file, pcm, cut, db, loud, fade, pitch, finish
rng = np.random.default_rng(11); _had = {}

def rec(f, a=0, b=None, r=1, out=.06, in_=.003):
    """A piece of a recording, faded, played at speed r."""
    if f not in _had: _had[f] = pcm(file(f, 'weapons'))
    x = fade(_had[f][int(a * SR):None if b is None else int(b * SR)], in_, out); return pitch(x, r) if r != 1 else x
def even(x, v=1): return v * x / (loud(x) + 1e-9)          # the same loudness for every layer, times v
def lay(*parts):
    """Puts layers on top of each other: (seconds to wait, sound)."""
    n = max(int(at * SR) + len(x) for at, x in parts); y = np.zeros(n)
    for at, x in parts: a = int(at * SR); y[a:a + len(x)] += x
    return y
def tone(f, secs, fall, v=1, rise=.004, bend=0):
    """One soft note. rise: how long it takes to come in, bend: how far it sinks at once."""
    t = np.arange(int(secs * SR)) / SR; y = v * np.sin(2 * np.pi * (f * t + bend * f * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / fall); n = max(1, int(rise * SR)); y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2; m = int(.02 * SR); y[-m:] *= np.linspace(1, 0, m); return y
def both(*x): return lay(*((0, i) for i in x))
def dark(x, hz, n=1): return cut(x, 'low', hz, n)

def bell(x, hz, gain, q=.8):
    """Lifts or dips the sound around one frequency."""
    A = 10 ** (gain / 40); w = 2 * np.pi * hz / SR; a = np.sin(w) / 2 / q; c = -2 * np.cos(w); return sosfilt(np.array([[1 + a * A, c, 1 - a * A, 1 + a / A, c, 1 - a / A]]) / (1 + a / A), x)
def lean(x, mud):
    """Option mud: takes this many dB out of the boxy low middle (around 260 Hz) and gives half of it back around 1300 Hz, where a phone speaker is clear."""
    return bell(bell(x, 260, -mud), 1300, mud / 2, .6)
def clear(x, more):
    """Option clear: lifts what a phone speaker can play (from 500 Hz up) by this many dB, for recordings that are all depth."""
    return x + (db(more) - 1) * cut(x, 'high', 500, 1) if more else x

EFFECTS = {
    # very often: soft, round, short
    'land': ('land-a', -31, [(.73, .86), (2.17, 2.3), (4.18, 4.32)], dict(clear=3, high=2500, body=.2)),
    # now and then: bigger
    'slam': ('slam-a', -19, [(.2, 1.3), (3.71, 4.8), (7.33, 8.45), ('slam-a', .2, 1.18, .86)], dict(mud=5, clear=5, high=7000, body=.3, out=.5)),
    'slain-3': ('slain3-a', -27, [(2.44, 3.05), (5.62, 6.23)], dict(mud=4, clear=5, high=3500, body=.15, out=.3)),
    'slain-4': ('slain4-b', -29, [(.5, 1.42), ('slain4-a', 3.25, 4.2)], dict(low=150, high=2500, out=.45, in_=.05)),
    'spell-blade': ('sp-blade', -21, [(.22, 1.04), (4.4, 5.25)], dict(clear=3, high=5000, out=.25, in_=.05)),
    'spell-earth': ('sp-earth', -21, [(.17, 1.25), (2.24, 3.3)], dict(mud=4, clear=3, high=5000, body=.2, out=.4)),
}

def breath(x, lo, hi, v):
    """Air for a swing: noise that swells and sinks with the recording x, and rises in pitch where x is loudest."""
    n = int(.03 * SR); e = np.sqrt(np.convolve(x ** 2, np.hanning(n) / n, 'same')); e = (e / e.max()) ** 1.3; w = rng.standard_normal(len(x))
    return lay((0, even(cut(cut(w, 'high', lo, 1), 'low', hi, 2) * e, v)), (0, even(cut(cut(w[::-1], 'high', hi * .8, 1), 'low', hi * 1.7, 2) * e ** 3, v * .5)))
def swing():
    """Cloth and air: the recording for the weight, a soft breath of air for what a phone can play."""
    out = []
    for i, (a, b) in enumerate([(.3, .58), (1.53, 1.78), (2.9, 3.16), (4.27, 4.55), (5.66, 5.97), (7.12, 7.41)]):
        x = rec('swing-b', a, b, (1, 1.05, .95, 1, 1.1, .92)[i], .09, .03); out.append(lay((0, even(x, .75)), (0, breath(x, (420, 500, 380, 460, 540, 400)[i], (1100, 1300, 1000, 1200, 1400, 950)[i], .8))))
    return out
def hit():
    """Wood for the tok, the old blow with its wet top taken off for the meat."""
    W = [(.095, .3), (1.575, 1.78), (3.04, 3.22), (4.445, 4.64), (5.775, 6), (7.29, 7.5)]; M = [(1, 1.2), (2, 2.2), (5, 5.22), (6, 6.22), (8, 8.2), (9, 9.22)]
    return [lay((0, even(rec('hit-b', *w, 1.1), .8)), (.003, even(dark(rec('hit1', *m, .95, .08), 2600, 2), .6))) for w, m in zip(W, M)]
def thump():
    """The dummy, a little less deep, with the leather of the old blow on it."""
    T = [('thump-b', .135, .45), ('thump-b', 2.52, 2.82), ('thump-b', 4.78, 5.08), ('thump-b', 6.5, 6.8), ('thump-a', 1.67, 1.97)]; M = [(2, 2.2), (6, 6.22), (1, 1.2), (9, 9.22), (5, 5.22)]
    return [lay((0, even(rec(*t, 1.08, .12), .9)), (.004, even(dark(rec('hit1', *m, .7, .08), 1400, 2), .5))) for t, m in zip(T, M)]
def bow():
    """The old bow's string, darker and shorter, over the knock of the new one."""
    S = [(.255, .53), (2.66, 2.94), (5.06, 5.34), (7.52, 7.8), (2.66, 2.94)]; K = [(.165, .45), (1.68, 1.9), (2.9, 3.16), (4.24, 4.54), (5.68, 5.97)]
    return [lay((0, even(dark(rec('bow', *a, (1, 1, .95, .97, .88)[i], .12), 2600), .8)), (0, even(rec('bow-a', *b, 1, .1), .55))) for i, (a, b) in enumerate(zip(S, K))]
def arrow():
    """A dull landing with a little wood in it."""
    O = [(3, 3.2), (4, 4.18), (7, 7.2), (3, 3.2), (4, 4.18)]; A = [('arrow-a', .445, .6), ('arrow-a', 2.595, 2.78), ('arrow-a', 4.725, 4.88), ('arrow-b', .17, .36), ('arrow-b', 4.29, 4.56)]
    return [lay((0, even(rec(*a, 1.1), .8)), (0, even(dark(rec('hit1', *o, (1.5, 1.45, 1.55, 1.3, 1.25)[i], .08), 1900, 2), .5))) for i, (o, a) in enumerate(zip(O, A))]
def bolt():
    """A puff of warm air with a hollow body that sinks a little: a whoomp, no note to hear and no fizz."""
    B = [('bolt-a', .19, .53), ('bolt-a', 2.53, 2.88), ('bolt-a', 4.76, 5.1), ('bolt-a', 6.58, 6.93), ('bolt-b', 2.3, 2.65)]; out = []
    for i, b in enumerate(B):
        x = dark(rec(*b, .95, .18, .02), 1400, 2); g = (196, 175, 185, 165, 208)[i]; out.append(lay((0, even(x)), (0, breath(x, (300, 340, 280, 320, 360)[i], (750, 850, 700, 800, 900)[i], .6)), (.01, even(both(tone(g, .28, .06, 1, .025, 3), tone(g * 1.5, .2, .04, .4, .025, 3)), .25))))
    return out
def block():
    """Oak: the new knock for the hollow, the old one for the plank."""
    return [lay((0, even(rec('block-a', *a, 1, .1), .7)), (.002, even(dark(rec('block', *o, 1, .1), 2500), .7))) for a, o in zip([(1.53, 1.8), (4.36, 4.62), (7.28, 7.54)], [(.09, .36), (1.83, 2.08), (6.55, 6.8)])]
def crit():
    """The blow of blows: the crunch with its edge taken off, a knock of wood and a deep punch under it."""
    C = [('crit-a', .13, .78), ('crit-a', 2.15, 2.8), ('crit-a', 6.14, 6.8), ('crit-b', 2.2, 2.85)]; T = [(.135, .47), (2.52, 2.86), (4.78, 5.1), (6.5, 6.84)]; W = [(.095, .3), (1.575, 1.78), (5.775, 6), (7.29, 7.5)]
    return [lay((0, even(dark(rec(*c, .95, .3), 2800), .9)), (0, even(rec('thump-b', *t, .85, .12), .6)), (.002, even(rec('hit-b', *w, .8), .5))) for c, t, w in zip(C, T, W)]
def hurt():
    """Armour with a padded body under it, the rattle taken off."""
    return [lay((0, even(dark(rec('hurt-a', *a, .8, .09), 750, 2), .55)), (0, even(rec('thump-b', *t, 1.25, .1), .85))) for a, t in zip([(.18, .38), (1.51, 1.7), (2.92, 3.12), (7.26, 7.46)], [(.135, .42), (2.52, 2.8), (4.78, 5.05), (6.5, 6.78)])]

def parry():
    """The bite of real steel, slowed to less than half, over a dull knock: it ends before it can ring."""
    steel = [(0, .085, .5), (0, .09, .44), (.004, .08, .4), (0, .085, .47)]; knock = [(.095, .36), (1.555, 1.8), (2.9, 3.15), (7.19, 7.4)]; out = []
    for i, ((a, b, r), (c, d)) in enumerate(zip(steel, knock)):
        s = dark(cut(rec('parry-e2' if i % 2 else 'parry-e1', a, b, r, .07, .001), 'high', 400), 1900, 2); out.append(lay((0, even(rec('parry-a', c, d, 1.2, .08), .9)), (.002, even(s, .38))))
    return out
def coin():
    """A few coins in a purse: real coins at a third of their speed, each with a low note of its own, and the pat of the leather."""
    bits = [('coin-e1', .005, .07), ('coin-e1', .095, .15), ('coin-e2', .085, .14), ('coin-e2', .165, .22), ('coin-e3', .125, .18)]; out = []
    for i in range(5):
        parts = [(0, even(dark(rec('hit-b', 3.04, 3.16, .9), 700), .45))]; at = .004
        for k in range(3 + i % 2):
            f, a, b = bits[(i * 2 + k) % 5]; n = 980 * 1.12 ** ((i + 3 * k) % 5) * rng.uniform(.98, 1.02); v = (1, .7, .8, .5)[k]
            c = dark(cut(rec(f, a, b, .3 + .02 * k, .04, .001), 'high', 600), 2600, 2); parts += [(at, even(dark(c, 2000), .45 * v)), (at, even(both(tone(n, .16, .035), tone(n * 1.52, .12, .025, .55), tone(n * 2.3, .08, .014, .25)), .26 * v))]; at += rng.uniform(.045, .075)
        out.append(lay(*parts))
    return out
def sparkle(notes, at, gap, v, fall=.08): return [(at + i * gap, both(tone(f, .4, fall, v * (1 - .12 * i), .008), tone(f * 2.01, .2, fall * .5, v * .2, .008))) for i, f in enumerate(notes)]
def boom():
    """A soft puff with a body a phone can play, and two or three quiet notes after it."""
    cuts = [('boom-a', .135, .5), ('boom-a', 2.13, 2.5), ('boom-a', 4.13, 4.5), ('boom-a', 6.2, 6.58), ('bolt-b', .2, .55)]; tunes = [(587, 880), (659, 988), (523, 784, 1047), (587, 784), (523, 698)]; out = []
    for i, ((f, a, b), t) in enumerate(zip(cuts, tunes)):
        x = dark(rec(f, a, b, .95, .2, .025), 1600, 2); g = (233, 208, 247, 220, 196)[i]
        out.append(lay((0, even(x)), (0, even(both(tone(g, .34, .08, 1, .025, 0), tone(g * 2, .2, .045, .4, .006, 2)), .8)), *sparkle(t, .06, .06, .12)))
    return out
def slain1():
    """Small dry shards: fired clay, slowed, with a light crack under it."""
    e = lambda f, a, b, r: dark(rec(f, a, b, r, .05, .002), 3000, 2)
    return [lay((0, even(rec('hit-b', 7.29, 7.42, 1.5), .5)), (.01, even(e('slain1-e1', .425, .52, .5), .6)), (.13, even(e('slain1-e1', .31, .42, .5), .35)), (.3, even(e('slain1-e1', .585, .66, .5), .25))),
            lay((0, even(rec('hit-b', 4.445, 4.58, 1.4), .5)), (.005, even(e('slain1-e2', .475, .56, .45), .6)), (.15, even(e('slain1-e2', .2, .35, .5), .3)))]
def slain2():
    """Light blades fly out: the swings, faster and one after another, each softer."""
    T = [(1.53, 1.78), (2.9, 3.16), (4.27, 4.55), (5.66, 5.97)]; w = lambda i, r, v: cut(even(rec('swing-b', *T[i], r, .08), v), 'high', 300, 1)
    return [lay((0, w(0, 1.3, 1)), (.07, w(1, 1.45, .8)), (.14, w(2, 1.6, .6)), (.21, w(3, 1.75, .4))), lay((0, w(2, 1.25, 1)), (.08, w(0, 1.45, .75)), (.15, w(3, 1.6, .6)), (.22, w(1, 1.8, .4)))]
def slain5():
    """A pillar of light: a deep bloom under a few mellow bells in a warm chord, none above 2 kHz."""
    out = []
    for (a, b), ch in (((.11, 1.05), (294, 440, 587, 880, 1175)), ((1.8, 2.75), (294, 370, 587, 740, 1175))):
        bells = [(.02 + i * .045, tone(f, .85 - i * .045, .3 - i * .03, (.5, .42, .34, .2, .12)[i], .012) + tone(f * 1.003, .85 - i * .045, .3 - i * .03, (.5, .42, .34, .2, .12)[i] * .6, .02)) for i, f in enumerate(ch)]
        out.append(lay((0, even(dark(rec('slain5-b', a, b, 1, .5), 1200), .9)), (0, even(lay(*bells), .6))))
    return out
def wind():
    """A gust: the sail for the weight, and two breaths of air that pass one after the other."""
    out = []
    for (a, b), (c, d) in (((.42, 1.35), (.22, 1.04)), ((3.5, 4.45), (4.4, 5.25))):
        x = rec('sp-wind', a, b, 1, .5, .05); y = rec('sp-blade', c, d, .9, .4, .05); out.append(lay((0, even(x, .8)), (0, breath(y, 280, 700, .7)), (.12, breath(y, 450, 1200, .4))))
    return out
def fire():
    """One deep flame and one airy one together: a whoomph with a body."""
    air = lambda a, b, r: dark(rec('bolt-b', a, b, r, .3, .01), 1800, 1)
    return [lay((0, even(rec('sp-fire-e', .09, 1, 1, .4, .01))), (.02, even(air(.2, .72, .7), .45))), lay((0, even(rec('sp-fire-e', .09, 1, .85, .4, .01))), (.03, even(air(4.55, 5.1, .75), .5)))]
def frost():
    """Ice that gives way: the crack, with a deep knock under it and no glass."""
    i = lambda a, b, r=1: dark(rec('sp-frost', a, b, r, .25), 2800, 2)
    return [lay((0, even(rec('hit-b', 5.775, 6, .8), .9)), (0, even(i(2.6, 3.05, .8)))), lay((0, even(rec('hit-b', .095, .3, .75), .9)), (0, even(i(6.58, 7.12, .85))))]
def storm():
    """A short clap with its corner rounded off, and the roll after it."""
    return [lay((0, even(rec('sp-storm-e', .03, 1.05, 1, .4, .012))), (0, even(dark(rec('sp-storm', 4.2, 4.75, 1, .4), 1800), .5))), lay((0, even(rec('sp-storm-e', .03, 1, .87, .4, .012))), (0, even(dark(rec('sp-storm', .14, .7, 1, .4), 1800), .6)))]
def arcane():
    """A deep drum and a great soft gong: a fifth, each partial with its own fall, throbbing slowly. Nothing in it slides or opens like a mouth."""
    out = []
    for g, tail in ((147, (2.0, 3.0)), (131, (5.9, 6.85))):
        t = np.arange(int(1.1 * SR)) / SR; gong = sum(v * np.sin(2 * np.pi * g * m * t * (1 + d) + 5 * m) * np.exp(-t / f) for m, v, f in ((1, .8, .45), (1.5, .6, .4), (2.02, .7, .34), (3.01, .55, .26), (4.17, .35, .18), (5.43, .22, .12), (6.8, .12, .08)) for d in (-.004, .004)) * np.minimum(1, t / .03) * (.8 + .2 * np.cos(2 * np.pi * 3.2 * t)); gong[-4410:] *= np.linspace(1, 0, 4410)
        out.append(lay((0, even(rec('thump-b', .135, .45, .85, .15), .6)), (0, even(gong)), (.05, even(rec('sp-arcane', *tail, 1, .5, .05), .3))))
    return out
def volley():
    """Arrows rush past and land, one just after the other."""
    A = [('arrow-a', .445, .6), ('arrow-a', 2.595, 2.78), ('arrow-a', 4.725, 4.88), ('arrow-b', .17, .36), ('arrow-b', 4.29, 4.56)]; out = []
    for times, k, sw in (((0, .09, .15, .26, .33, .47), 0, (1.53, 1.78)), ((0, .06, .17, .22, .36, .43), 2, (4.27, 4.55))):
        out.append(lay((0, even(cut(rec('swing-b', *sw, 1.3, .08), 'high', 250, 1), .4)), (.14, even(cut(rec('swing-b', 2.9, 3.16, 1.5, .08), 'high', 250, 1), .3)), *[(t, even(rec(*A[(i + k) % 5], (1, 1.15, .9, 1.25, 1.05, .95)[i]), (1, .75, .85, .6, .7, .5)[i])) for i, t in enumerate(times)]))
    return out

LAYERED = {
    'crit': (-19, crit, dict(mud=7, low=75, high=3800, body=.1)),
    'swing': (-31, swing, dict(low=150, high=3500)), 'hit': (-23, hit, dict(mud=7, low=80, high=3500)), 'thump': (-22, thump, dict(mud=6, low=90, high=3000)), 'bow': (-26, bow, dict(low=100, high=3800)),
    'arrow': (-25, arrow, dict(mud=7, low=90, high=3500)), 'bolt': (-27, bolt, dict(mud=8, low=110, high=2200)), 'block': (-23, block, dict(mud=4, low=90, high=3500)), 'hurt': (-24, hurt, dict(mud=5, low=90, high=2200)),
    'boom': (-24, boom, dict(low=130, mud=7, clear=4, high=2500)), 'parry': (-26, parry, dict(high=3000, low=100)), 'coin': (-31, coin, dict(high=3200, low=150)),
    'slain-1': (-29, slain1, dict(high=2400, low=150)), 'slain-2': (-31, slain2, dict(low=200, high=3000)), 'slain-5': (-27, slain5, dict(low=110, mud=5, clear=9, high=3000, body=.15)),
    'spell-wind': (-23, wind, dict(mud=4, low=120, high=2600)), 'spell-fire': (-22, fire, dict(mud=7, clear=7, high=3500, body=.3)), 'spell-frost': (-22, frost, dict(high=2100)), 'spell-storm': (-21, storm, dict(low=100, mud=8, clear=7, high=2200, body=.2)), 'spell-arcane': (-23, arcane, dict(low=120,  high=2500, body=.15)), 'spell-volley': (-23, volley, dict(mud=6, clear=9, high=4500, body=.15)),
}

def build():
    """Every take, finished, by name and number."""
    done = {}
    def put(name, i, x, level, out, in_, o): x = lean(clear(x, o.pop('clear', 0)), o.pop('mud', 0)); y = finish(x, level, **o); y -= y.mean(); done[f'{name}-{i + 1}'] = fade(y, in_, out)
    for name, (f, level, takes, o) in EFFECTS.items():
        o = dict(o); out, in_ = o.pop('out', .06), o.pop('in_', .002)
        for i, t in enumerate(takes):
            g, a, b, *r = t if isinstance(t[0], str) else (f, *t); put(name, i, rec(g, a, b, r[0] if r else 1, out, in_), level, .02, .001, dict(o))
    for name, (level, make, o) in LAYERED.items():
        for i, x in enumerate(make()): put(name, i, x, level, .04, .001, dict(o))
    return done

