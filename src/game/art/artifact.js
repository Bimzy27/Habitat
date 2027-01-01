import { TAU, GY, TOP, ZOOM, $r, mix, clamp, hash, EASE } from './util.js'
import { oval, poly } from './brush.js'
import { FOE } from './figure.js'
import { picture } from './painted.js'
import { GLOW } from './gear.js'
import T from './pieces.json'
/* What an artifact weapon does to the air around it. Each of the three has one idea, carried through everything:
     axe    the ground cannot bear it: fire behind him, cracks of molten gold under him, and a fissure when it speaks
     bow    the dragon it was made from is still there: pale wings behind him, spirits around him, and the dragon itself
     staff  a captive eclipse: a black sun behind him, shadow under him, and night when it breaks free
   At rest it is an aura, in a blow it is more of the same, and the big move (speak) is all of it at once. Flat tones and hard edges, [core, light, main, deep].
   Only for show: the rules decide what anything is worth. */
const INK = '#12060f', NIGHT = '#0b0416', DUSK = '#1a0838'
const KINDS = { axe: GLOW.molten, bow: GLOW.moon, staff: GLOW.night }
/** Which artifact he holds, if any: axe, bow or staff. */
export const kindOfArtifact = id => id?.startsWith('aw-') ? id.split('-')[1] : ''
const of = f => kindOfArtifact(f.gear.weapon)
const fill = (g, c, p, line = 0) => { const q = p instanceof Path2D ? p : poly(p, 0); if (line) { g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = line; g.stroke(q) } g.fillStyle = c; g.fill(q) }
const wave = (f, a, b = 0) => Math.sin(f.t * a + b)

/** From a place on the painting of his weapon to where that place is now. */
function spots(f) {
  const p = f.pose(), W = f.arms(p), t = T['w-' + f.gear.weapon], [a, b] = t.ends || t.bow, l = Math.hypot(b[0] - a[0], b[1] - a[1]), r = -Math.atan2(b[1] - a[1], b[0] - a[0]), back = t.ends ? l * (/^aw-axe/.test(f.gear.weapon) ? .3 : .42) : 0
  const c = Math.cos(r), s = Math.sin(r), C = Math.cos(W.a), S = Math.sin(W.a)
  return (x, y) => { x -= a[0]; y -= a[1]; const u = (c * x - s * y - back) * W.sx, v = (s * x + c * y) * W.sy; return f.spot(p, [W.x + C * u - S * v, W.y + S * u + C * v]) }
}
/** One tongue of fire: its foot, which way it leans, how long and how wide. Two flat tones in one shape. */
function tongue(g, x, y, a, l, w, c, in_) {
  const s = Math.sin(a), k = Math.cos(a), at = (u, v) => [x + k * u - s * v, y + s * u + k * v], go = (q, col) => fill(g, col, [at(0, -w * q), at(l * .34 * q, -w * 1.05 * q), at(l * .62 * q, -w * .34 * q), at(l * q, w * .2 * q), at(l * .55 * q, w * .8 * q), at(l * .2 * q, w * 1.1 * q), at(0, w * .9 * q)])
  go(1, c); if (in_) go(.58, in_)
}
/** A spread wing from its root: three long fingers with a torn skin between them. open: 0 to 1. */
function wing(g, x, y, s, open, side, c, al = 1) {
  const a = [-2.0, -2.62, -3.2, -3.7].map((q, i) => mix(-1.9 - i * .12, q, open)), L = [118, 128, 108, 78], tip = a.map((q, i) => [Math.cos(q) * L[i] * s, Math.sin(q) * L[i] * s]), was = g.globalAlpha
  g.save(); g.translate(x, y); g.scale(side, 1); g.globalAlpha = was * al
  const skin = [[0, 0], [tip[0][0] * .52 + 9 * s, tip[0][1] * .55], tip[0]]; for (let i = 0; i < 3; i++) { const [u, v] = [tip[i], tip[i + 1]]; skin.push([mix(u[0], v[0], .3) * .8, mix(u[1], v[1], .3) * .8], [mix(u[0], v[0], .55) * .66, mix(u[1], v[1], .55) * .66], [mix(u[0], v[0], .8) * .84, mix(u[1], v[1], .8) * .84], v) } skin.push([8 * s, 16 * s])
  fill(g, c[3], skin); g.save(); g.translate(5 * s, 1 * s); g.scale(.86, .86); fill(g, c[2], skin); g.restore()
  for (const [i, t] of tip.entries()) { const d = Math.hypot(...t), nx = -t[1] / d * 3.4 * s, ny = t[0] / d * 3.4 * s; fill(g, i ? c[1] : c[0], [[nx, ny], [t[0] * .5 + nx * 1.1, t[1] * .5 + ny * 1.1], [t[0] * 1.07, t[1] * 1.07], [t[0] * .5 - nx * .7, t[1] * .5 - ny * .7], [-nx, -ny]]) } g.restore()
}
/** A black sun: the corona is a ring of points that never stands still. */
function sun(g, x, y, r, t, c, al = 1, rim = 1) {
  const n = 13, ring = (k, q, sp) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n / 2 * TAU + t * sp, d = i % 2 ? r * .98 : r * (1 + k * (.62 + .38 * Math.sin(i * 2.3 + t * q))); return [x + Math.cos(a) * d, y + Math.sin(a) * d] }), was = g.globalAlpha
  g.globalAlpha = was * al; fill(g, c[3], ring(.62, 3.1, .18)); fill(g, c[2], ring(.36, 4.3, -.26)); g.globalAlpha = was * rim; fill(g, c[1], oval(x, y, r * 1.05)); fill(g, c[3], oval(x, y, r * .97)); fill(g, DUSK, oval(x + r * .09, y - r * .07, r * .86)); g.globalAlpha = was
}
/** A bolt that jumps from one place to another. It takes a new way a dozen times a second. */
function jolt(g, [x0, y0], [x1, y1], c, w, seed) { const n = 5, d = Math.hypot(x1 - x0, y1 - y0) || 1, p = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, o = i && i < n ? (hash(seed + i) - .5) * d * .42 : 0; return [mix(x0, x1, u) - (y1 - y0) / d * o, mix(y0, y1, u) + (x1 - x0) / d * o] }); g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const [k, col] of [[3, c[3]], [1.7, c[2]], [.7, c[0]]]) { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke() } }

/* Cracks in the ground under him, as seen from the side. Made once. */
const CRACKS = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + hash(i) * .4, L = 46 + hash(i + 20) * 38, o = []; for (let j = 0; j <= 4; j++) { const u = j / 4, b = a + (hash(i * 7 + j) - .5) * .5 * u; o.push([Math.cos(b) * L * u, Math.sin(b) * L * u * .24]) } return o })
function cracks(g, x, k, c) { // k: how wide they gape
  for (const [w, col] of [[1, INK], [.66, c[3]], [.42, c[2]], [.17, c[1]]]) { g.fillStyle = col; for (const l of CRACKS) { g.beginPath(); for (let i = 0; i < l.length; i++) g.lineTo(x + l[i][0], GY + 3 + l[i][1] - 5 * k * w * (1 - i / (l.length - 1))); for (let i = l.length - 1; i >= 0; i--) g.lineTo(x + l[i][0], GY + 3 + l[i][1] + 5 * k * w * (1 - i / (l.length - 1))); g.fill() } }
}

/** What fills the sky behind everyone, while the staff has let night fall. */
export function artifactSky(f) {
  const p = f.P.find(p => p.k === 'aw' && p.id === 'night'); if (!p || f.emit) return; const g = f.g, c = KINDS.staff, u = p.t / p.life, a = clamp(p.t * 5) * clamp((1 - u) * 5)
  g.save(); g.globalAlpha = .62 * a; g.fillStyle = '#12052c'; g.fillRect(-60, TOP - 60, f.W + 120, GY - TOP + 200); g.globalAlpha = a; const x = f.W * .56, y = mix(GY - 250, GY - 330, EASE.o(clamp(u * 3))), r = 66 * EASE.s(clamp(u * 3)); if (r > 2) sun(g, x, y, r, f.t * 1.6, c); g.restore()
}
/** Three spirits that circle him at the waist, half the way behind him. */
function spirits(g, f, c, front) {
  for (let i = 0; i < 3; i++) { const a = f.t * 1.9 + i / 3 * TAU; if (Math.sin(a) > 0 !== front) continue; const at = b => [f.hx + f.c.ox + Math.cos(b) * 66, GY - 34 + f.c.jy + Math.sin(b) * 13 + Math.sin(b * 2 + i) * 6], h = at(a), L = [], R = []; for (let j = 1; j < 8; j++) { const q = at(a - j * .12), w = 5.2 * (1 - j / 8); L.push([q[0], q[1] - w]); R.unshift([q[0], q[1] + w]) } const d = Math.sin(a) > 0 ? -1 : 1; fill(g, c[front ? 2 : 3], [[h[0] + d * 7, h[1]], ...L, at(a - .98), ...R]); fill(g, c[front ? 0 : 1], oval(h[0], h[1], 4)) }
}
/** Behind him. */
export function artifactBack(f) {
  const k = of(f); if (!k || f.emit) return; const g = f.g, c = KINDS[k], x = f.hx + f.c.ox * .9, J = f.c.jy * 1.1, up = f.aw?.up ?? 0, run = f.pace, t = f.t; g.save()
  if (k === 'axe') {
    if (run < .9) { g.globalAlpha = 1 - run; cracks(g, x, .8 + wave(f, 3.1) * .14 + up * .9, c); g.globalAlpha = 1 }
    // Fire stands up behind him as one shape with many tips. When he runs it lies back.
    const n = 8, blaze = (z, o) => { const q = []; for (let i = 0; i <= n * 2; i++) { const v = i / n - 1, a = Math.PI * (1 + i / n / 2), tip = i % 2, h = tip ? 1.02 + .3 * hash(i) + .13 * Math.sin(t * (5 + i % 3) + i * 1.7 + o) + up * .22 : .6 + .07 * Math.sin(t * 7 + i + o), sway = tip ? Math.sin(t * 4.2 + i * 2.1 + o) * 7 : 0, H = -Math.sin(a) * 96 * h * z, W = Math.cos(a) * 60 * (tip ? 1.12 : .9) * mix(1, z, .7); q.push([x - 4 + W + sway - run * H * .8, GY + J + 4 - H]); void v } return q }
    fill(g, c[3], blaze(1, 0)); fill(g, c[2], blaze(.8, .5)); fill(g, c[1], blaze(.56, 1.1))
  } else if (k === 'bow') {
    const beat = wave(f, 2.3), open = .8 + beat * .16 + up * .15, s = (.86 + up * .2) * (1 - run * .08), y = GY - 62 + J + beat * 2.5, lean = -run * .35
    for (let i = 0; i < 2; i++) { const u = (t * .42 + i / 2) % 1; g.globalAlpha = (1 - u) * .9 * (1 - run * .7); g.strokeStyle = i ? c[2] : c[1]; g.lineWidth = 4.5 * (1 - u) + .6; g.stroke(oval(x, GY + 3, 22 + 62 * u, (22 + 62 * u) * .22)) } g.globalAlpha = 1
    g.save(); g.translate(x - 8, y); g.rotate(lean); wing(g, 14, 0, s * .84, open, -1, [c[1], c[2], c[2], c[3]], .62); wing(g, 0, 0, s, open, 1, c, .9); g.restore(); spirits(g, f, c, false)
  } else {
    // Shadow creeps out from under him and reaches up.
    fill(g, NIGHT, oval(x, GY + 3, 62 + wave(f, 2) * 3, 13)); for (let i = 0; i < 7; i++) { const v = i / 6 * 2 - 1, q = wave(f, 2.6 + i % 2, i * 2.2), h = 24 + 20 * hash(i) + q * 9 + up * 26, px = x + v * 56 - run * 8; fill(g, c[3], [[px - 8, GY + 5], [px - 3 + q * 5, GY - h * .6], [px + q * 11 - run * 16, GY - h - 4], [px + 3 + q * 4, GY - h * .5], [px + 8, GY + 5]]); fill(g, NIGHT, [[px - 6, GY + 6], [px - 1 + q * 5, GY - h * .5], [px + q * 11 - run * 14, GY - h + 5], [px + 2 + q * 4, GY - h * .42], [px + 6, GY + 6]]) }
    sun(g, x - 2 - run * 10, GY - 92 + J + wave(f, 1.7) * 2.5, 43 * (1 + up * .16), t, c)
  } g.restore()
}
/** Around the weapon and in front of him. */
export function artifactFront(f) {
  const k = of(f); if (!k || f.emit || f.look(f.pose()).loose) return; const g = f.g, c = KINDS[k], at = spots(f), up = f.aw?.up ?? 0, t = f.t, run = f.pace; g.save()
  if (k === 'axe') for (const [i, [x, y, l]] of [[318, 62, 26], [380, 22, 32], [452, 52, 25], [468, 150, 20], [352, 190, 17]].entries()) { // fire on the edge of the blade
    const [px, py] = at(x, y); if (py > GY - 4) continue; const q = Math.sin(t * (8 + i) + i * 2.3), h = l * (1 + q * .22 + up * .8); tongue(g, px, py, -Math.PI / 2 - run * .7 + q * .16, h, h * .2, c[2], c[1]) }
  else if (k === 'bow') { // spirits circle him, and the bow gathers light while it is drawn
    spirits(g, f, c, true); const pl = f.c.pl; if (pl > .1) { const [x, y] = f.tipAt(), r = 7 + pl * 15, w = t * 5; for (const [s, col] of [[1.3, c[3]], [1, c[2]], [.55, c[0]]]) fill(g, col, Array.from({ length: 8 }, (_, i) => { const a = w + i / 8 * TAU, d = r * s * (i % 2 ? .32 : 1); return [x + 14 + Math.cos(a) * d, y + Math.sin(a) * d] })) }
  } else { // splinters of night circle the head of the staff, and it spits
    const [x, y] = at(382, 128), n = 5; for (let i = 0; i < n; i++) { const a = -t * 1.7 + i / n * TAU, r = 42 + wave(f, 3, i) * 3 + up * 14, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .62, s = 5.5 + i % 2 * 2.5; for (const [q, col] of [[1.5, c[2]], [1, NIGHT]]) fill(g, col, [[px, py - s * 1.5 * q], [px + s * .75 * q, py], [px, py + s * 1.5 * q], [px - s * .75 * q, py]]) }
    const beat = Math.floor(t * 12); if (hash(beat >> 1) > .55 - up) { const a = hash(beat >> 2) * TAU; jolt(g, [x, y], [x + Math.cos(a) * 52, y + Math.sin(a) * 44], c, 1.5, beat) }
  } g.restore()
}

// ---- over time
const show = (f, id, x, y, life, o = {}) => f.p({ k: 'aw', id, x, y, life, s: 1, rot: 0, seed: $r(99), ...o })
const later = (f, t, go) => f.aw.due.push({ t, go })
export function artifactStep(f, dt) {
  const k = of(f); if (!k) { f.aw = null; return } const a = f.aw ||= { up: 0, n: 0, due: [], rest: 0 }, c = KINDS[k]; a.up *= Math.exp(-dt * 1.6); a.rest -= dt; for (const d of a.due) d.t -= dt; for (const d of a.due.filter(d => d.t <= 0)) d.go(); a.due = a.due.filter(d => d.t > 0); if (f.calm || f.lies) return
  const often = n => Math.random() < dt * n * (f.lite ? .5 : 1), x = f.hx + f.c.ox
  if (k === 'axe') { if (often(7)) { const [px, py] = spots(f)($r(330, 440), $r(110, 170)); show(f, 'drop', px, py, 1.1, { g: 620, vx: -$r(0, 20), s: $r(2.6, 4.4) }) } if (often(16)) f.p({ k: 'shard', c: c[Math.random() < .5 ? 1 : 2], x: x + $r(-52, 46), y: GY - $r(0, 40), vx: $r(-26, 20), vy: -$r(60, 170), s: $r(1.8, 4), rot: $r(TAU), vr: $r(-6, 6), life: $r(.7, 1.4) }) }
  else if (k === 'bow') { if (often(7)) show(f, 'feather', x + $r(-110, 60), GY - $r(70, 170), 1.7, { vy: $r(16, 34), vx: -$r(4, 26), s: $r(5, 9) }); if (often(6)) f.twinkle(x + $r(-90, 60), GY - $r(10, 150), c[1], 8) }
  else { if (often(15)) { const q = $r(TAU), d = $r(70, 110); f.p({ k: 'shard', c: Math.random() < .5 ? c[2] : c[3], x: x + Math.cos(q) * d, y: GY - 78 + Math.sin(q) * d * .8, vx: -Math.cos(q) * d * 1.5, vy: -Math.sin(q) * d * 1.2, s: $r(2, 4.4), rot: $r(TAU), vr: 5, life: .62 }) } }
  for (const p of f.P) if (p.k === 'aw' && p.id === 'drop' && p.y > GY && p.vy > 0) { p.t = p.life; show(f, 'splash', p.x, GY + 2, .32, { s: p.s / 3.4 }) }
}
/** A swing has begun: fire follows it round. */
export function artifactSwing(f, arc) { if (of(f) === 'axe') show(f, 'fan', arc.x, arc.y, .36, { ...arc, k: 'aw', id: 'fan', t: 0, life: .36 }) }
/** One of his own blows has landed. After enough of them the weapon speaks. */
export function artifactHit(f, e, crit) {
  const k = of(f), a = f.aw; if (!k || !a || f.calm) return; const x = e.x, y = GY - e.z - FOE[e.k].h * e.s; a.up = Math.min(1, a.up + (crit ? .3 : .1))
  if (a.rest <= 0 || crit) { a.rest = .16; if (k === 'axe') { show(f, 'gash', x, y, .3, { rot: $r(-.9, -.3), s: crit ? 1.35 : 1 }); show(f, 'geyser', x, GY + 2, .55, { s: crit ? 1.25 : .8 }) } else show(f, k === 'bow' ? 'moons' : 'swallow', x, y, k === 'bow' ? .42 : .5, { s: crit ? 1.35 : 1 }) }
  if (++a.n >= 16) speak(f)
}
/** The big move, after a habit or after enough blows. */
export function speak(f) {
  const k = of(f); if (!k) return; const a = f.aw ||= { up: 0, n: 0, due: [], rest: 0 }; a.n = -6; a.up = 1; const all = (from, to, d, o) => { for (const e of f.E) if (e.hp > 0 && e.x > from && e.x < to) { f.hurt(e, d, { proc: 1, ...o }) } }
  if (k === 'axe') { const x = f.hx + 110; show(f, 'verdict', x, GY, .95); f.ring('slam'); later(f, .42, () => { f.ring('slam'); f.shake = 15; f.flash = .12; f.zoom = Math.max(f.zoom, 1.3); show(f, 'fissure', x - 20, GY + 2, 1.3, { w: 430 }); all(f.hx, x + 70, 5, { up: 260, push: 120 }) }); for (let i = 0; i < 6; i++) later(f, .48 + i * .07, () => { const q = x + 30 + i * 62; show(f, 'geyser', q, GY + 2, .8, { s: 2 - i * .12 }); all(q - 34, q + 40, 3, { up: 240, push: 60 }) }) }
  else if (k === 'bow') { show(f, 'dragon', f.hx - 190, GY - 128, 1.35, { vx: 780, hold: 1 }); f.ring('boom'); for (let i = 0; i < 4; i++) later(f, .28 + i * .15, () => { const q = f.hx - 120 + (.28 + i * .15) * 780; f.shake = Math.max(f.shake, 8); all(f.hx, q + 60, 2.2, { push: 210, up: 120 }); f.many(5, () => ({ k: 'aw', id: 'feather', seed: $r(99), x: q + $r(-60, 20), y: GY - $r(60, 170), vx: $r(40, 190), vy: $r(-20, 50), d: 1.6, s: $r(6, 12), life: $r(.8, 1.5) })) }) }
  else { show(f, 'night', f.hx, GY, 2.1, { still: 1 }); f.ring('bolt'); for (let i = 0; i < 5; i++) later(f, .5 + i * .2, () => { const live = f.E.filter(e => e.hp > 0 && e.x < f.W), e = live[i % (live.length || 1)], q = e ? e.x : f.hx + 110 + i * 60; f.ring('slam'); f.shake = Math.max(f.shake, 9); show(f, 'pillar', q, GY + 2, .6); all(q - 46, q + 46, 3.4, { up: 130 }) }) }
}
/** His arrows and bolts. Says whether it drew one. */
export function artifactMissile(f, s) {
  const k = of(f); if (k !== 'bow' && k !== 'staff') return false; if (f.emit) return true; const g = f.g, c = KINDS[k], q = s.s || 1, b = Math.sin(f.t * 30) * 3; g.save(); g.translate(s.x, s.y); g.rotate(s.a)
  if (k === 'bow') { fill(g, c[3], [[-96, b * .6], [-20, -7], [10, -4], [10, 4], [-20, 7]]); fill(g, c[2], [[-70, -b * .4], [-16, -4.4], [10, -3], [10, 3], [-16, 4.4]]); for (const m of [1, -1]) { fill(g, c[2], [[4, 0], [-10, m * 9], [-36, m * (21 + b)], [-28, m * 9], [-40, m * 8], [-18, 0]]); fill(g, c[1], [[4, 0], [-10, m * 7], [-30, m * (16 + b)], [-22, m * 4]]) } fill(g, c[0], [[-6, -6.5], [26, 0], [-6, 6.5], [0, 0]], 2.4) }
  else { const r = 11 * q; fill(g, c[3], [[-r * 6, b], [-r * .6, -r * 1.25], [-r * .6, r * 1.25]]); fill(g, c[2], [[-r * 4, -b], [-r * .6, -r * .85], [-r * .6, r * .85]]); sun(g, 0, 0, r, f.t * 7, c) } g.restore(); return true
}

// ---- what flies about. p.t from its start, in seconds.
export function drawArtifact(g, p) {
  const u = p.t / p.life, f = 1 - u, a = g.globalAlpha, s = p.s; g.save(); g.translate(p.x, p.y)
  const DRAW = {
    drop() { const c = KINDS.axe; fill(g, c[2], [[0, -s * 2.6], [s, 0], [0, s * 1.2], [-s, 0]]); fill(g, c[1], oval(0, -.2, s * .5)) },
    splash() { const c = KINDS.axe, w = 13 * s * EASE.o(u); fill(g, c[2], oval(0, 0, w + 3, (w + 3) * .28 * f)); for (const m of [-1, 0, 1]) fill(g, c[1], oval(m * w, -Math.sin(Math.PI * u) * (9 - Math.abs(m) * 3), 2 * f * s)) },
    feather() { const c = KINDS.bow; g.globalAlpha = a * clamp(f * 2.4) * clamp(p.t * 6); g.rotate(Math.sin(p.t * 3 + p.seed) * .8); fill(g, c[2], [[-s * 1.8, 0], [-s * .4, -s * .55], [s * 1.5, -s * .1], [s * .2, s * .45]]); fill(g, c[0], [[-s * 1.8, 0], [s * 1.5, -s * .1], [s * .1, s * .14]]) },
    fan() { // tongues along the way of the blade, the newest the longest
      const c = KINDS.axe, over = new Path2D(); over.rect(-400, -400, 800, 400 + GY - p.y + 3); g.clip(over); const grow = EASE.s(clamp(u * 2.4)), N = 11; g.scale(1, p.f); for (const [q, c0, c1] of [[1, c[3], null], [.7, c[2], c[1]]]) for (let i = 0; i < N; i++) { const v = i / (N - 1); if (v > grow) break; const h = mix(p.a0, p.a1, v), d = Math.sign(p.a1 - p.a0), l = (18 + 40 * v) * f * q * (1 + .3 * hash(i + p.seed)), r = p.r * .92; if (l > 1) tongue(g, Math.cos(h) * r, Math.sin(h) * r, h - d * .85, l * 1.3, l * .24, c0, c1) } },
    gash() { const c = KINDS.axe, l = 52 * s * EASE.s(clamp(u * 5)), w = 6.5 * s * (1 - EASE.i(u)); g.rotate(p.rot); const q = k => [[-l, 0], [-l * .4, -w * k * .7], [-l * .1, -w * k * 1.2], [l * .3, -w * k * .6], [l, 0], [l * .42, w * k], [0, w * k * .6], [-l * .5, w * k]]; fill(g, c[3], q(1.5), 3); fill(g, c[2], q(1)); fill(g, c[1], q(.55)); fill(g, c[0], q(.2)) },
    geyser() { const c = KINDS.axe, h = Math.sin(Math.PI * clamp(u * 1.05) ** .55), n = 5; if (h > .02) for (const [q, c0, c1] of [[1, c[3], null], [.74, c[2], c[1]]]) for (let i = 0; i < n; i++) { const v = i / (n - 1) * 2 - 1; tongue(g, v * 15 * s, 2, -Math.PI / 2 + v * .32, (30 + 40 * (1 - v * v) * (.8 + .4 * hash(i + p.seed))) * s * h * q, 7.5 * s * q * (.4 + .6 * h), c0, c1) } },
    verdict() { // the axe itself, as tall as the sky, comes down
      const i = picture('w-aw-axe-4'); if (!i) return; const q = clamp(p.t / .42), z = 350, turn = mix(-1.25, .84, EASE.i(q)), c = KINDS.axe, over = new Path2D(); over.rect(-500, -900, 1600, 908); g.clip(over); g.globalAlpha = a * clamp(p.t * 7) * clamp(f * 2.6); g.translate(-46, -52); g.rotate(turn); g.translate(-z * .2, -z * .82); if (q < 1) { const b = EASE.i(q); g.save(); g.globalAlpha *= b; g.translate(z * .74, z * .2); for (const [k, c0, c1] of [[1, c[3], null], [.7, c[2], c[1]]]) for (let j = 0; j < 7; j++) tongue(g, (j - 3) * 21, (3 - j) * 21, -2.36, (120 + 30 * Math.sin(j * 2 + p.t * 30)) * k * b, 17 * k, c0, c1); g.restore() } g.drawImage(i, 0, 0, z, z) },
    fissure() { const c = KINDS.axe, l = p.w * EASE.o(clamp(u * 2.6)), k = clamp(f * 2.2), n = 16; for (const [w, col] of [[11, INK], [7.6, c[3]], [4.8, c[2]], [2, c[1]]]) { const A = [], B = []; for (let i = 0; i <= n; i++) { const v = i / n, x = l * v, y = (hash(i * 3 + p.seed) - .5) * 9, h = w * k * (1 - v * .8) * (i ? 1 : .2); A.push([x, y - h * .8]); B.unshift([x, y + h * .8]) } fill(g, col, [...A, ...B]) } },
    moons() { const c = KINDS.bow, k = EASE.s(clamp(u * 3)); for (const [q, c0] of [[1, c[3]], [.84, c[2]], [.5, c[1]]]) for (const m of [1, -1]) { const r = 44 * s * k, w = 15 * s * f * q; g.save(); g.rotate(m * .75 + p.seed); const o = [], i = []; for (let j = 0; j <= 10; j++) { const v = j / 10, h = mix(-1.25, 1.25, v) * (q + .1), b = Math.sin(Math.PI * v) * w; o.push([Math.cos(h) * (r + b * .4) - r * .5, Math.sin(h) * r]); i.unshift([Math.cos(h) * (r - b) - r * .5, Math.sin(h) * r]) } fill(g, c0, [...o, ...i]); g.restore() } },
    swallow() { // everything is drawn in, then a ring runs out
      const c = KINDS.staff, r = 27 * s * (u < .5 ? EASE.s(u * 2) : 1 - EASE.i((u - .5) * 2)); if (r > 1) sun(g, 0, 0, r, p.t * 9 + p.seed, c); const q = clamp((u - .4) / .6); if (q > 0 && q < 1) for (const [w, col] of [[9, c[3]], [5, c[2]], [1.8, c[0]]]) { g.strokeStyle = col; g.lineWidth = w * (1 - q); g.stroke(oval(0, 0, 14 + 46 * s * EASE.o(q))) } },
    pillar() { const c = KINDS.staff, w = 30 * EASE.s(clamp(u * 7)) * (1 - EASE.i(clamp((u - .25) / .75))), y = TOP - 60 - GY; if (w > .4) { for (const [k, col] of [[1.5, c[3]], [1, c[2]], [.62, c[1]], [.3, NIGHT]]) fill(g, col, [[-w * k * .62, y], [w * k * .62, y], [w * k, 0], [0, 9 * k], [-w * k, 0]]); for (const m of [-1, 1]) jolt(g, [m * w * 1.2, y * .6], [m * w * 1.5, 0], c, 1.6, Math.floor(p.t * 16) + m * 7) } const q = EASE.o(u), R = 24 + 66 * q; for (const [k, col] of [[9, INK], [6, c[2]], [2, c[1]]]) { g.strokeStyle = col; g.lineWidth = k * f; g.stroke(oval(0, 0, R, R * .22)) } },
    dragon() { // pale and hollow, with long wings. It flies through whoever stands there
      const c = KINDS.bow, b = Math.sin(p.t * 13), z = 1.55, n = 12, back = []; g.globalAlpha = a * .94 * clamp(p.t * 6) * clamp(f * 5); g.scale(z, z); const Y = i => Math.sin(p.t * 9 - i * .62) * (3 + i * .9); wing(g, -6, Y(1) - 4, .98, .55 + b * .45, 1, [c[2], c[2], c[3], c[3]], .85)
      for (const [q, col] of [[1, c[3]], [.72, c[2]], [.3, c[1]]]) { const A = [], B = []; for (let i = 0; i <= n; i++) { const w = (i < 3 ? 7 + i * 3.2 : 16.5 * (1 - (i - 3) / (n - 3)) + .4) * q; A.push([34 - i * 15, Y(i) - w]); B.unshift([34 - i * 15, Y(i) + w]) } fill(g, col, [...A, ...B]) } for (let i = 2; i < 10; i++) back.push([34 - i * 15, Y(i) - 12 + i * .7]); for (const [x, y] of back) fill(g, c[1], [[x + 5, y + 2], [x - 7, y - 9], [x - 4, y + 3]])
      g.save(); g.translate(36, Y(0)); fill(g, c[3], [[-10, -9], [6, -15], [22, -9], [47, -4], [50, 2], [30, 4], [46, 9], [38, 13], [16, 12], [-2, 11]]); fill(g, c[2], [[-8, -7], [6, -12], [22, -7], [44, -3], [45, 0], [22, 2], [38, 9], [16, 9], [-2, 8]]); for (const m of [0, 7]) fill(g, c[1], [[4 - m, -12], [-20 - m, -25 + m * .4], [-40 - m, -22 + m], [-14 - m, -14 + m * .4], [-6 - m, -6]]); fill(g, INK, [[11, -7], [24, -4], [14, -1]]); fill(g, c[0], [[13, -6], [22, -3.8], [15, -2]]); for (const x of [30, 37, 43]) fill(g, c[0], [[x - 2, 1], [x + 2, 1], [x + .6, 6]]); g.restore()
      wing(g, 2, Y(1) - 3, 1.1, .55 + b * .45, 1, c, .95) }
  }; DRAW[p.id]?.(); g.restore()
}
void ZOOM
