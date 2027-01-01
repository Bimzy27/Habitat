import { TAU, GY, TOP, ZOOM, $r, mix, clamp, hash, EASE } from './util.js'
import { oval, poly } from './brush.js'
import { FOE } from './figure.js'
import { need, picture } from './painted.js'
import { GLOW } from './gear.js'
import T from './pieces.json'
/* What an artifact weapon does to the air around it. Each of the three has one idea, carried through everything:
     axe    the ground cannot bear it: fire behind him, cracks of molten gold under him, and a fissure when it speaks
     bow    the dragon it was made from is still there: pale wings behind him, spirits around him, and the dragon itself
     staff  a captive eclipse: a black sun behind him, shadow under him, and night when it breaks free
   At rest it is an aura, in a blow it is more of the same, and the big move (speak) is all of it at once. Fire, wings, the black sun, the shadow and the dragon are paintings (aura-*),
   because drawn in flat shapes they looked clunky next to the figures. What is small and quick is drawn, in flat tones: [core, light, main, deep]. With each of its four forms there is more of it.
   Only for show: the rules decide what anything is worth. */
const INK = '#12060f', NIGHT = '#0b0416', DUSK = '#1a0838'
const KINDS = { axe: GLOW.molten, bow: GLOW.moon, staff: GLOW.night }
/** Which artifact he holds, if any: axe, bow or staff. */
export const kindOfArtifact = id => id?.startsWith('aw-') ? id.split('-')[1] : ''
const of = f => kindOfArtifact(f.gear.weapon)
/** How much of it there is: nothing behind him in the first form, all of it in the last. */
const FORMS = [0, 0, .62, .82, 1], form = f => +f.gear.weapon.slice(-1), great = f => FORMS[form(f)] ?? 1
/** Great talents of his tree that show in the fight, by their ids in rules/artifact.ts. */
const has = (f, id) => !!f.boon?.includes(id)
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
/* The paintings. They are asked for by themselves the first time one is missing, and until they are there nothing stands in for them. */
const four = n => [0, 1, 2, 3].map(i => `aura-${n}-${i}`), PAINTED = { axe: four('fire'), bow: ['aura-wing', 'aura-dragon-0', 'aura-dragon-1', 'aura-dragon-2'], staff: ['aura-disc', 'aura-corona', ...four('shadow')] }
export const auraPieces = gear => PAINTED[kindOfArtifact(gear.weapon)] ?? []
let asked = ''
const ready = k => { if (PAINTED[k].every(n => picture(n))) { asked = ''; return true } if (asked !== k) { asked = k; need(PAINTED[k]).then(() => { asked = '' }, () => {}) } return false }
/** One of the four pictures of something that moves, standing on x, y. lean: how far its top is blown back. */
function stand(g, n, i, x, y, w, h, lean = 0, flip = 1) { const p = picture(`aura-${n}-${(i % 4 + 4) % 4}`); if (!p) return; g.save(); g.transform(flip, 0, -lean, 1, x, y); g.drawImage(p, -w / 2, -h, w, h); g.restore() }
/** The wing of the dragon, from its shoulder. a: how far it is raised, wide: how far it is spread. */
function wing(g, x, y, s, a, wide, side, al = 1) { const p = picture('aura-wing'); if (!p) return; const w = 128 * s, h = w * p.height / p.width, was = g.globalAlpha; g.save(); g.globalAlpha = was * al; g.translate(x, y); g.scale(side * wide, 1); g.rotate(a); g.drawImage(p, -w * .93, -h * .78, w, h); g.restore() }
/** A black sun. Its corona turns slowly, and a second one behind it turns the other way, so it never looks like a wheel. */
function sun(g, x, y, r, t, al = 1) {
  const d = picture('aura-disc'), c = picture('aura-corona'), was = g.globalAlpha; if (!d || !c) return; g.save(); g.translate(x, y); const R = r * 2.11
  for (const [k, a, q] of [[1.12, .55, -t * .35 + 1], [1 + Math.sin(t * 2.1) * .03, 1, t * .5]]) { g.save(); g.globalAlpha = was * al * a; g.rotate(q); if (k > 1.1) g.scale(-1, 1); g.drawImage(c, -R * k, -R * k, R * 2 * k, R * 2 * k); g.restore() }
  g.globalAlpha = was * al; g.rotate(-t * .8); g.drawImage(d, -r * 1.03, -r * 1.03, r * 2.06, r * 2.06); g.restore()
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
  const p = f.P.find(p => p.k === 'aw' && p.id === 'night'); if (!p || f.emit) return; const g = f.g, u = p.t / p.life, a = clamp(p.t * 5) * clamp((1 - u) * 5)
  g.save(); g.globalAlpha = .62 * a; g.fillStyle = '#12052c'; g.fillRect(-60, TOP - 60, f.W + 120, GY - TOP + 200); g.globalAlpha = a; const x = f.W * .56, y = mix(GY - 250, GY - 330, EASE.o(clamp(u * 3))), r = 66 * EASE.s(clamp(u * 3)); if (r > 2) sun(g, x, y, r, f.t * 1.6); g.restore()
}
/** Three spirits that circle him at the waist, half the way behind him. */
function spirits(g, f, c, front) {
  const n = Math.min(3, form(f)); for (let i = 0; i < n; i++) { const a = f.t * 1.9 + i / n * TAU; if (Math.sin(a) > 0 !== front) continue; const at = b => [f.hx + f.c.ox + Math.cos(b) * 66, GY - 34 + f.c.jy + Math.sin(b) * 13 + Math.sin(b * 2 + i) * 6], h = at(a), L = [], R = []; for (let j = 1; j < 8; j++) { const q = at(a - j * .12), w = 5.2 * (1 - j / 8); L.push([q[0], q[1] - w]); R.unshift([q[0], q[1] + w]) } const d = Math.sin(a) > 0 ? -1 : 1; fill(g, c[front ? 2 : 3], [[h[0] + d * 7, h[1]], ...L, at(a - .98), ...R]); fill(g, c[front ? 0 : 1], oval(h[0], h[1], 4)) }
}
/** Behind him. */
export function artifactBack(f) {
  const k = of(f); if (!k || f.emit) return; const q = great(f); ready(k); const g = f.g, c = KINDS[k], x = f.hx + f.c.ox * .9, J = f.c.jy * 1.1, up = f.aw?.up ?? 0, run = f.pace, t = f.t, i = Math.floor(t * 10); g.save()
  if (k === 'axe') {
    if (run < .9) { g.globalAlpha = 1 - run; cracks(g, x, .5 + q * .3 + wave(f, 3.1) * .14 + up * .9, c); g.globalAlpha = 1 }
    // Two fires, one behind the other and out of step. When he runs they lie back.
    if (q) { const w = 172 * q, h = 150 * q * (1 + up * .2); g.globalAlpha = .7; stand(g, 'fire', i + 2, x - 6 - run * 14, GY + 5 + J, w * 1.16, h * (1.14 + wave(f, 5) * .03), run * .55, -1); g.globalAlpha = 1; stand(g, 'fire', i, x - 4 - run * 8, GY + 7 + J, w, h * (.86 + wave(f, 6.3, 1) * .04), run * .7) }
  } else if (k === 'bow') {
    const beat = wave(f, 2.3), y = GY - 46 + J + beat * 2
    for (let i = 0; i < 2; i++) { const u = (t * .42 + i / 2) % 1; g.globalAlpha = (1 - u) * .9 * (1 - run * .7); g.strokeStyle = i ? c[2] : c[1]; g.lineWidth = 4.5 * (1 - u) + .6; g.stroke(oval(x, GY + 3, 22 + 62 * u, (22 + 62 * u) * .22)) } g.globalAlpha = 1
    // The further one is smaller and darker, and when he runs both lie back.
    if (q) { const s = q * (1 + up * .16), a = beat * .09 - up * .12 - run * .2; wing(g, x + 8, y - 2, s * .9, a + .1, (.74 + beat * .06) * (1 - run * .3), -1, .72); wing(g, x - 6, y, s, a, .96 + beat * .05, 1) } spirits(g, f, c, false)
  } else {
    fill(g, NIGHT, oval(x, GY + 3, (50 + 14 * q) + wave(f, 2) * 3, 12)); if (q) { sun(g, x - 2 - run * 10, GY - 92 * mix(.8, 1, q) + J + wave(f, 1.7) * 2.5, 37 * q * (1 + up * .16), t); stand(g, 'shadow', Math.floor(t * 7), x - run * 8, GY + 9, 158 * mix(.8, 1, q), 84 * q * (1 + up * .35), run * .5) }
  } g.restore()
}
/** Where the head of the staff is on its painting, in each form. */
const HEAD = [0, [442, 94], [425, 100], [410, 106], [382, 128]]
/** Around the weapon and in front of him. */
export function artifactFront(f) {
  const k = of(f); if (!k || f.emit || f.look(f.pose()).loose) return; const g = f.g, c = KINDS[k], at = spots(f), up = f.aw?.up ?? 0, t = f.t, run = f.pace; g.save()
  if (k === 'axe') { if (great(f)) for (const [i, [x, y, l]] of [[318, 62, 26], [380, 22, 32], [452, 52, 25], [468, 150, 20], [352, 190, 17]].entries()) { // fire on the edge of the blade
    const [px, py] = at(x, y); if (py > GY - 4) continue; const q = Math.sin(t * (8 + i) + i * 2.3), h = l * .8 * (1 + q * .16 + up * .8) * mix(.6, 1, great(f)); stand(g, 'fire', Math.floor(t * 11) + i, px, py + h * .1, h * 1.05, h, run * .8, i % 2 ? 1 : -1) } }
  else if (k === 'bow') { // spirits circle him, and the bow gathers light while it is drawn
    spirits(g, f, c, true); const pl = f.c.pl; if (pl > .1) { const [x, y] = f.tipAt(), r = 7 + pl * 15, w = t * 5; for (const [s, col] of [[1.3, c[3]], [1, c[2]], [.55, c[0]]]) fill(g, col, Array.from({ length: 8 }, (_, i) => { const a = w + i / 8 * TAU, d = r * s * (i % 2 ? .32 : 1); return [x + 14 + Math.cos(a) * d, y + Math.sin(a) * d] })) }
  } else { // splinters of night circle the head of the staff, and it spits
    const [x, y] = at(...HEAD[form(f)] || HEAD[4]), n = form(f) + 1; for (let i = 0; i < n; i++) { const a = -t * 1.7 + i / n * TAU, r = 42 + wave(f, 3, i) * 3 + up * 14, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .62, s = 5.5 + i % 2 * 2.5; for (const [q, col] of [[1.5, c[2]], [1, NIGHT]]) fill(g, col, [[px, py - s * 1.5 * q], [px + s * .75 * q, py], [px, py + s * 1.5 * q], [px - s * .75 * q, py]]) }
    const beat = Math.floor(t * 12); if (hash(beat >> 1) > .55 - up) { const a = hash(beat >> 2) * TAU; jolt(g, [x, y], [x + Math.cos(a) * 52, y + Math.sin(a) * 44], c, 1.5, beat) }
  } g.restore()
}

// ---- over time
const show = (f, id, x, y, life, o = {}) => f.p({ k: 'aw', id, x, y, life, s: 1, rot: 0, seed: $r(99), ...o })
const later = (f, t, go) => f.aw.due.push({ t, go })
export function artifactStep(f, dt) {
  const k = of(f); if (!k) { f.aw = null; return } const a = f.aw ||= { up: 0, n: 0, due: [], rest: 0 }, c = KINDS[k]; a.up *= Math.exp(-dt * 1.6); a.rest -= dt; for (const d of a.due) d.t -= dt; for (const d of a.due.filter(d => d.t <= 0)) d.go(); a.due = a.due.filter(d => d.t > 0); if (f.calm || f.lies) return
  const often = n => Math.random() < dt * n * (f.lite ? .5 : 1) * (.25 + .75 * great(f)), x = f.hx + f.c.ox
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
  if (crit && k === 'axe' && has(f, 'axe-0-4') && !a.ghost) { a.ghost = 1; later(f, .2, () => { a.ghost = 0; show(f, 'ghost', f.hx + f.c.ox + 20, GY - 46, .42, { w: f.gear.weapon }); later(f, .16, () => { if (e.hp > 0) { f.ring('slam'); f.hurt(e, 1.6, { proc: 1, push: 120 }) } }) }) } // Second Argument
  if (k === 'bow' && e.hp <= 0 && has(f, 'bow-0-2')) { const next = f.E.find(o => o.hp > 0 && o.x > e.x && o.x < f.W + 40); if (next) f.shots.push({ k: 'arrow', x: e.x + 12, y: GY - 42, vx: 900, vy: 0, a: 0, t: 0, life: .7, d: 1.4, proc: 1, h: new Set([e]) }) } // Long Goodbye
  if (++a.n >= (has(f, k + '-0-2') && k !== 'bow' ? 7 : 16)) speak(f) // Closing Word and Lights Out
}
/** The first wave after a boss: a storm of arrows (Dark Sky). */
export function artifactWave(f, wave, was) {
  if (of(f) !== 'bow' || f.calm || !has(f, 'bow-0-4') || wave <= was || wave % 10 !== 1) return; f.aw ||= { up: 0, n: 0, due: [], rest: 0 }; f.aw.up = 1
  for (let i = 0; i < 16; i++) later(f, .5 + i * .05, () => { if (i % 4 === 0) f.ring('bow'); const q = f.E.find(e => e.hp > 0 && e.x < f.W + 60)?.x ?? f.hx + 200; f.shots.push({ k: 'arrow', x: q + $r(-70, 90) - 230, y: TOP - 30, vx: 330, vy: 860, a: 1.2, t: 0, life: 1.2, d: 1.6, s: 1, proc: 1, h: new Set() }) })
}
/** The artifact he carries, in whichever stance he stands just now. */
const carried = f => [f.gear, ...Object.values(f.kits ?? {}).map(a => a.gear)].map(g => g?.weapon).find(w => kindOfArtifact(w))
/** The big move, after a habit or after enough blows. It comes in every stance, and is bigger in each form. */
export function speak(f) {
  const w = carried(f), k = kindOfArtifact(w); if (!k || !ready(k)) return; const a = f.aw ||= { up: 0, n: 0, due: [], rest: 0 }, big = .7 + .1 * (+w.slice(-1) - 1); a.n = -6; a.up = 1; const all = (from, to, d, o) => { for (const e of f.E) if (e.hp > 0 && e.x > from && e.x < to) { f.hurt(e, d, { proc: 1, ...o }) } }
  if (k === 'axe') { const x = f.hx + 110; show(f, 'verdict', x, GY, .95, { w, s: big }); f.ring('slam'); later(f, .42, () => { f.ring('slam'); f.shake = 15; f.flash = .12; f.zoom = Math.max(f.zoom, 1.3); show(f, 'fissure', x - 20, GY + 2, 1.3, { w: 430 * big }); all(f.hx, x + 70, 5, { up: 260, push: 120 }) }); for (let i = 0; i < 2 + +w.slice(-1); i++) later(f, .48 + i * .07, () => { const q = x + 30 + i * 62; show(f, 'geyser', q, GY + 2, .8, { s: (2 - i * .12) * big }); all(q - 34, q + 40, 3, { up: 240, push: 60 }) }) }
  else if (k === 'bow') { show(f, 'dragon', f.hx - 190, GY - 128, 1.35, { vx: 780, hold: 1, s: big }); f.ring('boom'); for (let i = 0; i < 4; i++) later(f, .28 + i * .15, () => { const q = f.hx - 120 + (.28 + i * .15) * 780; f.shake = Math.max(f.shake, 8); all(f.hx, q + 60, 2.2, { push: 210, up: 120 }); f.many(5, () => ({ k: 'aw', id: 'feather', seed: $r(99), x: q + $r(-60, 20), y: GY - $r(60, 170), vx: $r(40, 190), vy: $r(-20, 50), d: 1.6, s: $r(6, 12), life: $r(.8, 1.5) })) }) }
  else { show(f, 'night', f.hx, GY, 2.1, { still: 1 }); f.ring('bolt'); const n = Math.min(f.lite ? 3 : 5, 1 + +w.slice(-1)); for (let i = 0; i < n; i++) later(f, .5 + i * .2, () => { const live = f.E.filter(e => e.hp > 0 && e.x < f.W), e = live[i % (live.length || 1)], q = e ? e.x : f.hx + 110 + i * 60; f.ring('slam'); f.shake = Math.max(f.shake, 9); show(f, 'pillar', q, GY + 2, .6, { s: big }); all(q - 46, q + 46, 3.4, { up: 130 }) }); if (has(f, 'staff-0-4')) later(f, .75 + n * .2, () => { const q = f.hx + 170; f.ring('slam'); f.shake = 14; f.flash = .12; show(f, 'pillar', q, GY + 2, .8, { s: 2.2 }); all(f.hx, f.W, 5, { up: 200, push: 90 }) }) } // Second Moon
}
/** His arrows and bolts. Says whether it drew one. */
export function artifactMissile(f, s) {
  const k = of(f); if (k !== 'bow' && k !== 'staff') return false; if (f.emit) return true; const g = f.g, c = KINDS[k], q = s.s || 1, b = Math.sin(f.t * 30) * 3; g.save(); g.translate(s.x, s.y); g.rotate(s.a)
  if (k === 'bow') { fill(g, c[3], [[-96, b * .6], [-20, -7], [10, -4], [10, 4], [-20, 7]]); fill(g, c[2], [[-70, -b * .4], [-16, -4.4], [10, -3], [10, 3], [-16, 4.4]]); for (const m of [1, -1]) { fill(g, c[2], [[4, 0], [-10, m * 9], [-36, m * (21 + b)], [-28, m * 9], [-40, m * 8], [-18, 0]]); fill(g, c[1], [[4, 0], [-10, m * 7], [-30, m * (16 + b)], [-22, m * 4]]) } fill(g, c[0], [[-6, -6.5], [26, 0], [-6, 6.5], [0, 0]], 2.4) }
  else { const r = 11 * q; fill(g, c[3], [[-r * 6, b], [-r * .6, -r * 1.25], [-r * .6, r * 1.25]]); fill(g, c[2], [[-r * 4, -b], [-r * .6, -r * .85], [-r * .6, r * .85]]); sun(g, 0, 0, r, f.t * 7) } g.restore(); return true
}

// ---- what flies about. p.t from its start, in seconds.
export function drawArtifact(g, p) {
  const u = p.t / p.life, f = 1 - u, a = g.globalAlpha, s = p.s; g.save(); g.translate(p.x, p.y)
  const DRAW = {
    drop() { const c = KINDS.axe; fill(g, c[2], [[0, -s * 2.6], [s, 0], [0, s * 1.2], [-s, 0]]); fill(g, c[1], oval(0, -.2, s * .5)) },
    splash() { const c = KINDS.axe, w = 13 * s * EASE.o(u); fill(g, c[2], oval(0, 0, w + 3, (w + 3) * .28 * f)); for (const m of [-1, 0, 1]) fill(g, c[1], oval(m * w, -Math.sin(Math.PI * u) * (9 - Math.abs(m) * 3), 2 * f * s)) },
    feather() { const c = KINDS.bow; g.globalAlpha = a * clamp(f * 2.4) * clamp(p.t * 6); g.rotate(Math.sin(p.t * 3 + p.seed) * .8); fill(g, c[2], [[-s * 1.8, 0], [-s * .4, -s * .55], [s * 1.5, -s * .1], [s * .2, s * .45]]); fill(g, c[0], [[-s * 1.8, 0], [s * 1.5, -s * .1], [s * .1, s * .14]]) },
    fan() { // fire along the way of the blade, the newest the largest
      const over = new Path2D(); over.rect(-400, -400, 800, 400 + GY - p.y + 3); g.clip(over); const grow = EASE.s(clamp(u * 2.4)), N = 7, d = Math.sign(p.a1 - p.a0); g.scale(1, p.f); for (let i = 0; i < N; i++) { const v = i / (N - 1); if (v > grow) break; const h = mix(p.a0, p.a1, v), l = (34 + 44 * v) * f * (1 + .3 * hash(i + p.seed)), r = p.r * .84; if (l < 2) continue; g.save(); g.translate(Math.cos(h) * r, Math.sin(h) * r); g.rotate(h + Math.PI / 2 - d * .5); stand(g, 'fire', Math.floor(p.t * 16) + i, 0, l * .2, l * 1.15, l * 1.1, 0, d); g.restore() } },
    gash() { const c = KINDS.axe, l = 52 * s * EASE.s(clamp(u * 5)), w = 6.5 * s * (1 - EASE.i(u)); g.rotate(p.rot); const q = k => [[-l, 0], [-l * .4, -w * k * .7], [-l * .1, -w * k * 1.2], [l * .3, -w * k * .6], [l, 0], [l * .42, w * k], [0, w * k * .6], [-l * .5, w * k]]; fill(g, c[3], q(1.5), 3); fill(g, c[2], q(1)); fill(g, c[1], q(.55)); fill(g, c[0], q(.2)) },
    geyser() { const h = Math.sin(Math.PI * clamp(u * 1.05) ** .55), i = Math.floor(p.t * 14 + p.seed); if (h > .02) { stand(g, 'fire', i + 1, 0, 6, 52 * s * (.5 + .5 * h), 112 * s * h, 0, -1); stand(g, 'fire', i, 0, 6, 74 * s * (.5 + .5 * h), 74 * s * h) } },
    verdict() { // the axe itself, as tall as the sky, comes down
      const i = picture('w-' + p.w); if (!i) return; g.scale(s, s); const q = clamp(p.t / .42), z = 350, turn = mix(-1.25, .84, EASE.i(q)), over = new Path2D(); over.rect(-500, -900, 1600, 908); g.clip(over); g.globalAlpha = a * clamp(p.t * 7) * clamp(f * 2.6); g.translate(-46, -52); g.rotate(turn); g.translate(-z * .2, -z * .82); if (q < 1) { const b = EASE.i(q); g.save(); g.globalAlpha *= b; g.translate(z * .74, z * .2); g.rotate(-Math.PI / 4); stand(g, 'fire', Math.floor(p.t * 16), 0, 30, 190, 190 * b); g.restore() } g.drawImage(i, 0, 0, z, z) },
    ghost() { // the axe once more, as a shadow of light
      const i = picture('w-' + p.w); if (!i) return; const z = 128; g.globalAlpha = a * .62 * clamp(f * 2.5); g.rotate(mix(-1.5, .9, EASE.i(clamp(p.t / .2)))); g.translate(-z * .1, -z * .95); g.globalCompositeOperation = 'lighter'; g.drawImage(i, 0, 0, z, z) },
    fissure() { const c = KINDS.axe, l = p.w * EASE.o(clamp(u * 2.6)), k = clamp(f * 2.2), n = 16; for (const [w, col] of [[11, INK], [7.6, c[3]], [4.8, c[2]], [2, c[1]]]) { const A = [], B = []; for (let i = 0; i <= n; i++) { const v = i / n, x = l * v, y = (hash(i * 3 + p.seed) - .5) * 9, h = w * k * (1 - v * .8) * (i ? 1 : .2); A.push([x, y - h * .8]); B.unshift([x, y + h * .8]) } fill(g, col, [...A, ...B]) } },
    moons() { const c = KINDS.bow, k = EASE.s(clamp(u * 3)); for (const [q, c0] of [[1, c[3]], [.84, c[2]], [.5, c[1]]]) for (const m of [1, -1]) { const r = 44 * s * k, w = 15 * s * f * q; g.save(); g.rotate(m * .75 + p.seed); const o = [], i = []; for (let j = 0; j <= 10; j++) { const v = j / 10, h = mix(-1.25, 1.25, v) * (q + .1), b = Math.sin(Math.PI * v) * w; o.push([Math.cos(h) * (r + b * .4) - r * .5, Math.sin(h) * r]); i.unshift([Math.cos(h) * (r - b) - r * .5, Math.sin(h) * r]) } fill(g, c0, [...o, ...i]); g.restore() } },
    swallow() { // everything is drawn in, then a ring runs out
      const c = KINDS.staff, r = 27 * s * (u < .5 ? EASE.s(u * 2) : 1 - EASE.i((u - .5) * 2)); if (r > 1) sun(g, 0, 0, r * .8, p.t * 9 + p.seed); const q = clamp((u - .4) / .6); if (q > 0 && q < 1) for (const [w, col] of [[9, c[3]], [5, c[2]], [1.8, c[0]]]) { g.strokeStyle = col; g.lineWidth = w * (1 - q); g.stroke(oval(0, 0, 14 + 46 * s * EASE.o(q))) } },
    pillar() { const c = KINDS.staff, w = 30 * s * EASE.s(clamp(u * 7)) * (1 - EASE.i(clamp((u - .25) / .75))), y = TOP - 60 - GY; if (w > .4) { for (const [k, col] of [[1.5, c[3]], [1, c[2]], [.62, c[1]], [.3, NIGHT]]) fill(g, col, [[-w * k * .62, y], [w * k * .62, y], [w * k, 0], [0, 9 * k], [-w * k, 0]]); for (const m of [-1, 1]) jolt(g, [m * w * 1.2, y * .6], [m * w * 1.5, 0], c, 1.6, Math.floor(p.t * 16) + m * 7) } const q = EASE.o(u), R = 24 + 66 * q; for (const [k, col] of [[9, INK], [6, c[2]], [2, c[1]]]) { g.strokeStyle = col; g.lineWidth = k * f; g.stroke(oval(0, 0, R, R * .22)) } },
    dragon() { // the dragon itself flies through whoever stands there
      const i = picture(`aura-dragon-${[0, 1, 2, 1][Math.floor(p.t * 11) % 4]}`); if (!i) return; const w = 330 * s, h = w * i.height / i.width; g.globalAlpha = a * clamp(p.t * 6) * clamp(f * 5); g.drawImage(i, -w * .55, -h * .72 + Math.sin(p.t * 11) * 5, w, h) }
  }; DRAW[p.id]?.(); g.restore()
}
void ZOOM
