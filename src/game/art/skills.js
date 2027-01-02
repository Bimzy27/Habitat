import { TAU, GY, TOP, $r, clamp, mix, EASE } from './util.js'
import { oval, poly } from './brush.js'
import { castSpell, drawElement, drawSpell, SPELLS } from './spells.js'
import { again } from './procs.js'
import { drawSlain } from './slain.js'
import { busy } from './moments.js'
import { drawSign, signature, SIGNS } from './signature.js'
/* The attacks a hero learns in the skill tree of Ascension (rules/tree.ts). They come on their own every few seconds, between his moves, and never ask for a new pose:
   everything here is light and shapes on top of the fight. Flat tones and hard edges, one colour each: [core, light, main, deep]. INK is the outline. */
const INK = '#0d0716'
export const SKILLS = {
  fury: { c: ['#ffffff', '#ffd9c8', '#ff5a48', '#a01430'], ring: 'swing', land: 'spell-blade', at: .2 },
  storm: { c: ['#ffffff', '#efe2ff', '#b98aff', '#5b2ec4'], ring: 'bolt', land: 'spell-storm', at: .12 },
  ward: { c: ['#ffffff', '#dcecff', '#5fa8ff', '#1f4fc0'], ring: 'block', land: 'block', at: .3 },
  road: { c: ['#ffffff', '#dcffe4', '#5fe87a', '#12874a'], ring: 'swing', land: 'spell-wind', at: .16 },
  hoard: { c: ['#ffffff', '#fff6c8', '#ffd24a', '#c06a12'], ring: 'coin', land: 'coin', at: .34 },
  craft: { c: ['#ffffff', '#ffe9c2', '#ff9a3c', '#b8401a'], ring: 'swing', land: 'slam', at: .26 }
}
const EVERY = 7 // seconds between two of them, less when the spells of his weapon take turns with them
/** Called with every step of the fight. f: the fight, see fight.js. */
export function skilled(f, dt) {
  const now = f.dues ||= []; for (const d of now) if ((d.t -= dt) <= 0) d.go(); f.dues = now.filter(d => d.t > 0)
  const own = (f.skills || []).filter(s => SKILLS[s.id]), taught = (f.spells || []).filter(s => SPELLS[s.id]), mine = !f.lens && !busy(f) && SIGNS[f.sign?.id] && f.sign /* never into a moment the camera came close for */; if (!own.length && !taught.length && !mine || !f.app || f.calm || f.lies) return
  f.rest = (f.rest ?? 2.5) - dt; if (f.rest > 0 || f.wipe || f.won > 0 || f.say || f.card > 0) return
  const foe = f.E.filter(e => e.hp > 0 && e.x < f.W - 12 && e.x - f.hx < 260).sort((a, b) => a.x - b.x)[0]; if (!foe) return
  // Two spells, then an attack from the tree, each list in its own order. His signature move comes every third time, and against a boss every second time if it is made for bosses.
  if (mine && (!own.length && !taught.length || (f.turns = (f.turns ?? 0) + 1) % (foe.boss && /giant/.test(mine.id) ? 2 : 3) === 0)) { f.rest = 4.6; return signature(f, mine, foe) }
  const n = f.casts = (f.casts ?? -1) + 1, tree = own.length && (!taught.length || n % 3 === 2), list = tree ? own : taught, at = tree ? 'turn' : 'turn2'; f[at] = ((f[at] ?? -1) + 1) % list.length; const s = list[f[at]]; f.rest = taught.length ? 4.6 : EVERY; use(f, s, foe)
  if (!tree && again(f)) f.dues.push({ t: .55, go: () => use(f, { ...s, name: '' }, f.E.find(e => e.hp > 0) || foe) })
  // The greater one of the tree: two more strikes behind the first, each a step further on.
  if (tree && s.big) for (const i of [1, 2]) f.dues.push({ t: i * .24, go: () => use(f, { id: s.id, by: i * (i % 2 ? 58 : 48) }, foe) })
}
/** name: what is written over his head, already in the language of the player. */
export function use(f, { id, name, stars, el, by = 0 }, foe) {
  if (SPELLS[id]) return castSpell(f, { id, name, stars, el }, foe)
  const s = SKILLS[id], c = s.c; let x = id === 'ward' ? f.hx + 46 : id === 'road' ? f.hx + 20 : foe.x; x += by; f.ring(s.ring); if (name) f.say2(f.hx + 6, GY - 112, name, c[2])
  f.p({ k: 'glow', x: f.hx, y: GY - 40, c: c[2], s: 120, life: .4 }); f.p({ k: 'circle', own: 1, x: f.hx, y: GY + 2, c: c[2], s: 42, life: .8, vr: 1.8 }); f.p({ k: 'skill', id, x, y: GY, life: id === 'ward' ? .95 : id === 'hoard' ? .8 : .7, s: 1, seed: $r(9) })
  f.dues.push({ t: s.at, go: () => land(f, id, x, c, s) })
}
function land(f, id, x, c, s) {
  f.ring(s.land); const hit = (from, to, d, o) => { for (const e of f.E) if (e.hp > 0 && e.x > from && e.x < to) f.hurt(e, d, o) }
  const burst = (n, x, y, v, o = {}) => f.many(n, () => { const a = $r(TAU), q = $r(v * .3, v); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[2] : '#ffffff', vx: Math.cos(a) * q, vy: Math.sin(a) * q - 40, d: 4, g: 120, s: $r(5, 14), life: $r(.35, .8), rot: $r(-.4, .4), ...o } })
  const chips = (n, x, col) => f.many(n, () => ({ k: 'shard', x: x + $r(-26, 26), y: GY - 4, c: Math.random() < .5 ? f.R.turf : col, vx: $r(-220, 240), vy: $r(-400, -120), g: 900, s: $r(3, 7), rot: $r(TAU), vr: $r(-12, 12), life: $r(.45, .9) }))
  if (id === 'fury') { hit(x - 60, x + 90, 3, { up: 200, push: 110 }); f.shake = 10; f.flash = Math.max(f.flash, .16); f.p({ k: 'ring', x, y: GY - 4, c: c[2], s: 16, life: .4 }); chips(14, x, c[2]); burst(14, x, GY - 20, 480); f.dust(x, 10) }
  else if (id === 'storm') { hit(x - 80, x + 160, 2.4, { push: 50, up: 90 }); f.shake = 7; f.flash = Math.max(f.flash, .22); f.p({ k: 'ring', x, y: GY - 10, c: c[2], s: 12, life: .35 }); burst(18, x, GY - 26, 560) }
  else if (id === 'ward') { hit(f.hx, f.hx + 170, 2, { push: 320 }); f.shake = 6; burst(16, x + 14, GY - 50, 380); f.p({ k: 'ring', x, y: GY - 48, c: c[2], s: 34, life: .4 }) }
  else if (id === 'road') { hit(f.hx, f.hx + 250, 2, { push: 190, up: 150 }); f.shake = 5; f.many(14, () => ({ k: 'streaky', x: x + $r(0, 180), y: GY - $r(6, 90), c: c[Math.random() < .6 ? 2 : 1], vx: $r(300, 700), s: $r(30, 80), life: $r(.2, .4) })); burst(10, x + 90, GY - 40, 420) }
  else if (id === 'hoard') { hit(x - 70, x + 110, 2.4, { up: 120 }); f.shake = 7; f.many(16, i => ({ k: 'coin', x: x + $r(-40, 50), y: GY - 30, vx: $r(-140, 160), vy: $r(-340, -170), g: 820, s: $r(4.4, 6), rot: $r(TAU), hold: $r(.4, .7) + i * .02, life: 2.2 })); burst(12, x, GY - 24, 420) }
  else { hit(x - 90, x + 140, 3, { up: 240, push: 60 }); f.shake = 12; chips(18, x, c[2]); burst(12, x, GY - 14, 460); f.heave(x, 1.1) }
}
/** Draws one of them, p.t seconds after it began. */
export function drawSkill(g, p) {
  if (p.id === 'slain') return drawSlain(g, p); if (SIGNS[p.id]) return drawSign(g, p); if (p.id === 'element') return drawElement(g, p); if (SPELLS[p.id]) return drawSpell(g, p)
  const s = SKILLS[p.id], c = s.c, u = p.t / p.life, hit = clamp(p.t / s.at), out = clamp((1 - u) * 3.2), a = g.globalAlpha; g.save(); g.translate(p.x, p.y); g.globalAlpha = a * out; g.lineJoin = 'miter'
  const part = (col, pts, line = 0) => { const q = poly(pts); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(q) } g.fillStyle = col; g.fill(q) }
  if (p.id === 'fury') { // a blade as tall as a house, point first
    g.translate(0, mix(TOP - 200 - GY, 10, hit * hit)); g.rotate(-.1)
    if (hit < 1) part(c[2], [[-13, -150], [13, -150], [5, -330], [-5, -330]])
    part(c[3], [[0, 6], [-19, -30], [-15, -148], [15, -148], [19, -30]], 7); part(c[2], [[0, 6], [19, -30], [15, -148], [0, -148]]); part(c[1], [[0, -4], [5, -34], [4, -148], [-4, -148], [-5, -34]]); part('#eba92c', [[-36, -156], [-24, -140], [24, -140], [36, -156], [16, -152], [-16, -152]], 6); part('#5a6490', [[-5, -190], [5, -190], [6, -154], [-6, -154]], 6)
  } else if (p.id === 'storm') { // three forks of lightning, redrawn now and then so they crackle
    const jag = Math.floor(p.t * 16), top = TOP - 30 - GY, on = p.t > .06
    if (on) for (const [k, dx] of [[0, 0], [1, 62], [2, -44]]) { const w = (k ? 5 : 10) * out, pts = []; for (let i = 0; i <= 7; i++) pts.push([dx * (i / 7) ** 2 + (i && i < 7 ? Math.sin(i * 9.1 + jag * 3.7 + k * 5 + p.seed) * 17 : 0), mix(top, 2, i / 7)]); const bolt = z => [...pts.map(([x, y], i) => [x - w * z * (1 - i / 9), y]), ...[...pts].reverse().map(([x, y], i) => [x + w * z * (1 - (7 - i) / 9), y])]; part(c[3], bolt(1.5), 5); part(c[2], bolt(1)); part(c[0], bolt(.4)) }
  } else if (p.id === 'ward') { // a wall of light in the shape of a shield, which then shoves forward
    const z = EASE.s(clamp(p.t / .2)), go = EASE.o(clamp((p.t - s.at) / .3)) * 46; g.translate(go, -52); g.scale(.62 * z, z); const body = r => [[0, -62 * r], [38 * r, -48 * r], [40 * r, 6 * r], [22 * r, 42 * r], [0, 60 * r], [-22 * r, 42 * r], [-40 * r, 6 * r], [-38 * r, -48 * r]]
    g.globalAlpha = a * out * .85; part(c[3], body(1), 7); part(c[2], body(.86)); part(c[1], [[0, -53], [33, -41], [34, 5], [19, 36], [0, 51]]); part(c[3], [[0, -34], [9, -8], [30, 0], [9, 8], [0, 34], [-9, 8], [-30, 0], [-9, -8]]); part(c[0], [[0, -20], [6, -5], [18, 0], [6, 5], [0, 20], [-6, 5], [-18, 0], [-6, -5]])
  } else if (p.id === 'road') { // three wings of wind that cut through the line
    for (let i = 0; i < 3; i++) { const q = clamp((p.t - i * .07) / .42); if (q <= 0 || q >= 1) continue; const x = EASE.o(q) * 230, r = 40 + i * 9, y = -52 + i * 6; g.globalAlpha = a * clamp((1 - q) * 3); const wing = (z, d) => { const l = []; for (let k = 0; k <= 8; k++) { const b = mix(-1.35, 1.35, k / 8); l.push([x + Math.cos(b) * r * z, y + Math.sin(b) * r * 1.15 * z]) } for (let k = 8; k >= 0; k--) { const b = mix(-1.35, 1.35, k / 8); l.push([x - d + Math.cos(b) * r * z * .78, y + Math.sin(b) * r * 1.06 * z]) } return l }; part(c[3], wing(1, 14), 5); part(c[2], wing(1, 8)); part(c[0], wing(.99, 0)) }
  } else if (p.id === 'hoard') { // a coin the size of a cart comes down flat
    g.translate(0, mix(TOP - 60 - GY, -26, hit * hit)); const w = hit < 1 ? Math.abs(Math.cos(p.t * 15)) * .7 + .3 : 1, R = 34; g.scale(w, 1); const disc = (r, col, dx = 0, dy = 0) => { g.fillStyle = col; g.fill(oval(dx, dy, r)) }; disc(R + 4, INK); disc(R, c[3]); disc(R - 2, c[2], -1, -2); disc(R - 9, c[3]); disc(R - 11, '#f0a92a', -1, -1); part(c[1], [[0, -17], [5, -5], [17, 0], [5, 5], [0, 17], [-5, 5], [-17, 0], [-5, -5]])
  } else { // a hammer that swings down over his shoulder
    const q = hit * hit; g.translate(-92, -6); g.rotate(mix(-1.9, 0, q)); part('#6a4428', [[0, -6], [84, -7], [84, 7], [0, 6]], 6); part('#5a6490', [[70, -46], [112, -46], [118, -32], [118, 16], [110, 28], [72, 28], [64, 16], [64, -32]], 7); part('#343b64', [[64, -32], [70, -46], [82, -46], [82, 28], [72, 28], [64, 16]]); part('#eba92c', [[62, -14], [120, -14], [120, -2], [62, -2]]); part(c[2], [[68, 12], [114, 12], [110, 28], [72, 28]]); part(c[1], [[74, 19], [109, 19], [107, 25], [76, 25]])
  }
  g.restore()
}
/** His signature move at once: when it is tried out on the page Talents, and the one for habits whenever a habit is done. */
export function show(f, only) { if (only && (f.lens || busy(f))) return void f.dues.push({ t: .4, go: () => show(f, only) }); const s = f.sign, foe = f.E.filter(e => e.hp > 0 && e.x < f.W - 12).sort((a, b) => a.x - b.x)[0]; if (!SIGNS[s?.id] || only && !s.id.endsWith(only) || !foe || f.calm || f.lies) return; (f.dues ||= []); f.rest = Math.max(f.rest ?? 0, 2.5); signature(f, s, foe) }
