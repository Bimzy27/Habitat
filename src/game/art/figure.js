import { TAU, H, GY, mix, clamp, EASE, near, bend, blend, hex, TONE, BEAST } from './util.js'
import { form, limb, oval, poly, soft, spin, stroke } from './brush.js'
import { REALMS } from './realms.js'
import { FIGURE, HEROES } from './heroes.js'
import { belt, breech, cuff, flare, greave, HELD, shoe, shoulder, wrap } from './armour.js'
import { ART, GLOW, grow } from './gear.js'
import { HORDE, CROWNS } from './foes.js'
/* How a hero or a monster is built and drawn, in any pose. It knows nothing about fights, effects or screens.
   Two things stand on it: the live fight in the app (fight.js) and the small, thrifty one on the home screen (src/widget/scene.js). */
const TIERS = [{ n: 'Day 1', L: 104, w: 11.5, arc: .96 }, { n: 'Day 7', L: 118, w: 13, arc: 1.0 }, { n: 'Day 30', L: 132, w: 15, arc: 1.08, waves: 1 }, { n: 'Day 100', L: 148, w: 17, arc: 1.16, waves: 1, aura: 1 }]
// r half as wide as it is, h where a hit lands, v walking speed.
const FOE = {
  wolf: { r: 27, h: 22, hp: 2.4, v: 74 }, spider: { r: 27, h: 20, hp: 2.4, v: 52 }, skeleton: { r: 22, h: 40, hp: 3, v: 34 }, elemental: { r: 28, h: 44, hp: 5, v: 24 },
  bat: { r: 15, h: 16, hp: 2, v: 56, fly: 88 }, ghost: { r: 24, h: 46, hp: 3.4, v: 34, fly: 8 }, golem: { r: 32, h: 60, hp: 6, v: 22 },
  treant: { r: 40, h: 66, hp: 8, v: 18 }, demon: { r: 38, h: 66, hp: 8, v: 20 }, dragon: { r: 46, h: 54, hp: 9, v: 18 },
  scout: { r: 20, h: 30, hp: 2.4, v: 46 }, warrior: { r: 25, h: 40, hp: 4, v: 32 }, caster: { r: 20, h: 38, hp: 2.6, v: 30 }
}
// Who lives where. scout, warrior and caster are soldiers of the other side. The last wave is the realm's boss.
const LAIR = [
  { boss: 'treant', waves: [['scout', 'wolf', 'bat'], ['wolf', 'wolf', 'warrior'], ['spider', 'scout', 'bat', 'wolf'], ['boss']] }, { boss: 'elemental', waves: [['elemental', 'scout', 'bat'], ['ghost', 'warrior', 'bat'], ['scout', 'caster', 'elemental'], ['boss']] },
  { boss: 'golem', waves: [['warrior', 'wolf'], ['spider', 'scout', 'bat'], ['wolf', 'warrior', 'caster'], ['boss']] }, { boss: 'treant', waves: [['spider', 'spider', 'bat'], ['skeleton', 'ghost', 'bat'], ['spider', 'skeleton', 'caster'], ['boss']] },
  { boss: 'golem', waves: [['wolf', 'wolf', 'scout'], ['warrior', 'elemental'], ['wolf', 'ghost', 'caster'], ['boss']] }, { boss: 'demon', waves: [['elemental', 'scout', 'bat'], ['warrior', 'scout', 'bat'], ['skeleton', 'warrior', 'caster'], ['boss']] }, { boss: 'dragon', waves: [['skeleton', 'ghost', 'bat'], ['warrior', 'caster', 'skeleton'], ['elemental', 'ghost', 'skeleton'], ['boss']] }
]
const SETS = ['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse']
/** The other side: who they are and what they carry. They wear the colours of the realm they hold. */
const RIVALS = {
  dawn: { scout: ['goblin', 'cleaver'], warrior: ['orc', 'ax-doom'], caster: ['darkelf', 'st-ember'], boss: 'golem' }, maw: { scout: ['dwarf', 'breaker'], warrior: ['guard', 'knight'], caster: ['elf', 'bo-long'], boss: 'elemental' }
}
const REST = { sw: -2.5, fl: 1, re: 15, lean: 0, ox: 0, jy: 0, cr: 0, rot: 0, sy: 1, pl: 0 }, RUN = 13, STANCE = .34


// A solid dark oval on the ground, with a clean edge.
const SHADE = {}, shade = () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 32; g.fillStyle = 'rgba(8,4,12,.72)'; g.beginPath(); g.ellipse(64, 16, 56, 13, 0, 0, TAU); g.fill(); return c }

class Figure {
  /** g is where it draws. gear, hero, realm and tier say who. */
  constructor(o = {}) { if (o.race) o.hero = FIGURE[o.race] || 'wanderer'; Object.assign(this, { realm: 0, hero: 'wanderer', gear: {}, tier: 1 }, o); this.t = this.run = this.pace = 0; this.c = { ...REST }; this.atk = null; this.buff = { swift: 0, fuel: 0 }; this.blink = 2; this.low = 1; this.cloak = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })) }
  get Z() { return HEROES[this.hero] }
  /** Which side he fights against. */
  get side() { return ['orc', 'goblin', 'darkelf'].includes(this.hero) ? 'maw' : 'dawn' }
  get angry() { return !!(this.atk && this.atk.t < .7) || this.fierce } get shut() { return this.blink < 0 && !this.angry }
  /** How he fights, read from what he holds. */
  get way() { return ART[this.gear.weapon]?.way || (ART[this.gear.off]?.c?.held === 'shield' ? 'shield' : 'blade') }
  get far() { const w = this.way; return w === 'bow' || w === 'staff' }
  tone(k) { const id = 't' + this.realm + (k[0] === '#' ? '' : this.hero) + k; return TONE[id] ||= blend(k[0] === '#' ? (k.length < 7 ? '#ffffff' : k) : this.Z.col[k] || '#ff00ff', this.R.body, .02) }
  get INK() { return TONE['i' + this.realm] ||= blend(this.R.body, '#160d12', .88) }
  shades(k) {
    const R = this.R, id = 's' + this.realm + (this.dim ? 1 : 0) + (k[0] === '#' || k.startsWith('foe') ? '' : this.hero) + k; if (TONE[id]) return TONE[id]; let m
    if (k.startsWith('foe')) m = { '': BEAST[R.id][0], 2: BEAST[R.id][1], D: blend(BEAST[R.id][0], '#150d1a', .45), C: BEAST[R.id][2], B: '#efe2c0', M: blend(BEAST[R.id][3], '#2a2440', .12), V: '#0b0712', I: R.blade[2], G: '#dfa02c', K: blend(BEAST[R.id][1], '#1c1424', .74) }[k.slice(3)]; else m = this.tone(k)
    if (this.dim) m = blend(m, blend(R.body2, '#241a40', .4), .34); const [r, G, u] = hex(m), top = Math.max(r, G, u), pale = Math.min(...hex(m)) > 175, sh = k === 'skin' ? blend(m, G > r ? '#0c4a30' : r > u ? '#a03c30' : '#4a2a88', G > r ? .42 : .36) : pale ? blend(m, r > u + 14 ? '#a8713c' : '#5a6cb0', .5) : blend(m, r > u ? '#4a1420' : '#160f4a', .44); return TONE[id] = [blend(sh, '#160a14', .66), sh, m, pale ? '#ffffff' : blend(m, r > u ? '#fff3b8' : '#e8fbff', k === 'skin' ? .42 : top < 110 ? .2 : .42)]
  }
  get fx() { return this.light(this.gear.weapon) }
  light(id) { const x = ART[id]?.x; return x ? GLOW[x] : this.R.blade }
  lit(c, l) { const g = this.g; if (!Array.isArray(l)) l = [l]; if (this.sil) { for (const p of l) this.edge(p, 4.8); return } g.fillStyle = c; for (const p of l) g.fill(p); if (!this.emit) { g.strokeStyle = blend(c, '#3a1c40', .5); g.lineWidth = .8; g.lineJoin = 'round'; for (const p of l) if ((p.z || 0) > 3) g.stroke(p) } }
  flat(c, l) { if (this.emit || this.sil) return; this.g.fillStyle = c; for (const p of Array.isArray(l) ? l : [l]) this.g.fill(p) }
  worn(k) { return ART[this.gear[k]] || null }
  // everything an item needs to draw itself; lights are the only thing painted in the glow pass, and plain gear has none
  kit(k, o) { const plain = (ART[this.gear[k]]?.g ?? 3) < 3; return { X: this.light(this.gear[k] || (k === 'weapon' ? 'own' : '')), t: this.t, F: (c, l) => this.flat(c, l), f: this, P: (c, l) => { if (!this.emit) this.part(c, l) }, G: (c, l) => { if (!plain) this.lit(c, l); else if (!this.emit) this.part(c, l) }, pen: (...a) => this.pen(...a), ...o } }
  get R() { return REALMS[this.realm] } get Q() { return TIERS[this.tier] } get size() { return this.buff.fuel > 0 ? 1.28 : 1 }
  keys(a, u) {
    const c = { ...a.from }, K = a.m.k; let t0 = 0, prev = a.from, sw = a.from.sw
    for (let i = 0; i < K.length; i++) { const [t1, v, e] = K[i], n = { ...prev }; for (const q in v) if (q !== 'sw' && q !== 'd') n[q] = v[q]; n.sw = v.sw !== undefined ? near(sw, v.sw) : sw + (v.d || 0); if (u < t1 || i === K.length - 1) { const f = EASE[e || 'd'](clamp((u - t0) / (t1 - t0))); for (const q in REST) c[q] = mix(prev[q], n[q], f); return c } prev = n; sw = n.sw; t0 = t1 } return c
  }
  // A row of points that trails behind him, such as a cape.
  sim(c, L, wt, nk, raw, sc) {
    c[0].x = nk[0]; c[0].y = nk[1]
    for (let i = 1; i < c.length; i++) { const o = c[i], vx = (o.x - o.px) * .88, vy = (o.y - o.py) * .88; o.px = o.x; o.py = o.y; o.x += vx - (40 + sc * 4.5 + Math.sin(this.t * 8 + i) * 80) * raw * raw * 8; o.y += vy + wt * raw * raw * 8 + Math.sin(this.t * 11 - i * .9) * .34 }
    for (let k = 0; k < 5; k++) for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], dx = b.x - a.x || .01, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (d - L) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m } else { a.x += dx * m * .5; a.y += dy * m * .5; b.x -= dx * m * .5; b.y -= dy * m * .5 } b.y = Math.min(b.y, GY - 2) }
  }
  // ---- the rig: big head, small body, bigger sword
  pose(c = this.c, run = this.run, m = this.pace) {
    const K = this.Z.rig, idle = 1 - m, u = run % 1, J = c.jy * 1.2, bob = Math.sin(run * TAU * 2 + .9) * 3.6 * m + Math.sin(this.t * 2.1) * 1.1 * idle, lt = c.lean * .8 + .03 + .2 * m, x = this.hx + c.ox, hip = [x, GY - K.hip + c.cr * 1.5 + bob + J], n = Math.sin(lt), q = Math.cos(lt), sh = [hip[0] + n * K.sp, hip[1] - q * K.sp], hd = [sh[0] + n * 14 + 2.5, sh[1] - q * (K.R + K.neck + 4)]
    const foot = o => { const s = (u + o) % 1; let fx, fy = 0, r = 0; if (s < STANCE) { fx = mix(K.st, -K.st, s / STANCE); r = mix(-.2, .55, s / STANCE) } else { const v = (s - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v); fx = mix(-K.st, K.st, e); fy = Math.sin(v * Math.PI) ** .8 * 15 * (1 - v * .3); r = mix(1.15, -.3, e) } const st = o ? -13 : 11, wide = this.atk && !this.atk.m.air ? 1.35 : 1, up = c.jy < -6 ? 1 : 0; return [x + fx * m + st * idle * wide + (up ? (o ? -5 : 5) : 0), Math.min(GY - 4, GY - 4 - fy * m + J * (up ? .92 : 1) - (up ? (o ? 6 : 15) : 0)), r * m + (up ? .55 : 0)] }
    const dx = Math.cos(c.sw), dy = Math.sin(c.sw) * c.fl, up = Math.max(0, -dy), hand = [sh[0] + 5 + dx * c.re * 1.2 + this.low * 6 + up * (this.atk ? 10 : 0), sh[1] + 6 + dy * c.re * 1.2 - up * (this.atk ? 25 : 2.6) + this.low * (dy < 0 ? 17 : 5)], sy = 1 + (c.sy - 1) * .5
    return { x, hip, sh, hd, hand, dx, dy, fl: c.fl, lean: lt, rot: c.rot, pl: c.pl, sy, f1: foot(0), f2: foot(.5), neck: [sh[0] - 5, sh[1] - 2], mid: [x, GY - 44 + J], base: GY + J }
  }
  spot(p, a) { const z = this.Z.rig.z || 1; let [x, y] = a; y = p.base + (y - p.base) * p.sy * z; x = p.x + (x - p.x) * (2 - p.sy) * z; if (p.rot) { const c = Math.cos(p.rot), s = Math.sin(p.rot), dx = x - p.mid[0], dy = y - p.mid[1]; x = p.mid[0] + dx * c - dy * s; y = p.mid[1] + dx * s + dy * c } return [x, y] }
  look(p) { const L = this.Q.L * this.size * (this.Z.len || 1) * (ART[this.gear.weapon]?.long || 1) * grow('weapon', this.gear.weapon), f = this.atk?.m.fly; if (f && this.atk.t > f[0] && this.atk.t < f[1]) { const u = (this.atk.t - f[0]) / (f[1] - f[0]), a = u * 34, c = [this.hx + 26 + Math.sin(u * Math.PI) ** .7 * Math.min(190, this.W - this.hx - 50), GY - 44 - Math.sin(u * TAU) * 16], d = [Math.cos(a), Math.sin(a) * .5]; return { loose: 1, hand: [c[0] - d[0] * L * .5, c[1] - d[1] * L * .5], d, tip: [c[0] + d[0] * L * .5, c[1] + d[1] * L * .5], L } } return { hand: p.hand, d: [p.dx, p.dy], tip: this.spot(p, [p.hand[0] + p.dx * L, p.hand[1] + p.dy * L]), L } }
  ink(age) { const p = this.pose(), s = this.look(p), b = s.loose ? s.hand : this.spot(p, [p.hand[0] + p.dx * s.L * .34, p.hand[1] + p.dy * s.L * .34]); this.trail.push({ x: s.tip[0], y: s.tip[1], bx: b[0], by: b[1], t: -age }) }

  // ---- drawing
  // A clean cartoon line: flat colour, one shadow side, a thin light side and a smooth dark outline. Everything is drawn twice:
  // first a wider dark copy (sil), then the colours on top, which leaves one even outline around the whole figure.
  outlined(fn) { this.sil = 1; fn(); this.sil = 0; fn() }
  edge(p, w = 5.4) { const g = this.g; g.strokeStyle = this.INK; g.lineJoin = g.lineCap = 'round'; g.lineWidth = w; g.stroke(p); if (this.mark) this.reach(p, w) }
  // While a picture is made, notes how far the outline reaches (see reel.js).
  reach(p, w) { if (p.all) { for (const q of p.all) this.reach(q, w); return } if (p.w === undefined) return; const m = this.g.getTransform(), k = this.mark, a = (p.w + w) / 2, b = (p.h + w) / 2, x = m.a * p.cx + m.c * p.cy + m.e, y = m.b * p.cx + m.d * p.cy + m.f, dx = Math.abs(m.a) * a + Math.abs(m.c) * b, dy = Math.abs(m.b) * a + Math.abs(m.d) * b; k[0] = Math.min(k[0], x - dx); k[1] = Math.min(k[1], y - dy); k[2] = Math.max(k[2], x + dx); k[3] = Math.max(k[3], y + dy) }
  part(role, list, hit) {
    const g = this.g; if (!Array.isArray(list)) list = [list]; if (this.sil) { for (const p of list) this.edge(p); return }
    const C = this.shades(role); g.lineJoin = 'round'
    for (const p of list) {
      const z = p.z || 8
      // Hard planes, as if cut with a knife: a deep shadow on the lower left, a bright edge on the upper right, held off the line a little.
      if (z > 3.4) { const k = clamp(z * .23, .9, 7.5); g.fillStyle = C[2]; g.fill(p); g.save(); g.clip(p); const o = new Path2D(); o.rect(-3000, -3000, 6000, 6000); o.addPath(p, new DOMMatrix([1, 0, 0, 1, k, -k * .7])); g.fillStyle = C[1]; g.fill(o, 'evenodd')
        if (z > 7 && !this.lite) { const t = clamp(z * .07, .9, 2.4), i = clamp(z * .055, .8, 1.7), h = new Path2D(), n = new Path2D(); h.addPath(p, new DOMMatrix([1, 0, 0, 1, -i, i * .8])); g.clip(h); n.rect(-3000, -3000, 6000, 6000); n.addPath(p, new DOMMatrix([1, 0, 0, 1, -i - t, (i + t) * .85])); g.fillStyle = C[3]; g.fill(n, 'evenodd') } g.restore() } else { g.fillStyle = C[2]; g.fill(p) }
      g.strokeStyle = C[0]; g.lineWidth = clamp(z * .13, .8, 2); g.stroke(p)
    }
  }
  /** A solid part with planes painted by hand: fn gets the four tones and draws inside the shape. */
  paint(role, p, fn) { if (this.emit) return; this.part(role, p); if (this.sil) return; const g = this.g, C = this.shades(role); g.save(); g.clip(p); fn(C); g.restore(); g.strokeStyle = C[0]; g.lineJoin = 'round'; g.lineWidth = clamp((p.z || 8) * .13, .8, 2); g.stroke(p) }
  pen(p, w = 1.2, a, b, c) { if (this.emit || this.sil) return; const g = this.g; g.fillStyle = c || this.INK; if (!c) g.globalAlpha *= .72; g.fill(stroke(p, Math.max(.8, w), a ?? .5, b ?? .4)); if (!c) g.globalAlpha /= .72 }
  shine(role, l) { if (this.sil || this.emit) return; this.g.fillStyle = this.shades(role)[3]; for (const p of l) this.g.fill(p) }
  blade(p) {
    const s = this.look(p), w = this.Q.w * (this.size > 1 ? 1.15 : 1) * grow('weapon', this.gear.weapon) ** .5, L = s.L, [hx, hy] = s.hand, len = Math.hypot(s.d[0], s.d[1]) || 1, ux = s.d[0], uy = s.d[1], nx = -uy / len, ny = ux / len, sq = mix(.55, 1, p.fl), at = (u, v) => [hx + ux * u + nx * v * sq, hy + uy * u + ny * v * sq]
    ;(this.worn('weapon') || ART.own).draw(this.kit('weapon', { at, L, w }))
  }
  rib(c) { return (a, b, off) => { const l = [], r = []; for (let i = 0; i < c.length; i++) { const q = c[Math.min(i + 1, c.length - 1)], o = c[Math.max(0, i - 1)], t = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2, u = i / (c.length - 1), w = mix(a, b, u), wy = off * u * (9 + Math.sin(this.t * 9 - i) * 2); l.push([c[i].x + Math.cos(t) * w, c[i].y + Math.sin(t) * w + wy]); r.unshift([c[i].x - Math.cos(t) * w, c[i].y - Math.sin(t) * w + wy]) } return soft([...l, ...r]) } }
  cape(p, turn) { const K = this.worn('back'), c = this.cloak, g = this.g; if (K) { g.save(); if (K.pack) turn(); K.draw(this.kit('back', { rib: this.rib(c), c, s: p.sh })); g.restore() } }
  torso(p) { const n = Math.sin(p.lean), q = Math.cos(p.lean), B = (u, v) => [p.hip[0] + n * v + q * u, p.hip[1] - q * v + n * u], it = this.worn('body'), k = this.Z.fit.wide || 1, K = this.Z.rig, g = this.g; g.save(); g.translate(...p.hip); g.rotate(p.lean); g.scale(K.bx, K.by); g.rotate(-p.lean); g.translate(-p.hip[0], -p.hip[1]); if (it) it.draw(this.kit('body', { B: (u, v) => B(u * k, v), f: this })); else if (!this.emit) this.Z.body(this, p, B); const w = this.worn('waist'); if (w) belt(this.kit('waist', { B: (u, v) => B(u * k, v) }), w.c); g.restore() }
  over(p) { const pads = this.worn('shoulder'); if (pads) { const w = this.Z.rig.bx / .86; return this.pad(pads, [p.sh[0] - 10 * w, p.sh[1] + 5], .84 * (this.Z.rig.pad || 1) * (this.Z.rig.th || 1) ** .5) } const it = this.worn('body'), s = [p.sh[0] - 8, p.sh[1] + 5], g = this.g; g.save(); g.translate(...s); g.scale(.7, .62); g.translate(-s[0], -s[1]); this.over1(p, it, s); g.restore() }
  over1(p, it, s) { if (it?.over) it.over(this.kit('body', { s, f: this })) }
  hat(A) { const it = this.worn('head'); if (!it) return; const [x, y, z0, a = 0] = this.Z.fit.hat, z = z0 * grow('head', this.gear.head), c = Math.cos(a) * z, s = Math.sin(a) * z; it.draw(this.kit('head', { H: (u, v) => A(x + u * c - v * s, y + u * s + v * c), r: this.Z.rig.R * z, f: this })) }
  turner(p) { const g = this.g, z = this.Z.rig.z || 1; return () => { if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } g.translate(p.x, p.base); g.scale((2 - p.sy) * z, p.sy * z); g.translate(-p.x, -p.base) } }
  lights(p) { const g = this.g, turn = this.turner(p); g.save(); g.globalAlpha *= .6; this.cape(p, turn); turn(); this.torso(p); this.over(p); g.restore() }
  man(p, bare) {
    const g = this.g, K = this.Z.rig, T = K.th || 1, way = this.way, back = p.dx < -.1 && way !== 'staff', wearing = k => { const o = this.worn(k); return o?.c && !this.emit ? { c: o.c, k: this.kit(k, {}) } : null }, G = wearing('hands'), W = wearing('wrist'), L = wearing('legs'), S0 = wearing('feet'); g.save(); this.sway = Math.sin(this.run * TAU * 2 - .7) * .07 * this.pace + Math.sin(this.t * 2.4) * .02; const turn = this.turner(p); if (!bare) this.cape(p, turn); turn()
    const dirs = (n, a) => { const t = Math.atan2(a[1] - n[1], a[0] - n[0]); return (u, v) => [mix(n[0], a[0], u) - Math.sin(t) * v, mix(n[1], a[1], u) + Math.cos(t) * v] }
    const leg = f => {
      const a = [f[0] - Math.sin(f[2]) * 4, f[1] - 6], n = bend(p.hip, a, K.leg, 1), z = spin(f[0], f[1], f[2]), S = (d => (u, v) => d(u, v * T))(dirs(n, a)), Q = (d => (u, v) => d(u, v * T))(dirs(p.hip, n)), Tc = L?.c.torn ? 'skin' : L ? L.c.m : 'trouser', Bc = S0?.c.torn ? 'skin' : S0 ? S0.c.m : 'boot'
      this.part(Tc, form([Q(-.1, -6.4), Q(.3, -7), Q(.75, -6.2), Q(1.02, -5.6), S(.2, -5.2), S(.4, -4), S(.4, 4), S(.1, 5.8), Q(.95, 5.6), Q(.5, 6.4), Q(.1, 6.6), Q(-.1, 4.6)])); this.pen([Q(.7, 4.6), Q(.98, 1), Q(1, -3)], .9, .2, .3, this.shades(Tc)[0]); if (L) (L.c.torn ? breech : greave)(L.k, L.c, S, Q)
      this.part(Bc, form([z(-5.6, 3.8), z(-6, -2), S(.7, 4.6), S(.26, 5.8), S(.24, -5.6), S(.7, -4.8), z(3.6, -5.4), z(10, -2.8), z(13.4, .8), z(12.8, 3.9)])); if (!S0?.c.torn) this.part(S0 ? S0.c.t : 'leather', form([S(.2, -6.6), S(.36, -6.3), S(.38, 6.4), S(.22, 6.8)])); this.pen([z(-5, 2), z(4, 2.2), z(12.6, 2)], 1, .5, .4, this.shades(Bc)[0]); if (S0) (S0.c.torn ? wrap : shoe)(S0.k, S0.c, z, S)
    }
    const it = this.worn('body'), sl = it?.sleeve, arm = (s, h) => {
      const d = Math.hypot(h[0] - s[0], h[1] - s[1]), e = bend(s, h, Math.max(K.arm, d / 2 + .5), -1), U = dirs(s, e), F = dirs(e, h), q = spin(h[0], h[1], Math.atan2(p.dy, p.dx) + 1.57, 1.24 * Math.min(1.3, T ** .7))
      this.part(sl || 'cloth', limb(s, e, 6 * T, 4.8 * T, 6.6 * T, 6.2 * T)); this.part(sl || 'cloth', limb(e, h, 4.9 * T, 3.8 * T, 5.4 * T, 5 * T)); if (W) cuff(W.k, W.c, e, h); else if (!it?.bare) { this.part(it ? 'leather' : 'wrap', form([F(.3, -5), F(.6, -4.9), F(.92, -4), F(.92, 4), F(.6, 4.9), F(.3, 5.2)])); this.pen([F(.5, -4.4), F(.54, 4.4)], .8, .3, .3, this.shades(it ? 'leather' : 'wrap')[0]); this.pen([F(.72, -4), F(.76, 4)], .8, .3, .3, this.shades(it ? 'leather' : 'wrap')[0]) } if (G) flare(G.k, G.c, e, h); void U; const Hc = G ? G.c.m : 'skin'
      // a closed fist round the grip: back of the hand, three finger lines, a thumb across
      this.part(Hc, form([q(-3.6, -3.8), q(-1.6, -5), q(3, -4.9), q(5.6, -3), q(5.8, 2.8), q(3.6, 4.6), q(-2.4, 4.2), q(-4, 1)])); const C = this.shades(Hc)[0]; for (const v of [-1.9, .3, 2.4]) this.pen([q(5.6, v), q(2.6, v + .2)], .8, .5, .3, C); this.part(Hc, form([q(-3.4, -3.4), q(-.4, -4), q(2.4, -1.6), q(1.8, .4), q(-1, -.6), q(-3.4, -.4)]))
    }
    const loose = this.look(p).loose, off = this.worn('off'), held = off?.c?.held, low = [p.sh[0] + 21 * (K.bx / .86), p.sh[1] + 19], h2 = held ? low : way === 'bow' ? p.hand : loose ? [p.sh[0] - 18, p.sh[1] + 16] : [p.hand[0] - p.dx * 11, p.hand[1] - p.dy * 11], h1 = loose ? [p.sh[0] + 28, p.sh[1] - 2] : way === 'bow' ? [p.hand[0] - p.dx * (9 + p.pl * 19), p.hand[1] - p.dy * (9 + p.pl * 19)] : p.hand
    const pads = this.worn('shoulder'), wide = K.bx / .86; this.dim = 1; leg(p.f2); arm([p.sh[0] + 5 * wide, p.sh[1] + 4], h2); if (pads && !this.emit) this.pad(pads, [p.sh[0] + 13 * wide, p.sh[1] + 1], .72 * T ** .5); this.dim = 0; if (back && !loose) this.blade(p); leg(p.f1); this.torso(p); if (held && !this.emit) this.hold(off, h2, p); this.head(p); if (!back && !loose) this.blade(p); arm([p.sh[0] - 6 * wide, p.sh[1] + 6], h1); this.over(p); g.restore()
  }
  /** One big shoulder pad. */
  pad(it, [x, y], s) { s *= grow('shoulder', this.gear.shoulder); shoulder(this.kit('shoulder', { q: (u, v) => [x + u * s, y + v * s] }), it.c) }
  /** What the other hand carries: a shield, a second blade, or something that glows. */
  hold(off, [x, y], p) { const k = this.kit('off', {}); if (off.c.held === 'blade') { const a = p.dx < 0 ? .5 : -.35, c = Math.cos(a), s = Math.sin(a); off.draw({ ...k, L: this.Q.L * .52, w: this.Q.w * .7, at: (u, v) => [x + c * u - s * v, y + s * u + c * v] }) } else HELD[off.c.held](k, off.c, x + (off.c.held === 'shield' ? 5 : 3), y - (off.c.held === 'shield' ? 0 : 9), off.c.held === 'shield' ? .82 : .62) }
  head(p) { const a = p.lean * .5 - .04, c = Math.cos(a), s = Math.sin(a), R = this.Z.rig.R, [x, y] = p.hd, A = (u, v) => [x + (u * c - v * s) * R, y + (u * s + v * c) * R]; if (this.emit) this.hat(A); else this.Z.head(this, p, A) }
  /** The light of a blade carried on his back does not shine through his head. */
  hide(p) { if (p.dx > .2) return; const g = this.g, R = this.Z.rig.R; g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fill(oval(p.hd[0] - 3, p.hd[1] - 4, R * 1.2, R * 1.15)); g.fill(oval(p.sh[0], p.sh[1] + 12, 15, 15)); g.restore() }
  shadow(x, r) { this.g.drawImage(SHADE.c ||= shade(), x - r * 1.15, GY + 3 - r * .2, r * 2.3, r * .4) }
  /** A soldier of the other side. He is drawn by the same hand as the hero, turned round and dressed for the realm. */
  rival(e, t, near) {
    if (this.emit) return; const [who, best] = RIVALS[this.side][e.k], weapon = best === 'ax-doom' && this.realm < 3 ? 'ax-wood' : best, keep = {}, g = this.g, set = SETS[this.realm], names = ['hero', 'gear', 'c', 'run', 'pace', 'atk', 'fierce', 'cloak', 'hx', 'low', 't', 'blink', 'tier', 'dim', 'size0']; for (const n of names) keep[n] = this[n]
    const bow = weapon.startsWith('bo-'), staff = weapon.startsWith('st-'), a = near || bow || staff ? Math.sin(t * 5) : 0, wind = Math.max(0, a), hit = Math.max(0, -a)
    this.hero = who; this.tier = 0; this.gear = { weapon, shoulder: 'sh-' + set, ...(e.k === 'warrior' ? { hands: 'ha-' + set, legs: 'le-' + set, waist: 'wa-' + set, head: who === 'guard' ? 'visor' : undefined } : e.k === 'caster' ? { waist: 'wa-' + set } : { feet: 'fe-' + set }) }; this.atk = null; this.fierce = 1; this.hx = 0; this.t = t; this.blink = 1; this.low = 0; this.pace = near ? 0 : .8; this.run = t * 1.1
    this.c = { ...REST, sw: bow ? .05 : staff ? -1.3 + hit * .8 : -2.35 - wind * .3 + hit * 2.7, re: bow ? 17 : 11 + hit * 9, lean: hit * .3 - wind * .12, ox: hit * 9 - wind * 4, cr: hit * 5, pl: bow ? wind : 0 }
    g.save(); g.scale(-1, 1); g.translate(0, -GY); const p = this.pose(), n = this.spot(p, p.neck), chain = k => Array.from({ length: 10 }, (_, i) => ({ x: n[0] - i * k * .82, y: n[1] + i * k * .3 + Math.sin(t * 5 - i * .8) * i * .5 })); this.cloak = chain(6); this.man(p); g.restore(); Object.assign(this, keep)
  }
  beastie(e, t, h, near) {
    const g = this.g, B = this.R.blade, P = (r, l) => { if (!this.emit) this.part(r, l, h) }
    const G = (l, hot) => { if (this.sil) { for (const p of l) this.edge(p, 4.8); return } g.fillStyle = h ? '#fff' : hot ? B[1] : hot === undefined ? this.R.eye : B[2]; for (const p of l) g.fill(p) }
    // A burning eye: no white, no pupil, only a glowing half moon cut off by a heavy brow that gives the mood.
    const eye = (x, y, rx, ry, lid = .3, tilt = .3) => { if (this.sil || this.emit) return; const v = u => y - ry * (1 - lid) - u * ry * tilt * 1.2, o = form([[x - rx * 1.1, v(-1.1), 1], [x + rx * 1.1, v(1.1), 1], [x + rx * .74, y + ry * .62], [x, y + ry * .86], [x - rx * .74, y + ry * .62]]); g.fillStyle = this.R.eye; g.fill(o); g.save(); g.clip(o); g.fillStyle = blend(this.R.eye, '#ffffff', .62); g.fill(oval(x, y + ry * .62, rx * .62, ry * .34)); g.restore(); g.strokeStyle = blend(this.R.eye, '#160a14', .72); g.lineWidth = 1.2; g.stroke(o) }
    HORDE[e.k](P, G, B, { t, near, eye, boss: e.boss, pen: (p, w, a, b, c) => { if (!h) this.pen(p, w, a, b, c && this.shades(c)[0]) }, bite: near ? 1 + Math.sin(t * 6) : .2, lift: e.boss ? Math.max(0, Math.sin(t * 1.7)) * 13 : Math.max(0, Math.sin(t * 2.3)) * 6, crown: (x, y, r) => CROWNS[this.R.id](P, (l, k) => G(l, k ? 1 : 0), x, y, r, t) })
  }
}
export { TIERS, FOE, LAIR, SETS, RIVALS, REST, RUN, STANCE, Figure }
