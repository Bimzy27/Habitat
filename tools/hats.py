"""How every helmet sits on every head: python3 tools/hats.py [figure ...]
Helmets are painted round one plain head, and the peoples' skulls differ. For each pair this looks for the place and the size
at which the helmet closes round the face: no dark gap beside it, no skull past the rim, the eyes free. It writes
src/game/art/hats.json, [x, y, wide, high] in units of the head. Run it after a new helmet or a new head, then look at `npm run art -- fit --of helms`."""
import json, re, sys, collections
import numpy as np
from PIL import Image
A = 'src/game/art/'; T = json.load(open(A + 'pieces.json')); P = 'src/assets/pieces/'; OUT = A + 'hats.json'
HEADS = [k[:-5] for k in T if k.endswith('-bald')]
# The trolls' faces are longer than the one helmets were painted for: a helmet grows down with them, or it sits up there like a cap and the jaw hangs out.
LONG = {'troll': (0, 2, 1.1, 1.25), 'troll2': (0, 1, 1.05, 1.13)}
OPEN = {'icecrown', 'wizard', 'crown', 'rotcap'}
gear = open(A + 'gear.js').read(); HATS = [w.split(':')[0] for w in re.search(r"head: '([^']+)'", gear)[1].split()]; HATS = [h for h in HATS if h in T]
Z = 2; X0, Y0, X1, Y1 = -42, -50, 46, 34; W, H = (X1 - X0) * Z, (Y1 - Y0) * Z
gx, gy = np.meshgrid((np.arange(W) + .5) / Z + X0, (np.arange(H) + .5) / Z + Y0)
def alpha(n): return np.asarray(Image.open(P + n + '.webp').convert('RGBA'))[..., 3] > 120
def lay(a, t, f=(0, 0, 1, 1)):
    """The mask a of a piece, moved and stretched, on the common grid."""
    x, y, sx, sy = f; u = ((gx - x) / sx - t['x']) / t['w'] * a.shape[1]; v = ((gy - y) / sy - t['y']) / t['h'] * a.shape[0]
    ok = (u >= 0) & (v >= 0) & (u < a.shape[1]) & (v < a.shape[0]); return ok & a[np.clip(v, 0, a.shape[0] - 1).astype(int), np.clip(u, 0, a.shape[1] - 1).astype(int)]
def hole(a, t):
    """Where the face looks out: what has helmet above it and on both sides, or is closed all round."""
    h, w = a.shape; above = np.logical_or.accumulate(a, 0); l = np.logical_or.accumulate(a, 1); r = np.logical_or.accumulate(a[:, ::-1], 1)[:, ::-1]
    X = t['x'] + np.arange(w) / w * t['w']; Y = t['y'] + np.arange(h) / h * t['h']
    return ~a & above & l & r & (X > -13)[None] & ((Y > -16) & (Y < 15))[:, None]
def full(a): # the outline of a helmet, holes filled from above and the sides
    return np.logical_or.accumulate(a, 0) & np.logical_or.accumulate(a, 1) & np.logical_or.accumulate(a[:, ::-1], 1)[:, ::-1] | a
def search(cost, at, steps):
    at = list(at); best = cost(at)
    for s in steps:
        go = True
        while go:
            go = False
            for i in range(4):
                for d in (-1, 1):
                    q = at[:]; q[i] += d * s * (1 if i < 2 else .03); c = cost(q)
                    if c < best - 1e-9: best, at, go = c, q, True
    return at, best
def main(only):
    old = json.load(open(OUT)) if only else {}; out = collections.OrderedDict(); hm = {h: (alpha(h), T[h]) for h in HATS}; hm = {h: (a, t, hole(a, t), full(a)) for h, (a, t) in hm.items()}
    plain = alpha('human-bald'); upper = gy < 5; eyes = (gx > -9) & (gx < 12) & (gy > 0) & (gy < 7)
    human = lay(plain, T['human-bald'])
    hid = {h: (lay(a, t) & eyes).sum() for h, (a, t, *_ ) in hm.items()}; past = {h: (human & ~lay(f, t) & (gy < -3)).sum() for h, (a, t, o, f) in hm.items()}
    for n in HEADS:
        if only and n not in only: out[n] = old[n]; continue
        k = n + '-bald'; head = lay(alpha(k), T[k]); face = head & (gx > -16)
        # the skull the helmets were painted on, stretched over this one
        base, _ = search(lambda q: ((lay(plain, T['human-bald'], q) ^ head) & upper & (gx > -20)).sum() + 200 * abs(np.log(q[2] / q[3])), (0, 0, 1, 1), (2, 1, .5, .25))
        out[n] = {}; skull = base
        for h, (a, t, o, f) in hm.items():
            base = LONG[n] if n in LONG and h not in OPEN else skull; hold = 12 if base is not skull else 1
            hd = lay(alpha(n + '-flat'), T[n + '-flat']) if h in OPEN and n + '-flat' in T else head
            def cost(q):
                if min(q[2:]) < .6: return 1e9
                gap = lay(o, t, q) & ~hd; on = lay(a, t, q)
                return gap.sum() + 1.5 * (gap & (gx > 5)).sum() + 4 * max(0, (on & eyes & head).sum() - hid[h] * .8) + 2.5 * max(0, (head & ~lay(f, t, q) & (gy < -3)).sum() - past[h]) + 900 * np.log(q[2] / q[3] * (base[3] / base[2] if n in LONG else 1)) ** 2 + 500 * hold * (np.log(q[2] / base[2]) ** 2 + np.log(q[3] / base[3]) ** 2) + (1.2 if hold == 1 else 8) * ((q[0] - base[0]) ** 2 + (q[1] - base[1]) ** 2)
            q, _ = search(cost, base, (1, .5, .25)); out[n][h] = [round(v, 2) for v in q]
        g0 = np.mean([(lay(o, t) & ~head).sum() for a, t, o, f in hm.values()]) / Z / Z; g1 = np.mean([(lay(o, t, out[n][h]) & ~head).sum() for h, (a, t, o, f) in hm.items()]) / Z / Z
        print(f"{n:10} skull {[round(v, 2) for v in skull]}  gap {g0:.0f} -> {g1:.0f}", flush=True)
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
main(sys.argv[1:])
