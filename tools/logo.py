"""Builds the logo: python3 tools/logo.py <crests-a.png> <out.png> [width]
Every letter is cut by hand below, 100 high. The crests are the raw paintings of the two sides (project's files, factions/raw)."""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

L = {
 'S': (66, [[(14,0),(58,0),(74,-10),(66,34),(48,30),(44,25),(29,25),(26,29),(26,35),(31,39),(54,41),(67,53),(67,85),(52,100),(10,100),(-8,111),(0,66),(18,70),(22,75),(38,75),(41,71),(41,65),(36,61),(13,59),(0,47),(0,14)]]),
 'T': (62, [[(-4,-5),(6,0),(56,0),(66,-5),(62,35),(52,26),(44,26),(44,89),(50,100),(12,100),(18,89),(18,26),(10,26),(0,35)]]),
 'R': (68, [[(-4,0),(50,0),(65,13),(65,46),(55,56),(68,90),(76,100),(44,100),(31,64),(27,64),(27,90),(33,100),(-4,100),(1,90),(1,10)], [(27,23),(37,23),(40,26),(40,39),(37,42),(27,42)]]),
 'E': (56, [[(-4,0),(52,0),(61,-5),(57,33),(46,25),(27,25),(27,38),(41,38),(48,32),(48,68),(41,62),(27,62),(27,75),(46,75),(58,67),(62,105),(53,100),(-4,100),(1,90),(1,10)]]),
 'A': (74, [[(20,-5),(28,0),(52,0),(73,90),(80,100),(43,100),(48,91),(46,81),(28,81),(26,91),(31,100),(-6,100),(1,90),(23,6)], [(37,27),(42,59),(32,59)]]),
 'K': (72, [[(-4,0),(33,0),(27,10),(27,37),(41,9),(38,0),(78,-6),(66,9),(50,46),(69,89),(80,106),(46,100),(29,62),(27,64),(27,90),(33,100),(-4,100),(1,90),(1,10)]]),
 'B': (66, [[(-4,0),(50,0),(63,13),(63,38),(54,48),(67,59),(67,86),(52,100),(-4,100),(1,90),(1,10)], [(27,22),(35,22),(38,25),(38,36),(35,39),(27,39)], [(27,59),(38,59),(41,62),(41,74),(38,77),(27,77)]]),
 'O': (70, [[(16,0),(54,0),(70,16),(70,84),(54,100),(16,100),(0,84),(0,16)], [(31,25),(39,25),(44,31),(44,69),(39,75),(31,75),(26,69),(26,31)]]),
 'U': (68, [[(-4,0),(32,0),(26,10),(26,69),(31,75),(37,75),(42,69),(42,10),(36,0),(72,0),(67,10),(67,84),(51,100),(17,100),(1,84),(1,10)]]),
 'N': (72, [[(-4,0),(28,0),(46,45),(46,10),(40,0),(76,0),(71,10),(71,107),(48,100),(26,52),(26,90),(32,100),(-4,100),(1,90),(1,10)]]),
 'D': (68, [[(-8,-10),(8,0),(50,0),(68,18),(68,82),(50,100),(8,100),(-8,111),(1,86),(1,14)], [(27,25),(37,25),(42,31),(42,69),(37,75),(27,75)]]),
}
GOLD = ['#fff3b0', '#ffcf4a', '#d18a1c', '#8f5410']; IRON = ['#f1ecf2', '#b3abb8', '#77707f', '#47414f']
BLUE = ['#5f97ff', '#2a62dc', '#163c9c']; RED = ['#f0553c', '#c3241f', '#7d1418']; TEAL = ['#8af5e2', '#18bfae', '#0b7d74', '#075049']; INK = '#07060d'
rgb = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)

W, H = 3000, 1300                      # everything is laid out at this size and made smaller at the end
out = np.zeros((H, W, 4))
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)

def paint(mask, color):
    out[mask, :3] = rgb(color); out[mask, 3] = 255
def fat(mask, r): return ndimage.distance_transform_edt(~mask) <= r
def poly(rings):
    i = Image.new('1', (W, H)); d = ImageDraw.Draw(i); d.polygon(rings[0], fill=1)
    for r in rings[1:]: d.polygon(r, fill=0)
    return np.array(i)
def bevel(rings, metal, face, rim, split=None):
    """One flat tone for each edge, by how it faces the light from the upper right. Inside the rim the face in three."""
    m = poly(rings); ys, xs = np.nonzero(m); best = np.full(len(xs), 1e9); tone = np.zeros(len(xs), int)
    for r in rings:
        area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(r, r[1:]+r[:1])); sign = 1 if area > 0 else -1
        if r is not rings[0]: sign = -sign
        for (ax, ay), (bx, by) in zip(r, r[1:]+r[:1]):
            ex, ey = bx-ax, by-ay; n = np.hypot(ex, ey)
            if n < 1: continue
            t = np.clip(((xs-ax)*ex+(ys-ay)*ey)/n/n, 0, 1); d = np.hypot(xs-ax-t*ex, ys-ay-t*ey)
            light = (sign*ey/n)*.5 + (sign*ex/n)*.87
            k = 0 if light > .55 else 1 if light > 0 else 2 if light > -.6 else 3
            w = d < best-1e-6; best[w] = d[w]; tone[w] = k
    for k in range(4):
        s = tone == k; paint_at(ys[s], xs[s], metal[k])
    s = best > rim; paint_at(ys[s], xs[s], INK)
    s = best > rim+5; paint_at(ys[s], xs[s], face[1])
    top, low = min(p[1] for p in rings[0]), max(p[1] for p in rings[0]); mid = (top+low)/2
    a = s & (ys < mid-(xs-split)*.12); paint_at(ys[a], xs[a], face[0])
    a = s & (ys > low-(low-top)*.24-(xs-split)*.12); paint_at(ys[a], xs[a], face[2])
    return m
def paint_at(y, x, c): out[y, x, :3] = rgb(c); out[y, x, 3] = 255

# ---- where the letters stand: they grow towards both ends, and the first and the last reach below the line
word = 'STREAKBOUND'; base, unit = 985, 2.62
def shape(ch, x, z, foot): return [[(x+px*z, foot-(100-py)*z*1.22) for px, py in r] for r in L[ch][1]]
zs = [1.5, 1.21, 1.13, 1.06, 1.0, .98, .98, 1.02, 1.08, 1.16, 1.5]; gap = 13; spot = []; x = 0
for i, ch in enumerate(word):
    z = zs[i]*unit; x += {5: 0, 6: 26}.get(i, 0); spot.append((x, z)); x += L[ch][0]*z+gap*unit/2.62+5*unit
x -= gap; off = (W-x)/2
letters = [shape(ch, off+sx, z, base+(62 if i in (0, 10) else 0)) for i, (ch, (sx, z)) in enumerate(zip(word, spot))]
mid = (max(p[0] for p in letters[5][0])+min(p[0] for p in letters[6][0]))/2

# ---- the two crests behind, leaning at each other
def crest(box, high, cx, cy, turn):
    a = Image.open(sys.argv[1]).convert('RGBA'); n = np.array(a); lab, k = ndimage.label(n[..., 3] > 24); half = np.zeros(k+1, bool)
    for i, c in enumerate(ndimage.center_of_mass(lab > 0, lab, range(1, k+1)), 1): half[i] = (c[1] > a.width/2) == box
    n[~ndimage.binary_dilation(half[lab], iterations=2)] = 0; i = Image.fromarray(n); i = i.crop(i.getbbox()); i = i.resize((round(i.width*high/i.height), high), Image.LANCZOS).rotate(turn, Image.BICUBIC, True)
    c = Image.new('RGBA', (W, H)); c.paste(i, (round(cx-i.width/2), round(cy-i.height/2))); return np.array(c, float)
sides = [crest(False, 830, mid-335, 455, 9), crest(True, 700, mid+370, 420, -7)]
allm = np.zeros((H, W), bool)
for l in letters: allm |= poly(l)
under = np.zeros((H, W), bool)
for s in sides: under |= s[..., 3] > 128
bolt = [(mid+52,70),(mid-72,400),(mid+2,384),(mid-66,690),(mid+98,300),(mid+22,316),(mid+128,70)]
paint(fat(under, 9), INK)
for s in sides:
    a = s[..., 3:]/255; out[..., :3] = out[..., :3]*(1-a)+s[..., :3]*a; out[..., 3] = np.maximum(out[..., 3], s[..., 3])
b = poly([bolt]); paint(fat(b, 13), INK); paint(b, '#ffe23a')

# ---- the chain of habits under the name, from the first letter to the last: gold for one side, iron for the other, teal between
cy = base+110; x0 = max(p[0] for p in letters[0][0] if p[1] > base)+14; x1 = min(p[0] for p in letters[10][0] if p[1] > base)-2
def link(cx, w, h, hole, metal):
    c = 22; o = lambda w, h, c: [(cx-w/2+c, cy-h/2), (cx+w/2-c, cy-h/2), (cx+w/2, cy-h/2+c), (cx+w/2, cy+h/2-c), (cx+w/2-c, cy+h/2), (cx-w/2+c, cy+h/2), (cx-w/2, cy+h/2-c), (cx-w/2, cy-h/2+c)]
    r = [o(w, h, c)] + ([o(w-2*hole, h-2*hole, 9)] if hole else []); return r, metal
span = x1-x0; n = 9; step = span/n; chain = []
face, edge = [], []
for i in range(n):
    cx = x0+step*(i+.5); (face if i % 2 == 0 else edge).append((cx, i))
def flat(rings, metal):
    m = poly(rings); paint(fat(m, 11), INK); bevel(rings, metal, [metal[1]]*3, 60, rings[0][0][0])
for cx, i in face:
    if i != 4: flat(*link(cx, step*1.46, 106, 29, GOLD if cx < mid else IRON))
for cx, i in edge: flat(*link(cx, step*1.16, 54, 0, TEAL))

paint(fat(allm, 17), INK)
for i, l in enumerate(letters): bevel(l, GOLD if i < 6 else IRON, BLUE if i < 6 else RED, 16, (l[0][0][0]+l[0][3][0])/2)

# ---- the clasp in the middle: a habit done
cx = x0+step*4.5; R = 98
gem = [(cx, cy-R), (cx+R*.8, cy-R*.45), (cx+R*.8, cy+R*.45), (cx, cy+R), (cx-R*.8, cy+R*.45), (cx-R*.8, cy-R*.45)]
m = poly([gem]); paint(fat(m, 12), INK); bevel([gem], GOLD, TEAL[:3], 12, cx)
t = [(-46,3),(-24,-20),(-8,0),(33,-43),(52,-24),(-8,43)]; m = poly([[(cx+a, cy+b) for a, b in t]]); paint(fat(m, 8), INK); paint(m, '#ffffff')

img = Image.fromarray(out.clip(0, 255).astype('uint8'), 'RGBA'); img = img.crop(img.getbbox()); w = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
a = np.array(img, float); a[..., :3] *= a[..., 3:]/255; img = Image.fromarray(a.astype('uint8'), 'RGBa').resize((w, round(w*img.height/img.width)), Image.LANCZOS).convert('RGBA')
img.save(sys.argv[2], optimize=True); print(img.size)
