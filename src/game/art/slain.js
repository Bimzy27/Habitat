import { TAU, GY, TOP, $r, clamp, EASE, mix } from './util.js'
import { oval, poly } from './brush.js'
/* How an enemy goes, by how far its kind has come in the bestiary (rules/spoils.ts). Each rank keeps what the one before had and adds a shape of its own:
   it shatters, blades fly out, the ground breaks open, its spirit tears loose, and at the top a pillar of light comes down on it. Flat tones, hard edges, and over in less than a second. */
const INK = '#0d0716'
/** By rank: [core, light, main, deep], the colours of the qualities from common to legendary. */
export const RANKS = [null, ['#ffffff', '#f4f7ff', '#c3cde4', '#5b6684'], ['#ffffff', '#d6ffc9', '#4fdd5a', '#136b2a'], ['#ffffff', '#d3e9ff', '#4f9dff', '#1b3f96'], ['#ffffff', '#f0d6ff', '#bd78ff', '#5a1fa0'], ['#ffffff', '#fff0b0', '#ffa02e', '#b0380c']]
const out = (t, at, d) => { const u = clamp((t - at) / d) - 1; return t <= at ? 0 : 1 + 2.2 * u * u * u + 1.2 * u * u }
export function slain(f, e, x, y, r, rank) {
  const c = RANKS[rank], z = clamp(r / 30, .8, 1.3)
  f.p({ k: 'skill', id: 'slain', x, y: GY, h: GY - y, rank, s: z, seed: $r(9), life: [0, .42, .5, .62, .85, 1.05][rank] })
  f.many(7 + rank * 2, () => { const a = $r(-Math.PI, .3), v = $r(150, 260 + rank * 60); return { k: 'shard', x: x + $r(-r, r) * .4, y: y + $r(-r, r) * .5, c: c[Math.random() < .6 ? 2 : Math.random() < .5 ? 1 : 3], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 820, s: $r(5, 7 + rank), rot: $r(TAU), vr: $r(-14, 14), life: $r(.5, .8 + rank * .06) } })
  if (rank > 1) f.many(rank * 3, () => { const a = $r(TAU), v = $r(140, 250 + rank * 60); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[2] : c[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, d: 4, g: 60, s: $r(6, 9 + rank * 1.8), life: $r(.4, .7 + rank * .08), rot: $r(-.4, .4) } })
  if (rank > 2) { f.shake = Math.max(f.shake, rank * 1.4); f.zoom = Math.max(f.zoom, rank * .2) }
}
export function drawSlain(g, p) {
  const c = RANKS[p.rank], t = p.t, n = p.rank, s = p.s, a = g.globalAlpha; g.save(); g.translate(p.x, p.y); g.lineJoin = 'miter'; g.miterLimit = 5
  const part = (col, pts, line = 0) => { const q = poly(pts, 0); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(q) } g.fillStyle = col; g.fill(q) }
  const Y = -p.h
  if (n > 4) { // a pillar of light, wide at once and then drawn in to a thread
    const w = 34 * s * out(t, .05, .14) * (1 - EASE.s(clamp((t - .34) / .5))), top = TOP - 60 - GY; if (w > .5) { for (const [k, col, al] of [[1.25, c[3], .55], [1, c[2], .9], [.62, c[1], 1], [.26, c[0], 1]]) { g.globalAlpha = a * al; part(col, [[-w * k * .8, top], [w * k * .8, top], [w * k, 2], [0, 9 * k], [-w * k, 2]]) }
      g.globalAlpha = a; for (let i = 0; i < 5; i++) { const v = (i / 5 + t * 1.5) % 1, yy = mix(0, top, v), q = w * 1.5; part(c[1], [[-q, yy + 16], [0, yy - 6], [q, yy + 16], [q, yy + 9], [0, yy - 15], [-q, yy + 9]]) } } }
  if (n > 2) { // the ground breaks: a wave runs out, splinters stand up in it
    const u = clamp((t - .03) / .42), R = (34 + 74 * EASE.o(u)) * s * (.8 + n * .09), th = 15 * (1 - u) * s; if (u < 1 && u > 0) { g.globalAlpha = a; for (const [k, col] of [[1.9, INK], [1.3, c[3]], [.8, c[2]], [.3, c[1]]]) { g.strokeStyle = col; g.lineWidth = Math.max(.1, th * k * .5); g.stroke(oval(0, 1, R, R * .24)) } }
    const k = 4 + n, up = out(t, .05, .16) * (1 - EASE.s(clamp((t - .3) / .26))); if (up > .02) for (let i = 0; i < k; i++) { const v = i / (k - 1) * 2 - 1, H = (26 + (i % 2 ? 24 : 10) + n * 6) * (1.15 - Math.abs(v) * .45) * up * s, x = v * (38 + n * 7) * s, l = v * 15 * s, w = 8 * s; part(c[3], [[x - w, 4], [x + l, -H], [x + w, 4]], 4); part(c[2], [[x, 3], [x + l, -H], [x + w, 3]]) }
  }
  // the burst: a jagged star that opens at once and is gone from the middle outwards
  { const o = out(t, 0, .1), gone = EASE.s(clamp((t - .11) / .2)), k = 7 + n, R = (30 + n * 9) * s * o; if (gone < 1) { g.save(); g.translate(0, Y); g.rotate(p.seed); const star = (r, i) => Array.from({ length: k * 2 }, (_, j) => { const q = j / k / 2 * TAU, e = j % 2 ? i : r * (.78 + .3 * Math.abs(Math.sin(j * 7.3 + p.seed * 5))); return [Math.cos(q) * e, Math.sin(q) * e] })
    const z = 1 - gone; part(c[3], star(R * 1.16 * (.4 + .6 * z), R * .5 * z), 5 * z); part(c[2], star(R * (.35 + .65 * z), R * .46 * z)); part(c[1], star(R * .72 * z, R * .34 * z)); part(c[0], star(R * .46 * z, R * .22 * z)); g.restore() } }
  if (n > 1) { // blades of light fly out of it
    const k = [0, 0, 4, 6, 8, 10][n], u = clamp((t - .03) / .36), go = EASE.o(u), z = 1 - u; if (u > 0 && z > 0) { g.save(); g.translate(0, Y); for (let i = 0; i < k; i++) { const q = p.seed + i / k * TAU, d = (26 + go * (52 + n * 12) * (Math.cos(q) < -.4 ? .55 : 1)) * s, /* shorter towards the hero, whose face stays free */ l = (16 + n * 5) * s * (.35 + z), w = (4.5 + n * .6) * s * z; g.save(); g.rotate(q); part(c[3], [[d - l, 0], [d, -w], [d + l * .8, 0], [d, w]], 3.5 * z); part(c[1], [[d - l, 0], [d, -w], [d + l * .8, 0]]); part(c[2], [[d - l, 0], [d + l * .8, 0], [d, w]]); g.restore() } g.restore() }
  }
  if (n > 3) { // its spirit: a skull in a flame that tears loose and climbs away
    const q = t - .12, u = clamp(q / (n > 4 ? .85 : .7)), z = out(q, 0, .2) * s * (n > 4 ? 1.25 : 1); if (q > 0 && u < 1) { const w = Math.sin(t * 24) * 3; g.save(); g.globalAlpha = a * clamp((1 - u) * 3.4); g.translate(Math.sin(u * 5 + p.seed) * 8, Y - 14 - EASE.o(u) * 92 * s); g.scale(z, z)
      part(c[3], [[-19, 2], [-25, -14], [-15, -10], [-13, -33], [-3, -21], [4, -42], [10, -20], [20, -30], [18, -9], [26, -12], [19, 4], [13, 18], [8, 40 + w], [3, 24], [-3, 56 - w], [-8, 24], [-14, 34 + w]], 5); part(c[2], [[-15, 1], [-18, -8], [-11, -6], [-9, -23], [-2, -14], [4, -31], [8, -14], [15, -20], [14, -5], [19, -6], [15, 4], [8, 18], [3, 20], [-2, 40 - w], [-6, 20]])
      part(c[1], [[-13, -3], [-9, -12], [9, -12], [13, -3], [11, 7], [7, 9], [7, 15], [-7, 15], [-7, 9], [-11, 7]]); part(INK, [[-10, -4], [-2, 1], [-4, 5], [-9, 4]]); part(INK, [[10, -4], [2, 1], [4, 5], [9, 4]]); part(INK, [[0, 5], [1.6, 8.5], [-1.6, 8.5]]); for (const x of [-3, 0, 3]) part(INK, [[x - .6, 11], [x + .6, 11], [x + .6, 15], [x - .6, 15]]); g.restore() }
  }
  g.restore()
}
