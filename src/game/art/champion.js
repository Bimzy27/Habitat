import { GY } from './util.js'
import { FIGURE } from './heroes.js'
import { heroPieces, ready } from './painted.js'
import { Poser, stand } from './poses.js'
/* A rival in the duel (rules/rivals.ts, duel.js). A boss is eight paintings, a rival is a hero like the player: so the same eight moments are
   put together from his pieces once, turned to face the player, and from then on shown like paintings. */
const BIG = 1.02, ROOM = { l: 170, r: 170, t: 250, b: 26 }
/** What he does in the poses of a boss, by their number: on guard, strikes, winds up, swings, follows through, is hit, beaten, calls out. */
const DO = {
  4: f => f.breath({ u: .2 }), 5: f => f.move({ n: 'chop', t: .46 }), 6: f => f.move({ n: 'chop', t: .28 }), 7: f => f.move({ n: 'chop', t: .37 }), 8: f => f.move({ n: 'slam', t: .52 }),
  9: f => hold(f, { sw: -2.7, lean: -.52, ox: -12, cr: 3, sy: 1.02, re: 14 }, 1), 10: f => hold(f, { sw: 1.05, lean: .74, ox: 0, cr: 22, sy: .84, re: 13 }, 1), 11: f => hold(f, { sw: -1.45, lean: -.2, ox: 0, cr: 2, sy: 1.06, re: 24 })
}
const hold = (f, c, shut) => { f.pace = f.run = 0; f.low = 0; f.t = 2; f.blink = shut ? -1 : 1; f.c = { ...stand(f), ...c }; f.hang(); for (let i = 0; i < 40; i++) f.swing(0) }

/** The eight pictures and where they belong, measured from where he stands. z: pixels for one unit. Null while his pieces are not there. */
export function champion({ race, gear }, z) {
  if (!ready(heroPieces(FIGURE[race] || 'wanderer', gear))) return null
  const f = new Poser(), out = {}, w = Math.ceil((ROOM.l + ROOM.r) * z), h = Math.ceil((ROOM.t + ROOM.b) * z), c = document.createElement('canvas'); c.width = w; c.height = h; const g = f.g = c.getContext('2d', { willReadFrequently: true })
  Object.assign(f, { hero: FIGURE[race] || 'wanderer', gear, tier: 1, realm: 0, buff: { swift: 0, fuel: 0 }, hx: 0 }); g.imageSmoothingQuality = 'high'
  for (const [n, act] of Object.entries(DO)) {
    f.atk = null; f.fierce = 0; act(f); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(-z, 0, 0, z, ROOM.r * z, (ROOM.t - GY) * z); g.save(); f.above(); f.outlined(() => f.man(f.pose())); g.restore()
    const d = g.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    if (x1 <= x0) return null; x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); const o = document.createElement('canvas'); o.width = Math.min(w, x1 + 3) - x0; o.height = Math.min(h, y1 + 3) - y0; o.getContext('2d').drawImage(c, -x0, -y0)
    out[n] = { c: o, x: (x0 / z - ROOM.r) * BIG, y: (y0 / z - ROOM.t) * BIG, w: o.width / z * BIG, h: o.height / z * BIG }
  }
  c.width = c.height = 0; return out
}
