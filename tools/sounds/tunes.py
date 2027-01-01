import numpy as np
from .synth import *
Z = lambda s: np.zeros(int(s * SR))
def rest(x, frm, pw=1.6):
    """The end dies away from here on, slowly, so that nothing is cut off."""
    n = int(frm * SR); e = np.ones(len(x)); e[n:] = np.linspace(1, 0, len(x) - n) ** pw; return x * e
def tune(secs, notes, wet=.12, room=.8):
    """notes: (instrument sound, when, how loud)"""
    o = Z(secs)
    for y, at, v in notes: put(o, y, at, v)
    return space(o, wet, room)
H = hz
def done(): return tune(.95, [(tine(H('D4'), .95, .26, 1), 0, .8), (tine(H('A4'), .88, .3, 2), .075, .62)], .1, .5)
def undone(): return tune(.6, [(tine(H('D4'), .6, .16, 2), 0, .8), (tine(H('A3'), .5, .14, 1), .09, .4)], .06, .4)
def logged(): return tune(.5, [(tine(H('F#4'), .5, .13, 1), 0, 1)], .06, .4)
def allday(): return rest(tune(2, [(string(H('D4'), 2, .5, 1), 0, 1), (string(H('A4'), 1.8, .5, 2), .14, .8), (string(H('D5'), 1.7, .5, 3), .28, .55), (bell(H('D5'), 1.7, .45, 3), .285, .2), (string(H('D3'), 2, .6, 4), 0, .5)], .14, .9), .7)
def found0(): return tune(.8, [(tine(H('D4'), .8, .2, 1), 0, .9), (tine(H('A4'), .7, .22, 2), .1, .7)], .08, .5)
def found1(): return tune(1, [(tine(H('D4'), 1, .24, 1), 0, .8), (tine(H('F#4'), .9, .24, 2), .09, .7), (tine(H('A4'), .82, .28, 3), .18, .8), (string(H('D3'), 1, .4, 1), 0, .45), (bell(H('A4'), .82, .3, 3), .18, .25)], .1, .6)
def found2(): return tune(1.4, [(string(H('D3'), 1.4, .5, 1), 0, .6), (string(H('A3'), 1.4, .5, 5), 0, .35), (string(H('D4'), 1.4, .45, 2), .0, .8), (string(H('F#4'), 1.3, .45, 3), .09, .7), (string(H('A4'), 1.2, .45, 4), .18, .75), (bell(H('D5'), 1.1, .4, 3), .28, .42), (tine(H('D5'), 1.1, .35, 6), .28, .5), (air(1.4, .3, 250, 1600), 0, .1)], .14, .8)
def found3(): return tune(1.9, [(drum(73.4, .6), 0, .5), (brass(H('D3'), 1.6, .28, .8, .75, 1), .0, .3), (brass(H('A3'), 1.6, .3, .8, .75, 2), .02, .28), (string(H('D4'), 1.9, .55, 2), 0, .7), (string(H('F#4'), 1.8, .55, 3), .09, .62), (string(H('A4'), 1.7, .55, 4), .18, .65), (string(H('D5'), 1.6, .55, 5), .27, .6), (bell(H('F#5'), 1.5, .5, 3), .37, .32), (bell(H('D5'), 1.5, .5, 4), .37, .3), (air(1.9, .4, 250, 1800), 0, .12)], .17, 1)
def legend():
    """From B minor home to D: the chord opens like a door, and only then the horns are in full bloom."""
    n = [(drum(61.7, .7), 0, .4), (drum(73.4, .8), 1.0, .6)]
    for i, k in enumerate('B2 F#3 B3 D4 F#4 B4'.split()): n.append((string(H(k), 1.6, .7, i), i * .085, .5 - .02 * i))
    for i, k in enumerate('B2 F#3 D4'.split()): n.append((brass(H(k), 1.15, .45, .3, .7, i), .0, .24))
    for i, k in enumerate('D3 A3 D4 F#4 A4 D5'.split()): n.append((string(H(k), 2.2, .8, i + 9), 1.0 + i * .075, .55 - .02 * i))
    for i, (k, v) in enumerate([('D3', .34), ('A3', .32), ('D4', .28), ('F#4', .26)]): n.append((brass(H(k), 2.1, .3, 1.3, .95, i + 5), .97, v))
    for k, at, v in [('A5', 1.5, .2), ('F#5', 1.62, .2), ('D5', 1.42, .3)]: n.append((bell(H(k), 1.8, .6, 3), at, v))
    n.append((air(3.4, 1.05, 220, 1700, rise=2), 0, .16)); return rest(dip(tune(3.5, n, .2, 1.3), 230, -4), 1.9)
def gem():
    """A polished stone in a wooden bowl: two felt bells and a tine under them, nothing above."""
    return lp(tune(.8, [(tine(H('A4'), .8, .2, 1), 0, .5), (tine(H('D5'), .7, .2, 2), .075, .5), (bell(H('D5'), .7, .22, 2), .08, .4), (bell(H('A4'), .78, .2, 4), .01, .25)], .14, .6), 2600, 1)
def levelup():
    n = [(drum(73.4, .7), .5, .55), (drum(73.4, .5), 0, .25)]
    for k, at, s, v in [('A3', 0, .3, .28), ('D4', .235, .31, .33), ('A3', .24, .3, .18), ('F#4', .512, 2.4, .36), ('D4', .5, 2.4, .28), ('A3', .5, 2.4, .28), ('D3', .5, 2.4, .3)]: n.append((brass(H(k), s, .05 if s < 1 else .08, .09 if s < 1 else 1.6, 1.05, int(at * 9) + len(k) + ord(k[0])), at, v))
    for i, k in enumerate('D3 A3 D4 F#4 A4 D5 F#5'.split()): n.append((string(H(k), 2, .7, i), .5 + i * .07, .42))
    for k, at, v in [('A5', 1.02, .16), ('D5', .98, .26)]: n.append((bell(H(k), 1.7, .55, 3), at, v))
    n.append((air(2.6, .55, 220, 1500), 0, .1)); return rest(dip(tune(3, n, .18, 1.2), 240, -3), 1.3)
def victory():
    """A short call of hunting horns: da, da-da, DAA, and the whole company answers."""
    n = []; q = .19
    def chord(at, s, ks, v, out=.08, rise=.04, br=1.15): n.extend((brass(H(k), s, rise, out, br, int(at * 50) + i), at, v * (1 - .1 * i)) for i, k in enumerate(ks))
    chord(0, q * 1.9, ['D4', 'A3', 'F#3'], .34); chord(q * 2, q * .95, ['D4', 'A3'], .3); chord(q * 3, q * .95, ['E4', 'B3'], .32); chord(q * 4, q * 2.9, ['F#4', 'D4', 'A3', 'D3'], .36, .12)
    chord(q * 7, q * .95, ['E4', 'B3', 'E3'], .32); chord(q * 8, 2.1, ['A4', 'F#4', 'D4', 'A3', 'D3'], .34, 1.5, .07)
    for at, v in [(0, .5), (q * 4, .55), (q * 8, .7)]: n.append((drum(73.4, .7), at, v))
    for i, k in enumerate('D3 A3 D4 F#4 A4 D5'.split()): n.append((string(H(k), 2, .7, i), q * 8 + i * .06, .4))
    n.append((bell(H('D5'), 1.8, .6, 3), q * 8 + .42, .2)); return rest(dip(tune(3.7, n, .18, 1.3), 240, -4), 2.2)
def surge():
    n = [(lp(air(2, 1.0, 180, 1100, rise=2.4), 2200), 0, .2), (drum(73.4, .8), .95, .6)]
    for i, (k, v) in enumerate([('D3', .34), ('A3', .32), ('D4', .26)]): n.append((brass(H(k), 1.95, .95, .9, .95, i), 0, v))
    for i, k in enumerate('D3 E3 F#3 A3 B3 D4 E4 F#4 A4 B4 D5'.split()): n.append((string(H(k), 1.2, .35, i), .22 + .075 * i - .0012 * i * i, .12 + .025 * i))
    return rest(tune(2, n, .18, 1), 1.0)
def deny(): return tune(.34, [(up(wood(146.8, .2, .032, 1, .3, 700), 4), 0, 1), (up(wood(123.5, .2, .036, 2, .3, 700), 4), .125, .85)], .0, .3)
def wood(f, secs, fall, seed=1, touch=.5, bright=900):
    """A damped block of wood: its three first bends, and the touch."""
    return up(partials(f, secs, [(1, .8, fall), (2.3, .8, fall * .6), (4.1, .42, fall * .35), (6.3, .15, fall * .2)], 1.5) + felt(secs, bright, seed, touch), 1)
def tap(i): return wood([205, 214, 197, 221][i], .11, .013, [10, 12, 13, 15][i], 1.1, 1100)
def press(i): return tune(.16, [(wood([165, 172, 158][i], .15, .02, 20 + i, .9, 900), 0, 1), (wood([290, 300, 281][i], .1, .012, 30 + i, .5, 1400), .028, .3)], 0)
ALL = dict(done=done, undone=undone, logged=logged, allday=allday, deny=deny, gem=gem, levelup=levelup, victory=victory, surge=surge, legend=legend, **{f'found-{i}': f for i, f in enumerate([found0, found1, found2, found3])})
