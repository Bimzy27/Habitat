import { TAU, GY, $r } from './util.js'
import { oval, poly } from './brush.js'
/* What shows how far a kind of enemy has come in the bestiary (rules/spoils.ts): the higher its rank, the more light it stands in. Asked for by the owner.
   Each rank adds a shape and not only a colour: a ring, a second one, flames, taller flames with embers, and at the top a fan of light. As many stones as it has ranks lie in the ring.
   Everything is a picture made once per rank and stamped, because three of them can stand there at the same time. Flat tones and hard edges, never a blend. */
/** By rank: [light, main, deep], the colours of the qualities from common to legendary. */
export const RANKS = [null, ['#ffffff', '#c9d2e6', '#5b6684'], ['#e2ffd8', '#52e05c', '#17722c'], ['#e0f0ff', '#5fa8ff', '#1c479e'], ['#f6e4ff', '#c98aff', '#6a25b0'], ['#fff3c4', '#ff9a3c', '#b53c0c']]
const made = {}, FRAMES = 8, W = 160, HI = 150
const sheet = (name, w, h, draw) => made[name] ||= (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; draw(g); return c })()
const ground = r => sheet('ground' + r, 220, 72, g => {
  const [light, main, deep] = RANKS[r]; g.translate(110, 34); g.lineJoin = 'round'; for (const [k, w, c] of [[96, 9, deep], [96, 5, main], ...(r > 1 ? [[74, 6, deep], [74, 3, main]] : [])]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(oval(0, 0, k, k * .27)) }
  if (r > 2) { g.fillStyle = main; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.cos(a), y = Math.sin(a) * .27; g.fill(poly([[x * 96 - y * 40, y * 96 + x * 3], [x * 116, y * 116], [x * 96 + y * 40, y * 96 - x * 3]])) } }
  for (let i = 0; i < r; i++) { const x = (i - (r - 1) / 2) * 21, y = 25 - Math.abs(i - (r - 1) / 2) * 1.6; g.fillStyle = '#120a1c'; g.fill(poly([[x - 11, y], [x, y - 11], [x + 11, y], [x, y + 11]])); g.fillStyle = main; g.fill(poly([[x - 7, y], [x, y - 7], [x + 7, y], [x, y + 7]])); g.fillStyle = light; g.fill(poly([[x, y], [x, y - 7], [x + 7, y]])) }
})
/** A ring of flames, in eight pictures that go round. */
const flames = r => sheet('flames' + r, W * FRAMES, HI, g => {
  const [light, main, deep] = RANKS[r], n = 5 + (r > 3) * 2, top = [0, 0, 0, 62, 96, 122][r]
  for (let f = 0; f < FRAMES; f++) { g.save(); g.translate(W * (f + .5), HI - 8)
    const tongues = (k, c, dy) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = f / FRAMES * TAU + i * 2.3, h = top * k * (1 - Math.abs(u) * .42) * (.82 + .18 * Math.sin(a)), x = u * 56, s = Math.sin(a + 1.2) * 9, w = (r > 3 ? 13 : 15) * (.35 + .65 * k); g.fill(poly([[x - w, dy], [x - w * .5 + s * .2, -h * .45], [x + s, -h], [x + w * .62 + s * .3, -h * .4], [x + w, dy]])) } }
    tongues(1, deep, 0); tongues(.74, main, 1); if (r > 3) tongues(.36, light, 2); g.restore() }
})
const fan = r => sheet('fan' + r, 240, 240, g => { g.translate(120, 120); for (const [k, c, a] of [[1, RANKS[r][1], .5], [.72, RANKS[r][0], .5]]) { g.globalAlpha = a; g.fillStyle = c; for (let i = 0; i < 14; i++) { const q = i / 14 * TAU, w = i % 2 ? .05 : .1, R = (i % 2 ? 86 : 118) * k; g.fill(poly([[0, 0], [Math.cos(q - w) * R, Math.sin(q - w) * R], [Math.cos(q + w) * R, Math.sin(q + w) * R]])) } } })

/** Behind an enemy, on the ground it stands on. s: its size, h: how high its middle is, r: its reach, fly: how far above the ground it is. */
export function wreath(f, e, rank, { r, h }) {
  const g = f.g, k = r * e.s / 24, x = e.x, t = f.t + (e.id || 0); g.save(); g.translate(x, GY + 2)
  if (rank > 4) { g.save(); const R = 92 * k, y = h * e.s + e.z * .8; g.beginPath(); g.rect(-R, -y - R, R * 2, y + R); g.clip(); /* light stands on the ground, never in it */ g.translate(0, -y); g.rotate(t * .25); g.globalAlpha = .8; g.drawImage(fan(5), -R, -R, R * 2, R * 2); g.restore() }
  const w = 78 * k; g.drawImage(ground(rank), -w / 2, -w * .155, w, w * .327)
  if (rank > 2) { const n = Math.floor(t * 11) % FRAMES, fw = 82 * k, fh = fw * HI / W * (e.z > 20 ? .7 : 1); g.globalAlpha = .92; g.drawImage(flames(rank), n * W, 0, W, HI, -fw / 2, -fh + 4, fw, fh) }
  g.restore()
}
/** What rises from it: nothing at first, embers later. */
export function rising(f, e, rank, { r }, dt) { if (rank > 1 && Math.random() < dt * [0, 0, 2, 4, 7, 10][rank]) { const R = r * e.s; f.p({ k: 'twinkle', x: e.x + $r(-R, R), y: GY - $r(2, 20), c: RANKS[rank][1], vy: -$r(30, 60 + rank * 16), vx: $r(-8, 8), s: $r(3, 4 + rank), life: $r(.5, 1.1), rot: $r(-.4, .4) }) } }
/** It falls: the more it is worth, the more there is to see. */
export function parting(f, x, y, rank) { const c = RANKS[rank]; f.many(4 + rank * 4, () => { const a = $r(TAU), v = $r(120, 260 + rank * 70); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[1] : c[0], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, d: 4, g: 60, s: $r(5, 8 + rank * 1.6), life: $r(.4, .7 + rank * .08), rot: $r(-.4, .4) } }); if (rank > 2) f.p({ k: 'ring', x, y, c: c[1], s: 12 + rank * 3, life: .45 }); if (rank > 4) f.p({ k: 'rays', x, y, c: c[1], s: 130, life: .5, rot: $r(TAU), n: 11 }) }
