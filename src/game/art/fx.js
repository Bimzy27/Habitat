import { TAU, H, GY, ZOOM, TOP, $r, mix, clamp, EASE, hash, band, blend, BEAST } from './util.js'
import { form, oval, poly } from './brush.js'
import { Painted, picture } from './painted.js'
import { ART } from './gear.js'
import { drawSkill } from './skills.js'
import { drawProc } from './procs.js'
import { auraKind, drawArtifact } from './artifact.js'
import { tr } from '../../lib/words'
/* Effects: everything that sparkles, bursts and flies. Glows and twinkles are small pictures made once per colour and stamped with added
   light, so hundreds of them cost very little. Fight extends this class. Nothing here changes how a fight goes. */
const KIND = { // what each kind of habit looks like when it fires: [core, light, main, deep]
  stretch: ['#ffffff', '#e2fff2', '#5df2b0', '#12a37a'], gym: ['#ffffff', '#ffe9c2', '#ff8a3c', '#d8321e'], move: ['#ffffff', '#fffbd0', '#ffe14a', '#f09a10'], food: ['#ffffff', '#ffeed0', '#ffb347', '#e0662a'],
  water: ['#ffffff', '#dcfaff', '#4fd8ff', '#1a7fe8'], rest: ['#ffffff', '#efe6ff', '#b99aff', '#6a48e0'], focus: ['#ffffff', '#ffe2fa', '#ff74d8', '#a52be0']
}
const GOLD = ['#ffffff', '#fff6c8', '#ffd24a', '#f0921a'], PARTY = ['#ffd24a', '#ff6b8a', '#5de2ff', '#7df29a', '#c79bff', '#ffffff']
const INK = '#0d0716', SPRITES = {}, UNIT = { dot: 46, coin: 36, shard: 44, leaf: 27, rock: 34 }
const rgba = (c, a) => `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join()},${a})`
const sprite = (kind, c) => SPRITES[kind + c] ||= (() => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), N = 96, m = N / 2; cv.width = cv.height = N; g.translate(m, m)
  const glow = (r, a) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, rgba(c, a)); q.addColorStop(.35, rgba(c, a * .45)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(-m, -m, N, N) }
  const round = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
  if (kind === 'glow') glow(m, .8)
  // Small solid things. As shapes each of them is worked out anew in every picture, as stamps they cost next to nothing. UNIT is how many of their pixels are one of their own size.
  else if (kind === 'dot') round(0, 0, UNIT.dot, c)
  else if (kind === 'coin') { const s = UNIT.coin; round(0, 0, s * 1.24, '#7a430a'); round(0, 0, s, '#ffb92e'); round(-s * .1, -s * .14, s * .7, '#ffe27a'); round(-s * .36, -s * .4, s * .2, '#ffffff') }
  else if (kind === 'shard') { const s = UNIT.shard; g.fillStyle = c; g.fill(poly([[-s, s * .4], [s * .2, -s], [s, s * .5]], s * .11)); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill(poly([[-s * .4, 0], [s * .2, -s], [s * .3, 0]], s * .06)) }
  else if (kind === 'rock') { const s = UNIT.rock, all = [[-s, s * .25], [-s * .55, -s * .7], [s * .2, -s], [s * .95, -s * .3], [s * .7, s * .7], [-s * .45, s * .8]]; g.fillStyle = g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = s * .36; g.stroke(poly(all)); g.fillStyle = blend(c, '#fff3d6', .1); g.fill(poly(all)); g.fillStyle = blend(c, '#fff3d6', .48); g.fill(poly([[-s * .55, -s * .7], [s * .2, -s], [s * .95, -s * .3], [s * .1, -s * .05]])) }
  else if (kind === 'leaf') { const s = UNIT.leaf; g.fillStyle = c; g.fill(form([[-s * 1.7, 0, 1], [0, -s * .8], [s * 1.7, 0, 1], [0, s * .8]])) }
  else { glow(m * .6, .42); const star = (R, w, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 4; i ? g.lineTo(Math.cos(a) * R, Math.sin(a) * R) : g.moveTo(R, 0); g.quadraticCurveTo(Math.cos(b) * w * .4, Math.sin(b) * w * .4, Math.cos(a + Math.PI / 2) * R, Math.sin(a + Math.PI / 2) * R) } g.fill() }; star(m * .98, m * .24, c); star(m * .5, m * .1, '#ffffff'); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, m * .09, 0, TAU); g.fill() }
  return cv
})()

/** The ring of signs under a hero in epic gear, and the fan of light behind a legend. Two pictures, stamped a frame. */
const halo = (kind, c) => SPRITES[kind + c] ||= (() => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), N = 256, m = N / 2; cv.width = cv.height = N; g.translate(m, m); g.fillStyle = g.strokeStyle = c; g.lineJoin = 'round'
  if (kind === 'fan') { const q = g.createRadialGradient(0, 0, 14, 0, 0, m); q.addColorStop(0, rgba(c, .85)); q.addColorStop(.5, rgba(c, .4)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, w = i % 2 ? .07 : .13, r = i % 2 ? m * .78 : m; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); g.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); g.fill() } return cv }
  for (const [r, w] of [[.94, 7], [.7, 4]]) { g.lineWidth = w; g.stroke(oval(0, 0, m * r)) }
  for (let i = 0; i < 10; i++) { g.save(); g.rotate(i / 10 * TAU); g.translate(m * .82, 0); g.lineWidth = 5; g.beginPath(); for (const [j, [x, y]] of [[-9, -8], [9, -2 + i % 3 * 4], [-9, 8], [i % 2 ? 9 : 0, 0]].entries()) j ? g.lineTo(x, y) : g.moveTo(x, y); g.stroke(); g.restore() }
  g.lineWidth = 4; for (const o of [0, Math.PI / 4]) { g.beginPath(); for (let i = 0; i < 4; i++) { const a = o + i / 4 * TAU; i ? g.lineTo(Math.cos(a) * m * .7, Math.sin(a) * m * .7) : g.moveTo(Math.cos(a) * m * .7, Math.sin(a) * m * .7) } g.closePath(); g.stroke() } return cv
})()

class Fx extends Painted {
  /** What an outfit of epic and legendary pieces gives off, behind him. n: see gloryOf in gear.js. */
  glory(n, y = 0) {
    if (!n || this.emit || auraKind(this.gear)) return; const g = this.g, c = this.fx[2], x = this.hx + this.c.ox * .8, t = this.t, R = [0, 40, 50, 62][n], beat = 1 + Math.sin(t * 2.2) * .05
    if (n > 1) { g.save(); g.globalCompositeOperation = 'lighter'; const over = new Path2D(); over.rect(x - 200, GY - 300, 400, 302); g.clip(over); g.translate(x, GY - 52 + y); g.rotate(t * .22); g.globalAlpha = n > 2 ? .5 : .3; const r = (n > 2 ? 128 : 100) * beat; g.drawImage(halo('fan', c), -r, -r, r * 2, r * 2); g.restore() }
    g.save(); g.translate(x, GY + 1); g.scale(1, .27); g.rotate(t * .5); g.globalAlpha = n > 2 ? .95 : .7; g.drawImage(halo('ring', c), -R, -R, R * 2, R * 2); g.restore()
  }
  /** Wood and plain iron do not sparkle. */
  get dull() { return (ART[this.gear.weapon]?.g ?? 3) < 2 }
  /** Embers that rise from him. */
  embers(n, dt) { if (n && Math.random() < dt * [0, 6, 14, 26][n]) { const r = [0, 30, 40, 50][n]; this.p({ k: 'twinkle', x: this.hx + this.c.ox + $r(-r, r), y: GY - $r(0, 14), c: Math.random() < .7 ? this.fx[2] : GOLD[2], vy: -$r(40, 60 + n * 40), vx: $r(-10, 10), s: $r(4, 6 + n * 2), life: $r(.6, 1.3), rot: $r(-.4, .4) }) } }
  // ---- making things
  many(n, fn) { for (let i = 0; i < (this.lite ? Math.ceil(n * .45) : n); i++) this.p(fn(i)) }
  twinkle(x, y, c, s = 9, o = {}) { this.p({ k: 'twinkle', x, y, c, s: s * $r(.6, 1.3), life: $r(.3, .7), rot: $r(-.4, .4), vr: $r(-1.4, 1.4), ...o }) }
  impact(x, y, R, crit) {
    const B = this.fx, heavy = crit && !this.P.some(p => p.k === 'crit' && p.t < .1); if (!crit) this.p({ k: 'flare', x, y: y + $r(-6, 6), s: R * .85, life: .12, rot: $r(-.6, .6) }); if (this.P.filter(p => p.k === 'glow' && p.t < .1).length < 2) this.p({ k: 'glow', x, y, c: B[2], s: R * (crit ? 3.2 : 2.2), life: .22 })
    this.many(crit ? 14 : 7, () => ({ k: 'spark', x, y, vx: $r(40, 380), vy: $r(-300, 90), g: 520, s: $r(1, 2.4), life: $r(.18, .45) })); this.many(crit ? 9 : 4, () => ({ k: 'twinkle', x: x + $r(-R, R), y: y + $r(-R, R), c: Math.random() < .6 ? B[2] : '#ffffff', s: $r(5, crit ? 17 : 11), vx: $r(-160, 460), vy: $r(-420, 140), d: 5, life: $r(.3, .7), rot: $r(-.4, .4) }))
    if (heavy) { this.p({ k: 'crit', x, y, c: B, s: clamp(R * 1.5, 40, 62), life: .34, rot: $r(-.75, .1), seed: $r(9) }); this.many(6, () => ({ k: 'shard', x, y, c: B[2], vx: $r(-60, 320), vy: $r(-320, -60), g: 760, s: $r(3, 6.5), vr: $r(-14, 14), rot: $r(TAU), life: $r(.4, .8) })); this.zoom = Math.max(this.zoom, .7); this.shake = Math.max(this.shake, 6) }
  }
  /** Something heavy meets the ground: a low wall of dust rolls out to both sides and chunks of it fly. k: how heavy, about 1. */
  heave(x, k = 1) {
    this.p({ k: 'wave', x, y: GY + 3, s: k, life: .5 + k * .16, lo: blend(this.R.turf, INK, .25), hi: blend(this.R.turf, '#fff3d6', .26), seed: $r(99) })
    this.many(5 + k * 6, i => { const d = i % 2 ? 1 : -1; return { k: 'rock', x: x + d * $r(6, 30), y: GY - 4, c: this.R.turf, vx: d * $r(90, 330) * k, vy: -$r(120, 330) * k, g: 980, s: $r(3, 7.5) * k ** .5, rot: $r(TAU), vr: d * $r(4, 13), life: $r(.55, 1) } })
  }
  // pay: what he carried (rules/coin.ts). Without it, outside the app's own fight, the coins are only for show.
  burst(x, y, R, boss, pay, rank = 0) {
    const B = this.fx; this.p({ k: 'glow', x, y, c: B[2], s: Math.min(R, 46) * (boss ? 2.6 : 3.4), life: boss ? .7 : .35 }); this.p({ k: 'ring', x, y, s: Math.min(R, 46) * .7, life: boss ? .7 : .32 }); this.many(boss ? 3 : 5, i => ({ k: 'puff', x: x + $r(-R, R) * .6, y: y + $r(-R, R) * .7, vx: $r(-60, 60), vy: $r(-70, 10), s: Math.min(R, 46) * $r(.22, .5), life: $r(.35, .7) }))
    this.many(boss ? 40 : 9, () => { const a = $r(TAU), v = $r(120, boss ? 1100 : 560); return { k: 'twinkle', x, y, c: Math.random() < .5 ? B[2] : GOLD[2], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 90, d: 4.2, s: $r(6, boss ? 22 : 13), life: $r(.4, boss ? 1.3 : .8), rot: $r(-.4, .4), vr: $r(-3, 3) } })
    this.many(pay ? Math.min(pay.coins, boss ? 34 : 3 + rank * 2) : boss ? 34 : 3, i => ({ k: 'coin', total: pay?.total, x, y, vx: $r(-110, 170) * (boss ? 1.5 : 1), vy: $r(-330, -170) * (boss ? 1.25 : 1), g: 820, s: $r(4.6, 6.2), rot: $r(TAU), hold: $r(.45, .8) + i * .02, life: 2.4 }))
    if (boss) { for (let i = 0; i < 3; i++) this.p({ k: 'rays', x, y, c: i % 2 ? GOLD[1] : B[2], s: 210 - i * 40, life: .9 + i * .15, rot: $r(TAU), vr: i % 2 ? .8 : -.8, n: 9 + i * 2, wait: i * .1 }); this.p({ k: 'beam', x, y: GY, c: GOLD[1], s: 46, life: 1.1 }); this.heave(x, 1.1); this.many(12, () => ({ k: 'rock', x: x + $r(-R, R), y: y + $r(-R, R), c: BEAST[this.R.id][0], vx: $r(-240, 340), vy: $r(-420, -60), g: 620, s: $r(4, 10), rot: $r(TAU), vr: $r(-9, 9), life: $r(1, 1.6) })); this.confetti(60) }
  }
  crater(x, big) { this.p({ k: 'glow', x, y: GY - 10, c: this.fx[2], s: big ? 170 : 90, life: .4 }); this.many(big ? 18 : 8, () => ({ k: 'shard', x: x + $r(-30, 30), y: GY - 4, c: Math.random() < .5 ? this.R.turf : this.fx[2], vx: $r(-220, 260), vy: $r(-420, -120), g: 900, s: $r(3, 8), rot: $r(TAU), vr: $r(-12, 12), life: $r(.5, 1) })); this.zoom = Math.max(this.zoom, big ? 1.4 : .8); if (big) this.p({ k: 'rays', x, y: GY - 6, c: this.fx[1], s: 230, life: .4, rot: $r(TAU), n: 13 }) }
  confetti(n) { this.many(n, () => ({ k: 'confetti', x: $r(this.W), y: $r(TOP - 60, TOP + 60), c: PARTY[$r(PARTY.length) | 0], vx: $r(-40, 40), vy: $r(60, 210), g: 60, s: $r(4, 7.5), rot: $r(TAU), vr: $r(-7, 7), life: $r(1.8, 3.2) })) }
  // Sparkles follow a swing, and now and then a glint runs down the blade.
  swoosh(flat) { this.sweep = { t: 0, flat } }
  glint(dt) { if (this.shot && !this.still && !this.dull && Math.random() < dt * 2.6) { const p = this.look(this.pose()), u = $r(.25, 1); this.twinkle(mix(p.hand[0], p.tip[0], u), mix(p.hand[1], p.tip[1], u), this.fx[2], 8) } for (const p of this.P) p.rot += (p.vr || 0) * dt }
  shimmer(raw, dt) {
    if (this.sweep && this.dull) this.sweep = null; if (this.sweep) { const s = this.sweep, a = this.arcs[this.arcs.length - 1]; s.t += raw; if (s.t > .16 || !a) this.sweep = null; else { const u = mix(a.a0, a.a1, EASE.s(clamp(a.t / a.life * 2.4))); this.many(3, () => { const q = u - (a.a1 - a.a0) * $r(.22), r = a.r * $r(.8, 1.05); return { k: 'twinkle', x: a.x + Math.cos(q) * r, y: Math.min(GY - 4, a.y + Math.sin(q) * r * a.f), c: Math.random() < .7 ? this.fx[2] : '#ffffff', vx: -Math.sin(q) * 60 * Math.sign(a.a1 - a.a0), vy: Math.cos(q) * 60 * Math.sign(a.a1 - a.a0) - 20, s: $r(5, 13), life: $r(.25, .6), rot: $r(-.4, .4) } }) } }
    if (!this.dull && Math.random() < raw * (2 + this.tier * 2)) { const p = this.look(this.pose()), u = $r(.2, 1); this.twinkle(mix(p.hand[0], p.tip[0], u), mix(p.hand[1], p.tip[1], u), this.fx[2], 7 + this.tier) }
    if (this.buff.swift > 0 && Math.random() < raw * 26) this.p({ k: 'streaky', x: this.hx + this.c.ox + $r(-10, 20), y: GY - $r(6, 90), c: KIND.stretch[2], s: $r(26, 60), life: .22 }); if (this.buff.fuel > 0 && Math.random() < raw * 24) this.p({ k: 'glow', x: this.hx + this.c.ox + $r(-22, 22), y: GY - $r(4, 30), vy: -$r(60, 140), c: Math.random() < .5 ? '#ff8a3c' : '#ffd24a', s: $r(12, 26), life: $r(.3, .6) })
    if (this.rush > 0) { this.rush -= raw; if (this.rush > .25) for (const e of this.E) if (e.hp > 0 && !e.boss && e.x - this.hx < 130) this.hurt(e, 99, { push: 260, up: 220 }) }
    if (this.aura) { const a = this.aura; a.t += raw; if (a.t > a.life) this.aura = null; else this.many(Math.random() < raw * 60 ? 1 : 0, () => ({ k: 'twinkle', x: this.hx + $r(-46, 46), y: GY - $r(2, 14), c: Math.random() < .7 ? a.c[2] : '#ffffff', vy: -$r(70, 200), s: $r(6, 14), life: $r(.5, 1), rot: $r(-.4, .4) })) }
  }
  // Coins bounce, wait a moment, then fly to the purse in the corner.
  pay(p, dt) { p.hold -= dt; if (p.hold > 0) { if (p.y > GY - 5 && p.vy > 0) { p.y = GY - 5; p.vy *= -.5; p.vx *= .6 } return } p.g = 0; const tx = this.W - 34 / ZOOM, ty = TOP + 26 / ZOOM, d = Math.hypot(tx - p.x, ty - p.y), v = p.v = Math.min(1400, (p.v || 60) + 2300 * dt); p.vx = (tx - p.x) / d * v; p.vy = (ty - p.y) / d * v; if (d < 16 || p.t > 2.2) { p.t = p.life; this.ring?.('coin'); if (p.total) this.onpaid?.(p.total); if (Math.random() < .7) this.twinkle(tx, ty, GOLD[2], 12) } }

  /** What an enemy left behind bounces once, lies there for a moment and then comes to him. */
  haul(p, dt) { p.hold -= dt; if (p.hold > 0) { if (p.y > GY - 15 && p.vy > 0) { p.y = GY - 15; p.vy *= -.38; p.vx *= .4; p.vr = 0; p.rot *= .5 } return } p.g = 0; const tx = this.hx, ty = GY - 46, d = Math.hypot(tx - p.x, ty - p.y), v = p.v = Math.min(900, (p.v || 80) + 1500 * dt); p.vx = (tx - p.x) / d * v; p.vy = (ty - p.y) / d * v; p.s = Math.max(14, p.s - dt * 40); if (d < 18 || p.t > 2.8) { p.t = p.life; this.ring?.('coin'); this.many(8, () => ({ k: 'twinkle', x: tx, y: ty, c: Math.random() < .5 ? GOLD[2] : '#ffffff', vx: $r(-160, 160), vy: $r(-200, 60), d: 4, s: $r(5, 11), life: $r(.3, .6) })) } }

  // ---- big moments
  spell(h, label) {
    const c = KIND[h] || KIND.focus, x = this.hx; this.shout(label, c); this.aura = { t: 0, life: 1.5, c }; this.flash = Math.max(this.flash, .22); this.zoom = Math.max(this.zoom, 1); this.shake = Math.max(this.shake, 7)
    this.p({ k: 'circle', own: 1, x, y: GY + 2, c: c[2], s: 62, life: 1.5, vr: 1.6 }); this.p({ k: 'beam', x, y: GY, c: c[2], s: 30, life: .9 }); this.p({ k: 'rays', x, y: GY - 48, c: c[1], s: 190, life: .7, rot: $r(TAU), vr: .9, n: 12 }); this.p({ k: 'glow', x, y: GY - 44, c: c[2], s: 200, life: .6 })
    for (let i = 0; i < 3; i++) this.p({ k: 'ring', x, y: GY - 40, c: c[2], s: 10 + i * 12, life: .45 + i * .14, wait: i * .07 }); this.many(34, () => { const a = $r(TAU), v = $r(180, 900); return { k: 'twinkle', x, y: GY - 44, c: Math.random() < .65 ? c[2] : '#ffffff', vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 120, d: 4, s: $r(7, 20), life: $r(.5, 1.2), rot: $r(-.4, .4), vr: $r(-2, 2) } })
  }
  levelup(text, sub) { this.ring?.('levelup'); const x = this.hx; this.shout(text, GOLD, sub); this.aura = { t: 0, life: 2, c: GOLD }; this.flash = .4; this.zoom = 1.4; this.shake = 8; this.p({ k: 'beam', x, y: GY, c: GOLD[2], s: 44, life: 1.5 }); this.p({ k: 'circle', own: 1, x, y: GY + 2, c: GOLD[2], s: 74, life: 1.8, vr: -1.4 }); this.p({ k: 'rays', x, y: GY - 48, c: GOLD[1], s: 260, life: 1.3, vr: .7, n: 14 }); for (let i = 0; i < 4; i++) this.p({ k: 'ring', x, y: GY - 40, c: GOLD[2], s: 8 + i * 12, life: .7, wait: i * .12 }); this.confetti(46) }
  surge(n) { this.ring?.('surge'); this.shout(tr('+{n} wave|+{n} waves', { n }), this.fx); this.rush = Math.min(2.2, .9 + n * .03); this.zoom = 1.2; this.shake = 6; this.p({ k: 'lance', x: this.hx - 20, y: GY - 42, s: 260, life: .35, rot: 0 }) }
  fell(name) { this.ring?.('victory'); this.shout(tr('{foe} falls!', { foe: name }), GOLD); this.confetti(70) }
  cheer() { this.still = false; const x = this.hx, c = GOLD; this.p({ k: 'glow', x, y: GY - 50, c: c[2], s: 190, life: .5 }); this.p({ k: 'rays', x, y: GY - 50, c: c[1], s: 130, life: .6, vr: 1, rot: $r(TAU), n: 12 }); this.p({ k: 'ring', x, y: GY - 46, c: c[2], s: 14, life: .45 }); this.many(30, () => { const a = $r(TAU), v = $r(140, 560); return { k: 'twinkle', x, y: GY - 48, c: Math.random() < .7 ? c[2] : '#ffffff', vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: 4.4, s: $r(6, 15), life: $r(.4, 1), rot: $r(-.4, .4) } }) }
  /** sub: a small line under it, such as what a level brought. */
  shout(s, c, sub) { this.say = { s, t: 0, c: c || GOLD, sub } }

  // ---- drawing. Returns true when it knew the particle.
  stamp(kind, c, x, y, s, rot = 0) { const g = this.g; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (kind === 'glow') g.globalCompositeOperation = 'lighter'; g.drawImage(sprite(kind, c), -s / 2, -s / 2, s, s); g.restore() }
  /** One of the small solid things (UNIT), s its size. Squeezed to w of its width, turned by rot. */
  chip(kind, c, x, y, s, rot = 0, w = 1) { const g = this.g, d = 96 / UNIT[kind] * s; if (!rot && w === 1) return void g.drawImage(sprite(kind, c), x - d / 2, y - d / 2, d, d); g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(w, 1); g.drawImage(sprite(kind, c), -d / 2, -d / 2, d, d); g.restore() }
  spark(p) {
    const g = this.g, u = p.t / p.life, f = 1 - u, a = g.globalAlpha; if (this.emit) return ['twinkle', 'glow', 'rays', 'beam', 'circle', 'coin', 'shard', 'confetti', 'puff', 'streaky', 'skill', 'proc', 'spoil', 'rock', 'wave', 'breath', 'crit', 'aw'].includes(p.k)
    switch (p.k) {
      case 'skill': drawSkill(g, p); break
      case 'proc': drawProc(g, p); break
      case 'aw': drawArtifact(g, p); break
      case 'twinkle': g.globalAlpha = clamp(f * 2); this.stamp('star', p.c, p.x, p.y, p.s * 2.3 * Math.sin(Math.PI * clamp(.18 + u * .82)) * (1 + .22 * Math.sin(p.t * 34 + p.s)), p.rot); break
      case 'glow': g.globalAlpha = f * f * .5; this.stamp('glow', p.c, p.x, p.y, p.s * (.6 + EASE.o(u) * .6)); break
      case 'streaky': g.globalAlpha = f; g.strokeStyle = p.c; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.s, p.y); g.stroke(); break
      case 'rays': { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalCompositeOperation = 'lighter'; const R = p.s * EASE.s(clamp(u * 2 + .1)), q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, rgba(p.c, .2 * f)); q.addColorStop(.55, rgba(p.c, .24 * f)); q.addColorStop(1, rgba(p.c, 0)); g.fillStyle = q; g.beginPath(); for (let i = 0; i < p.n; i++) { const b = i / p.n * TAU, w = .1 + .07 * Math.sin(i * 2.7 + p.t * 5), l = R * (.72 + .28 * Math.sin(i * 4.1)); g.moveTo(0, 0); g.lineTo(Math.cos(b - w) * l, Math.sin(b - w) * l); g.lineTo(Math.cos(b + w) * l, Math.sin(b + w) * l); g.closePath() } g.fill(); g.restore(); break }
      case 'beam': { const w = p.s * Math.sin(Math.PI * clamp(.12 + u * .88)) ** .6; g.save(); g.globalCompositeOperation = 'lighter'; for (const [k, b, c] of [[1.7, .2, p.c], [1, .36, p.c], [.34, .3, '#ffffff']]) { const q = g.createLinearGradient(p.x - w * k, 0, p.x + w * k, 0); q.addColorStop(0, rgba(c, 0)); q.addColorStop(.5, rgba(c, b * f)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(p.x - w * k, TOP - 40, w * k * 2, GY + 44 - TOP) } g.restore(); break }
      // Lies on the ground under everyone. own: it is the hero's and stays under his feet, also in a leap forward.
      case 'circle': { const R = p.s * EASE.s(clamp(u * 3)), z = clamp(f * 3); g.save(); g.translate(p.own ? this.hx + this.c.ox * .8 : p.x, p.y); g.scale(1, .26); g.rotate(p.rot); g.globalCompositeOperation = 'lighter'; g.globalAlpha = z; g.strokeStyle = p.c; for (const [r, w] of [[1, 3.4], [.84, 1.4], [.5, 2]]) { g.lineWidth = w; g.stroke(oval(0, 0, R * r)) } g.lineWidth = 2; g.fillStyle = p.c; g.beginPath(); for (let i = 0; i < 9; i++) { const b = i / 9 * TAU, w = i % 3 ? .07 : .13; g.moveTo(Math.cos(b - w) * R * .84, Math.sin(b - w) * R * .84); g.lineTo(Math.cos(b) * R * (i % 3 ? .68 : .54), Math.sin(b) * R * (i % 3 ? .68 : .54)); g.lineTo(Math.cos(b + w) * R * .84, Math.sin(b + w) * R * .84) } g.fill(); g.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) { const b = i / 12 * TAU; g.fill(oval(Math.cos(b) * R * .92, Math.sin(b) * R * .92, 2.4)) } g.restore(); break }
      case 'spoil': { const c = picture(p.id); if (c) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.drawImage(c, -p.s / 2, -p.s / 2, p.s, p.s); g.restore() } break }
      case 'coin': this.chip('coin', '', p.x, p.y, p.s, 0, Math.max(.16, Math.abs(Math.cos(p.t * 9 + p.rot)))); break
      case 'shard': g.globalAlpha = clamp(f * 3); this.chip('shard', p.c, p.x, p.y, p.s, p.rot); break
      case 'rock': g.globalAlpha = clamp(f * 5); this.chip('rock', p.c, p.x, p.y, p.s, p.rot); break
      case 'wave': { // puffs of dust that roll outwards, big in front, and shrink away. Stamps, two tones
        const go = EASE.o(u), d = (22 + go * 172) * p.s; for (const [c, k, up] of [[p.lo, 1, 0], [p.hi, .68, .3]]) for (const q of [-1, 1]) for (let i = 0; i < 7; i++) { const h = hash(p.seed + i * 3 + q), v = i / 6, r = (i ? 9 + h * 9 - v * 3 : 21) * p.s * Math.sin(Math.PI * clamp(.24 + u * .76 + v * .2)); if (r > .6) this.chip('dot', c, p.x + q * d * (1 - v * .7 - h * .07) + r * up * .5, p.y - r * (.35 + up) - h * 20 * go * (1 - v * .4) * p.s * (i ? 1 : .2), r * k) } break }
      case 'breath': { g.fillStyle = p.c; for (let i = 0; i < 4; i++) { const t = clamp(u * 1.5 - i * .15); if (t <= 0 || t >= 1) continue; const r = 40 + t * 640, w = (1 - t) * (9 - i), half = .5 - t * .14, o = [], n = []; for (let j = 0; j <= 10; j++) { const v = j / 10 * 2 - 1, b = Math.PI + v * half, h = w * (1 - v * v); o.push([Math.cos(b) * (r + h), Math.sin(b) * (r + h)]); n.unshift([Math.cos(b) * (r - h), Math.sin(b) * (r - h)]) } g.globalAlpha = .7 * (1 - t); g.save(); g.translate(p.x, p.y); g.fill(band(o, n)); g.restore() } break }
      case 'crit': { // one picture of pure contrast, ink and white, then the colour of his blade bursting open. Long towards where the blow went
        const first = p.t < .05, z = first ? 1 : 1 - EASE.s(clamp((u - .15) / .6)), s = p.s, R = [2, .5, .95, .42, .78, .5, 1.05, .46, 1.2, .5, .9, .4, 1, .52, 1.25, .6], star = (k, hole) => poly(R.map((r, i) => { const b = i / 16 * TAU, d = s * (i % 2 ? .4 * hole : r * (.86 + .22 * Math.sin(p.seed * 7 + i * 3)) * k); return [Math.cos(b) * d, Math.sin(b) * d] })), lay = (c, k, h) => { g.fillStyle = c; g.fill(star(k, h)) }
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.lineJoin = 'miter'; g.miterLimit = 4
        if (first) { lay(INK, 1.15, 1.3); lay('#ffffff', .6, .8) } else if (z > .02) { g.strokeStyle = INK; g.lineWidth = 7 * z; const o = star(.5 + .6 * z, z); g.stroke(o); g.fillStyle = p.c[3]; g.fill(o); lay(p.c[2], .84 * (.4 + .6 * z), .82 * z); lay(p.c[0], .5 * z, .5 * z) }
        if (!first) { const w = 1 - u, go = EASE.o(u); for (const [b, l] of [[0, 1], [.8, .55], [-.85, .6], [2.5, .4], [-2.4, .42]]) { g.save(); g.rotate(b); const d = s * (.75 + go * 1.5 * l), q = s * (.3 + l * .5) * w; g.fillStyle = INK; g.fill(poly([[d - q - 5, 0], [d, -7 * w - 2], [d + q + 7, 0], [d, 7 * w + 2]])); g.fillStyle = b ? p.c[2] : p.c[1]; g.fill(poly([[d - q, 0], [d, -5 * w], [d + q, 0], [d, 5 * w]])); g.restore() } } g.restore(); break }
      case 'confetti': g.save(); g.translate(p.x + Math.sin(p.t * 3 + p.s * 9) * 9, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.t * 8 + p.s * 5)); g.globalAlpha = clamp(f * 3); g.fillStyle = p.c; g.fillRect(-p.s * .5, -p.s, p.s, p.s * 2); g.restore(); break
      case 'puff': g.globalAlpha = f * .8; this.chip('dot', '#ffffff', p.x, p.y, p.s * (.7 + EASE.o(u) * .9) * (1 - u * .35)); break
      default: return false
    } g.globalAlpha = a; return true
  }
  // Speed lines while he is rushing ahead.
  lines(g) { if (!(this.rush > 0)) return; const a = clamp(this.rush * 2), W = this.V; g.save(); g.lineCap = 'round'; for (let i = 0; i < 22; i++) { const s = 900 + i * 37 % 500, y = 36 + i * 61 % (GY - 50), l = 50 + i * 47 % 130, x = W + 160 - (this.t * s + i * 173) % (W + 320); g.globalAlpha = a * (.25 + i % 4 * .16); g.strokeStyle = i % 3 ? '#ffffff' : this.fx[2]; g.lineWidth = 1 + i % 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke() } g.restore() }
  numbers(g, T, k = 1) {
    for (const o of this.F) {
      const u = o.t / .8, pop = o.t < .16 ? mix(.3, 1.45, EASE.o(o.t / .16)) : mix(1.45, 1, EASE.o(clamp((o.t - .16) / .14))), s = (o.up > 2 ? 46 : o.up > 1 ? 37 : o.crit ? 29 : 21 + (o.big || 0) * 2.4) * pop * k; g.save(); g.globalAlpha = clamp((1 - u) * 3.4); g.translate(o.x, o.row ? o.y - (o.up3 = mix(o.up3 ?? 0, o.up2 || 0, .3)) - o.t * 14 : o.y); g.rotate(o.a)
      if (o.crit) { const n = 10; g.fillStyle = o.up > 2 ? '#7a1fc0' : '#d8301f'; if (o.tag) g.fill(poly(Array.from({ length: n * 2 }, (_, i) => { const b = i / n * Math.PI, d = i % 2 ? 1 : 1.42; return [Math.cos(b) * s * d * (.55 + o.n.length * .2), -s * .34 + Math.sin(b) * s * .82 * d] }), 1)); g.lineJoin = 'round'; g.font = `400 ${s}px "Lilita One",Figtree,sans-serif`; g.textAlign = 'center'; g.strokeStyle = '#4a0f12'; g.lineWidth = s * .24; g.strokeText(o.n, 0, 0); const q = g.createLinearGradient(0, -s, 0, 0); q.addColorStop(0, '#ffffff'); q.addColorStop(.5, '#ffe45c'); q.addColorStop(1, '#ff9a1e'); g.fillStyle = q; g.fillText(o.n, 0, 0); if (o.call) T(o.call, 0, -s * 1.05, s * .52, o.up > 2 ? '#e9b8ff' : '#ffd23a') } else T(o.n, 0, 0, s, o.c || '#fff')
      g.restore()
    } g.globalAlpha = 1
  }
  // The big words in the middle: they slam in, glow, and leave.
  banner(g) {
    if (!this.say) return; const { s, t, c } = this.say, W = this.V, u = t / 1.6, y = !this.app ? 96 : this.lens?.said ? this.lens.bars ? 92 : 66 : clamp(this.under + 38, 84, 176) /* right under the readouts, over everyone's head */, inn = clamp(t / .13)
    // Chinese, Japanese and Korean letters are about twice as wide as the others.
    const long = s.length + .75 * (s.match(/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af]/g) || []).length, z = Math.min(33, W * 1.62 / long) * mix(2.3, 1, EASE.s(inn)) * (1 + .05 * Math.exp(-t * 7) * Math.sin(t * 46)), a = clamp(t * 14) * clamp((1 - u) * 5)
    g.save(); g.globalAlpha = a; this.g = g; g.save(); g.globalAlpha = a * .75; const w = Math.min(W * .98, long * z * .62 + 70), q = g.createLinearGradient(W / 2 - w / 2, 0, W / 2 + w / 2, 0); q.addColorStop(0, 'rgba(12,8,34,0)'); q.addColorStop(.25, 'rgba(12,8,34,.72)'); q.addColorStop(.75, 'rgba(12,8,34,.72)'); q.addColorStop(1, 'rgba(12,8,34,0)'); g.fillStyle = q; const h = z * 1.5 * EASE.s(clamp(t * 6)); g.fillRect(W / 2 - w / 2, y - z * .34 - h / 2, w, h); g.fillStyle = c[2]; g.fillRect(W / 2 - w / 2 * inn, y - z * .34 - h / 2, w * inn, 1.6); g.fillRect(W / 2 - w / 2 * inn, y - z * .34 + h / 2 - 1.6, w * inn, 1.6); g.restore()
    g.translate(W / 2, y); g.font = `400 ${z}px "Lilita One",Figtree,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#150b2e'; g.lineWidth = z * .28; g.strokeText(s, 0, z * .05); const k = g.createLinearGradient(0, -z * .8, 0, z * .1); k.addColorStop(0, '#ffffff'); k.addColorStop(.45, c[1]); k.addColorStop(1, c[2]); g.fillStyle = k; g.fillText(s, 0, 0)
    if (this.say.sub) { const b = this.say.sub, q = Math.min(17, W * 1.7 / b.length); g.font = `400 ${q}px "Lilita One",Figtree,sans-serif`; g.lineWidth = q * .32; g.strokeText(b, 0, z * .55 + q); g.fillStyle = '#ffe9a8'; g.fillText(b, 0, z * .55 + q) }
    for (let i = 0; i < 7; i++) { const b = (t * 1.7 + i * .37) % 1; g.globalAlpha = a * Math.sin(Math.PI * b); this.stamp('star', i % 2 ? '#ffffff' : c[2], (i / 6 - .5) * long * z * .6, -z * .35 + Math.sin(i * 2.4 + 1) * z * .8, (14 + i % 3 * 7) * Math.sin(Math.PI * b)) } g.restore()
  }
}
void H
export { KIND, Fx }
