"""Writes down how wide every body and every chest piece is where the belt goes, so that belts reach from side to side: python3 tools/waist.py
Run it after a new body or a new chest piece. It changes `waist` ([middle, width]) in src/game/art/pieces.json."""
import json, re
import numpy as np
from PIL import Image
p = 'src/game/art/pieces.json'; T = json.load(open(p)); gear = open('src/game/art/gear.js').read()
chests = re.search(r"\n  body: '([^']+)'", gear)[1].split(); chests = [c.split(':')[0] for c in chests]
for n in T:
    body = n.endswith('-body')
    if not body and n not in chests: continue
    lo, hi = (-3, 1) if body else (24, 30); t = T[n]; a = np.asarray(Image.open(f'src/assets/pieces/{n}.webp').convert('RGBA'))[..., 3] > 128; H, W = a.shape
    r = [(np.where(a[y])[0].min(), np.where(a[y])[0].max() + 1) for y in range(H) if lo < t['y'] + y / H * t['h'] < hi and a[y].any()]
    l, e = [t['x'] + np.median([q[i] for q in r]) / W * t['w'] for i in (0, 1)]; t['waist'] = [round(float(l + e) / 2, 2), round(float(e - l), 2)]; print(n, t['waist'])
json.dump(T, open(p, 'w'), separators=(',', ':'))
