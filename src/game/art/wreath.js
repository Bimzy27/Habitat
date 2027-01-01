import { TAU, GY, $r } from './util.js'
/* What shows how far a kind of enemy has come in the bestiary (rules/spoils.ts): the higher its rank, the more light shines out from behind it. Asked for by the owner.
   The owner picked this from mock-ups: a soft gradient from the middle of its body that grows wider and stronger with each rank, in place of rings and flames on the ground. The painting in front of it stays as it is.
   One picture for each rank, made once and stamped, because three of them can be there at the same time. */
/** By rank: [light, main], the colours of the qualities from common to legendary. */
export const RANKS = [null, ['#ffffff', '#c9d2e6'], ['#e2ffd8', '#52e05c'], ['#e0f0ff', '#5fa8ff'], ['#f6e4ff', '#c98aff'], ['#fff3c4', '#ff9a3c']]
/** By rank: how far it reaches, in sizes of the enemy, and how strong it is. */
const REACH = [0, 1.35, 1.6, 1.9, 2.2, 2.55], POWER = [0, .6, .7, .8, .88, .95], made = [], N = 128
const clear = (c, a) => `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))},${a})`
const glow = r => made[r] ||= (() => {
  const c = document.createElement('canvas'), g = c.getContext('2d'), [light, main] = RANKS[r], p = POWER[r]; c.width = c.height = N * 2
  const q = g.createRadialGradient(N, N, 0, N, N, N); for (const [at, col, a] of [[0, light, p], [.3, main, p], [.62, main, p * .5], [.85, main, p * .13], [1, main, 0]]) q.addColorStop(at, clear(col, a)); g.fillStyle = q; g.fillRect(0, 0, N * 2, N * 2); return c
})()

/** Behind an enemy, from the middle of its body. s: its size, h: how high its middle is, r: its reach, z: how far above the ground it is. It breathes slowly.
    Enemies that run close together share their light, or three of them would burn into one solid patch. room: how far it may reach, where there is an edge. */
export function wreath(f, e, rank, { r, h }, room = Infinity) {
  const g = f.g, R = Math.min(Math.max(r, h) * e.s * REACH[rank], room) * (1 + .04 * Math.sin(f.t * 2.4 + (e.id || 0))), p = POWER[rank], a = g.globalAlpha; let n = 1
  if (room === Infinity) for (const o of f.E) if (o !== e && f.rankOf(o)) n += Math.max(0, 1 - Math.hypot(o.x - e.x, o.z - e.z) / R) * 1.5
  g.globalAlpha = a * (1 - (1 - p) ** (1 / n)) / p; g.drawImage(glow(rank), e.x - R, GY - e.z - h * e.s - R, R * 2, R * 2); g.globalAlpha = a
}
/** What rises from it: nothing at first, embers later. */
export function rising(f, e, rank, { r }, dt) { if (rank > 1 && Math.random() < dt * [0, 0, 2, 4, 7, 10][rank]) { const R = r * e.s; f.p({ k: 'twinkle', x: e.x + $r(-R, R), y: GY - $r(2, 20), c: RANKS[rank][1], vy: -$r(30, 60 + rank * 16), vx: $r(-8, 8), s: $r(3, 4 + rank), life: $r(.5, 1.1), rot: $r(-.4, .4) }) } }
/** It falls: the more it is worth, the more there is to see. */
export function parting(f, x, y, rank) { const c = RANKS[rank]; f.many(4 + rank * 4, () => { const a = $r(TAU), v = $r(120, 260 + rank * 70); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[1] : c[0], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, d: 4, g: 60, s: $r(5, 8 + rank * 1.6), life: $r(.4, .7 + rank * .08), rot: $r(-.4, .4) } }); if (rank > 2) f.p({ k: 'ring', x, y, c: c[1], s: 12 + rank * 3, life: .45 }); if (rank > 4) f.p({ k: 'rays', x, y, c: c[1], s: 130, life: .5, rot: $r(TAU), n: 11 }) }
