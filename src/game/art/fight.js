import { TAU, H, GY, $r, mix, clamp, damp, hash, EASE, near, band, bend, blend, TONE, BEAST } from './util.js'
import { DETAIL, PAL, use, snap } from './pixel.js'
import { nz, ST, begin, form, soft, poly, ball, join, limb, spin, stroke } from './brush.js'
import { REALMS } from './realms.js'
import { paintScene } from './scenes.js'
import { MOVES, COMBOS } from './moves.js'
import { SKINS, LOCKS, HEROES } from './heroes.js'
import { ART, GLOW, ragged } from './gear.js'
import { ICONS } from './icons.js'
import { HORDE, CROWNS } from './foes.js'
const TIERS = [{ n: 'Day 1', L: 104, w: 10, arc: .96 }, { n: 'Day 7', L: 118, w: 11.5, arc: 1.0 }, { n: 'Day 30', L: 132, w: 13.5, arc: 1.08, waves: 1 }, { n: 'Day 100', L: 148, w: 15.5, arc: 1.16, waves: 1, aura: 1 }]
const FOE = { imp: { r: 27, h: 34, hp: 2.4, v: 46 }, bat: { r: 15, h: 16, hp: 2, v: 56, fly: 62 }, ghost: { r: 24, h: 46, hp: 3.4, v: 34, fly: 8 }, golem: { r: 32, h: 60, hp: 6, v: 22 } }
const WAVES = [['imp', 'imp', 'bat', 'imp'], ['ghost', 'imp', 'bat', 'ghost'], ['golem', 'imp', 'bat', 'imp', 'bat'], ['boss']]
const REST = { sw: -2.5, fl: 1, re: 15, lean: 0, ox: 0, jy: 0, cr: 0, rot: 0, sy: 1 }, RUN = 19, STANCE = .34


class Fight {
  constructor(cv, o = {}) {
    Object.assign(this, { cv, realm: 0, hero: 'wanderer', detail: 'mid', line: 'dark', style: { hair: 'mane', skin: 1, lock: 4 }, gear: {}, tier: 1, journey: true, app: false, might: 100, moves: null, next: null }, o); this.g = cv.getContext('2d'); this.t = this.cam = this.stop = this.shake = this.flash = this.slow = this.run = this.pace = this.zoom = this.hits = this.hitT = 0; this.wave = -1
    this.E = []; this.P = []; this.F = []; this.trail = []; this.arcs = []; this.ghosts = []; this.dead = []; this.c = { ...REST }; this.atk = null; this.queue = []; this.past = []; this.buff = { swift: 0, fuel: 0 }; this.card = 0; this.blink = 2; this.carry = 0; this.low = 1
    this.tail = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })); this.scarf = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })); this.em = document.createElement('canvas'); this.em2 = document.createElement('canvas'); this.resize(); this.spawn(this.hx + 150)
  }
  resize() { const c = this.cv, d = Math.min(this.maxDpr || 3, window.devicePixelRatio || 1); if (c.clientWidth && !this.fixed) { c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d) } this.k = Math.max(1, c.height) / H; this.ps = Math.max(1, Math.round(this.k / DETAIL[this.detail])); this.q = this.k / this.ps; this.W = c.width / this.k; this.hx = clamp(this.W * .27, 74, 200) }
  get Z() { return HEROES[this.hero] }
  get angry() { return !!(this.atk && this.atk.t < .7) || this.fierce } get shut() { return this.blink < 0 && !this.angry }
  tone(k) { const id = 't' + this.realm + k + this.style.skin + this.style.lock; return TONE[id] ||= blend(k === 'skin' ? SKINS[this.style.skin] : k === 'hair' ? LOCKS[this.style.lock] : k[0] === '#' ? (k.length < 7 ? '#ffffff' : k) : this.Z.col[k] || '#ff00ff', this.R.body, .02) }
  get INK() { return TONE['i' + this.realm] ||= blend(this.R.body, '#05030a', .55) }
  shades(k) {
    const R = this.R, id = 's' + this.realm + (this.dim ? 1 : 0) + k + this.style.skin + this.style.lock; if (TONE[id]) return TONE[id]; let m
    if (k.startsWith('foe')) m = { '': BEAST[R.id][0], 2: BEAST[R.id][1], D: blend(BEAST[R.id][0], '#150d1a', .45), C: BEAST[R.id][2], B: '#efe2c0', M: blend(BEAST[R.id][3], '#2a2440', .12), V: '#0b0712', I: R.blade[2] }[k.slice(3)]; else m = this.tone(k)
    if (this.dim) m = blend(m, R.body2, .5); const sh = k === 'skin' ? blend(m, '#8a2f45', .36) : blend(blend(m, '#2c1c56', .42), R.body2, .12); return TONE[id] = [blend(sh, '#150d1a', .58), sh, m, k === 'hair' ? blend(m, '#a9b4ff', .34) : blend(m, '#fff3cf', .46)]
  }
  // Facial features are placed pixel by pixel; nothing this small can be left to chance.
  face(A, a) {
    if (this.emit) return; const g = this.g, q = this.q, T = g.getTransform(), S = this.ss, B = q > .55 ? 1.35 : q < .4 ? .8 : 1, n = v => Math.max(1, Math.round(v * B)), at = (u, v) => { const [x, y] = A(u, v); return [Math.round((x * T.a + T.e) / S), Math.round((y * T.d + T.f) / S)] }, R = (x, y, w, h, c) => { g.fillStyle = use(c); g.fillRect(x * S, y * S, w * S, h * S) }, ink = '#1a1020', W = '#ffffff', deep = '#9a4a1c', iris = this.Z.eye, brow = blend(this.shades('hair')[1], ink, .4)
    if (Math.abs(T.b) > .01) { for (const u of [.2, .74]) this.dab(ink, [form([A(u - .1, .1), A(u + .1, .1), A(u + .1, .5), A(u - .1, .5)])]); return }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const [x1, y1] = at(.08, .14), [x2] = at(.66, .14), h = n(4)
    for (const [x, w, far] of [[x1, n(3), 0], [x2, n(2), 1]]) { if (this.shut) { R(x, y1 + n(2), w, 1, ink); continue } const c = far ? x : x + 1, cw = far ? w : w - 1; R(x, y1, w, h, W); R(c, y1, cw, h, ink); R(c, y1 + h - n(2), cw, n(1), deep); R(c, y1 + h - n(1), cw, n(1), iris); R(c, y1 + 1, 1, 1, W); R(x - (far ? 0 : 1), y1 - 1, w + 1, 1, ink) }
    const by = y1 - n(2) - 1; if (a) { R(x1 - 1, by, n(2), 1, brow); R(x1 - 1 + n(2), by + 1, n(2), 1, brow); R(x2 - 1, by + 1, n(2), 1, brow); R(x2 + n(2) - 1, by, 1, 1, brow) } else { R(x1 - 1, by, n(3), 1, brow); R(x2, by, n(2), 1, brow) }
    const [mx, my] = at(.46, .7); if (a) { R(mx - 1, my, n(3), n(2), '#5a1420'); R(mx - 1, my, n(3), 1, W) } else R(mx, my, n(2), 1, '#8a3b33'); { const [cx, cy] = at(.5, .52); R(cx, cy, 1, 1, '#b8574f'); R(cx + 1, cy - 1, 1, 1, '#b8574f'); R(cx + 1, cy + 1, 1, 1, '#b8574f') } g.restore()
  }
  talk(k, wait = 0) { const s = this.Z.lines[k]; if (s) this.word = { s, t: -wait } }
  get fx() { return this.light(this.gear.weapon) }
  light(id) { const x = ART[id]?.x; return x ? GLOW[x] : this.R.blade }
  lit(c, l) { const g = this.g; if (!Array.isArray(l)) l = [l]; if (!this.emit) { g.strokeStyle = use(this.INK); g.lineJoin = 'round'; for (const p of l) if ((p.z || 6) * this.q > 2.4) { g.lineWidth = 2 / this.q; g.stroke(p) } } g.fillStyle = use(c); for (const p of l) g.fill(p) }
  flat(c, l) { if (this.emit) return; this.g.fillStyle = use(c); for (const p of Array.isArray(l) ? l : [l]) this.g.fill(p) }
  worn(k) { return ART[this.gear[k]] || null }
  // everything an item needs to draw itself; lights are the only thing painted in the glow pass
  kit(k, o) { return { X: this.light(this.gear[k] || (k === 'weapon' ? 'own' : '')), t: this.t, F: (c, l) => this.flat(c, l), f: this, P: (c, l) => { if (!this.emit) this.part(c, l) }, G: (c, l) => this.lit(c, l), pen: (...a) => this.pen(...a), ...o } }
  get R() { return REALMS[this.realm] } get Q() { return TIERS[this.tier] } get size() { return this.buff.fuel > 0 ? 1.28 : 1 }
  go(i) { if (i !== this.realm && !this.wipe) this.wipe = { t: 0, to: i } }
  enter(i) { this.realm = i; this.E = []; this.dead = []; this.P = []; this.F = []; this.arcs = []; this.wave = -1; this.card = 2.6; this.spawn(); this.onrealm?.(i) }
  spawn(at, boss = this.app && !!this.stage?.boss) { do this.wave = (this.wave + 1) % WAVES.length; while (this.app && (WAVES[this.wave][0] === 'boss') !== !!boss); if (WAVES[this.wave][0] === 'boss') this.talk('boss'); let x = at || this.W + 24; for (const k of WAVES[this.wave]) { const b = k === 'boss', f = FOE[b ? 'golem' : k]; this.E.push({ k: b ? 'golem' : k, boss: b, s: b ? 1.5 : $r(.96, 1.08) * (k === 'imp' ? 1.26 : k === 'bat' ? 1.15 : 1), x: x + (b ? 40 : 0), y: 0, z: 0, vz: 0, vx: 0, hp: b ? 24 : f.hp, max: b ? 24 : f.hp, id: $r(99), hit: 0, sq: 0 }); x += f.r * $r(1.5, 2.3) } }
  p(o) { if (this.P.length < 380) this.P.push({ t: 0, vx: 0, vy: 0, g: 0, s: 2, rot: $r(TAU), vr: 0, life: .5, ...o }) }

  // The realm's boss steps out for a real fight.
  duel() { this.fighting = true; this.wipe = null; this.E = []; this.won = 0; this.spawn(this.hx + 190, 1); this.card = 0 }
  // The app says which wave this is and how far through it he is. A boss stays until its wave is over, however long that takes.
  on(wave, part, boss) {
    const was = this.stage; this.stage = { wave, part, boss }; const b = this.E.find(e => e.boss)
    if (!was) { if (boss) { this.E = []; this.spawn(this.hx + 190) } return }
    if (b && (!boss || wave !== was.wave)) { b.hp = 0; this.kill(b, GY - b.z - FOE.golem.h * b.s, FOE.golem) }
    else if (boss && !b && !this.wipe && !(this.won > 0)) for (const e of this.E) if (e.hp > 0) { e.hp = 0; this.kill(e, GY - e.z - FOE[e.k].h * e.s, FOE[e.k]) }
  }
  shout(s) { this.say = { s, t: 0 } }
  cast(h, label) { this.comboName = ''; if (!label) this.talk(h, h === 'focus' ? 1.5 : 1.1);
    const say = s => this.shout(label || s)
    if (h === 'stretch') { this.buff.swift = 5; say('Swift') } else if (h === 'food') { this.buff.fuel = 7; say('Fuelled'); for (let i = 0; i < 16; i++) this.p({ k: 'mote', x: this.hx + $r(-24, 24), y: GY - $r(8), vy: -$r(50, 130), s: $r(1.5, 3), life: $r(.5, 1) }) }
    else if (h === 'gym') { say('Heavy blow'); this.play(['slam'], 1) }
    else if (h === 'move') { say('Fleet'); this.buff.swift = 2.5; this.play(['dash', 'spin']) }
    else if (h === 'water' || h === 'rest') { say(h === 'rest' ? 'Rested' : 'Renewed'); for (let i = 0; i < 3; i++) this.p({ k: 'ring', x: this.hx, y: GY - 36, s: 12 + i * 14, life: .55 + i * .16 }); for (let i = 0; i < 22; i++) this.p({ k: 'mote', x: this.hx + $r(-32, 32), y: GY - $r(8), vy: -$r(50, 130), s: $r(1.5, 3.2), life: $r(.7, 1.3) }) }
    else { say('Focus'); this.slow = 1.1; this.ult = { t: 0 } }
  }
  play(list, big) { this.queue = [...list]; this.big = big; this.atk = null; this.nextMove() }
  combo(name) { this.comboName = name; this.play(COMBOS[name]) }
  nextMove() { const n = this.queue.shift(); if (!n) return; const m = MOVES[n]; this.atk = { n, m, t: 0, from: { ...this.c }, ei: new Set(), sw0: null }; if (this.atk.from.rot) this.atk.from.rot = 0 }
  choose() { const can = Object.keys(COMBOS).filter(k => this.moves ? this.moves.includes(k) : k !== 'Tempest' || this.tier > 1), fresh = can.filter(k => !this.past.includes(k)), all = fresh.length ? fresh : can, k = all[(Math.random() * all.length) | 0]; this.past = [k, ...this.past].slice(0, 3); this.combo(k) }

  hurt(e, d, o = {}) {
    if (e.hp <= 0) return; const f = FOE[e.k], y = GY - e.z - f.h * e.s, B = this.R.blade; if (!(e.boss && this.stage)) e.hp -= d; e.hit = .13; e.sq = 1; if (!e.boss) { e.vx += (o.push ?? 95) * (e.k === 'golem' ? .5 : 1); if (o.up) e.vz = Math.max(e.vz, o.up * (e.k === 'golem' ? .4 : 1)) } else e.vx += 14
    this.hits++; this.hitT = 1.6; const n = Math.round(d * (this.app ? this.might * .3 : 31 * (1 + this.tier * 1.4)) * $r(.85, 1.2)), crit = d > 1.5
    this.F.push({ x: e.x + $r(-1, 1) * f.r * e.s * .6, y: y - f.h * e.s * $r(.5, .9) - 4, vy: -95, t: 0, n: n.toLocaleString(), crit }); this.p({ k: 'flare', x: e.x - 5, y: y + $r(-6, 6), s: f.r * (crit ? 1.9 : 1.4), life: .15, rot: $r(-.6, .6) })
    for (let i = 0; i < 9; i++) this.p({ k: 'spark', x: e.x, y, vx: $r(40, 340), vy: $r(-260, 90), g: 500, s: $r(1, 2.2), life: $r(.18, .42) })
    if (e.hp <= 0) this.kill(e, y, f)
  }
  kill(e, y, f) {
    const R = f.r * e.s; this.dead.push({ e: { ...e, hit: 0 }, t: 0, a: $r(-.9, .5), x: e.x, z: e.z, life: e.boss ? 1.4 : .5, y }); for (let i = 0; i < (e.boss ? 60 : 15); i++) this.p({ k: 'ash', x: e.x + $r(-R, R) * .8, y: y + $r(-R, R) * .8, vx: $r(-30, 170), vy: $r(-190, 10), g: -20, s: $r(.08, .2) * R, vr: $r(-7, 7), life: $r(.5, 1.2) })
    for (let i = 0; i < (e.boss ? 16 : 2); i++) this.p({ k: 'orb', x: e.x, y, vx: $r(-60, 150), vy: $r(-240, -110), g: 620, s: $r(2.4, 3.6), life: $r(1, 1.5) }); this.p({ k: 'ring', x: e.x, y, s: R * .7, life: e.boss ? .7 : .3 })
    if (e.boss) { this.slow = .9; this.shake = 15; this.flash = .5; this.won = 1.9 }
  }
  strike(o = {}) {
    const reach = (64 + this.Q.L * .52) * this.size * (o.far || 1), hx = this.hx + this.c.ox * .7; let n = 0
    for (const e of this.E) if (e.hp > 0 && e.x - hx < reach + FOE[e.k].r * e.s * .5) { this.hurt(e, o.d ?? (1 + (this.tier > 1 ? .4 : 0)), o); n++ } if (n) { this.stop = o.stop ?? .05; this.shake = Math.max(this.shake, o.shake ?? 3.5) }
  }
  event(a, e) {
    const [, k, ...v] = e, x = this.hx + this.c.ox, y = GY - 48 + this.c.jy * 1.2, r = (this.Q.L + 20) * this.Q.arc * this.size
    if (k === 'hit') this.strike(v[0]); else if (k === 'arc') this.arcs.push({ x: x + 6, y, a0: v[0], a1: v[1], r, f: 1, t: 0, life: .3 }); else if (k === 'flat') this.arcs.push({ x: x + 4, y: y + 4, a0: v[0], a1: v[1], r: r * 1.05, f: .3, t: 0, life: .3 })
    else if (k === 'lance') this.p({ k: 'lance', x: x + 26, y: y + 2, s: r * 1.5, life: .22, rot: 0 }); else if (k === 'charge') for (let i = 0; i < 7; i++) { const q = $r(TAU), d = $r(40, 70); this.p({ k: 'mote', x: x - 20 + Math.cos(q) * d, y: y - 40 + Math.sin(q) * d, vx: -Math.cos(q) * d * 3, vy: -Math.sin(q) * d * 3, s: $r(1.5, 3), life: .32 }) }
    else if (k === 'beam') this.arcs.push({ fly: 1, x: x + 40, y: GY - 54, a0: -1.25, a1: 1.25, r: 60 + this.tier * 9, f: 1, t: 0, life: .7, vx: 430, h: new Set() })
    else if (k === 'streak') this.p({ k: 'lance', x: x - 20, y: GY - 46, s: 170, life: .28, rot: 0 })
    else if (k === 'cuts') { for (let i = 0; i < v[0] + this.tier * 2; i++) this.p({ k: 'cut', x: this.hx + $r(50, 150), y: GY - $r(14, 90), rot: $r(-.9, .9), s: $r(90, 170), life: .24, wait: i * .014 }) }
    else if (k === 'scrape') { const p = this.look(this.pose()); for (let i = 0; i < 7; i++) this.p({ k: 'spark', x: p.tip[0], y: GY - 2, vx: $r(-160, 40), vy: $r(-190, -40), g: 520, s: $r(1, 2), life: $r(.2, .45) }) }
    else if (k === 'land') { this.shake = Math.max(this.shake, 4); this.dust(x, 9) }
    else if (k === 'quake') { const b = this.big; this.strike({ far: b ? 3 : 1.5, d: b ? 6 : 1.8, up: b ? 260 : 150, stop: .09, shake: b ? 14 : 8 }); this.shake = Math.max(this.shake, b ? 14 : 8); this.flash = b ? .32 : .1; this.p({ k: 'shock', x: x + 52, y: GY, s: 24, life: .45 }); const n = b ? 10 : 4 + this.tier; for (let i = 0; i < n; i++) this.p({ k: 'spike', x: x + 60 + i * 24, y: GY + 2, s: mix(28, 58, hash(i * 3 + this.t)) * (b ? 1.35 : 1) * (1 - i / n * .45), life: .55, wait: i * .032, rot: $r(-.22, .28) }); this.dust(x + 50, 16); this.big = 0 }
    if (this.Q.waves && k === 'arc' && a.n === 'chop') this.arcs.push({ fly: 1, x: x + 30, y: GY - 54, a0: -1.1, a1: 1.1, r: 50, f: 1, t: 0, life: .5, vx: 460, h: new Set() })
  }
  dust(x, n) { for (let i = 0; i < n; i++) this.p({ k: 'dust', x: x + $r(-22, 22), y: GY, vx: $r(-140, 140), vy: $r(-80, -8), s: $r(2.5, 6.5), life: $r(.25, .6) }) }
  keys(a, u) {
    const c = { ...a.from }, K = a.m.k; let t0 = 0, prev = a.from, sw = a.from.sw
    for (let i = 0; i < K.length; i++) { const [t1, v, e] = K[i], n = { ...prev }; for (const q in v) if (q !== 'sw' && q !== 'd') n[q] = v[q]; n.sw = v.sw !== undefined ? near(sw, v.sw) : sw + (v.d || 0); if (u < t1 || i === K.length - 1) { const f = EASE[e || 'd'](clamp((u - t0) / (t1 - t0))); for (const q in REST) c[q] = mix(prev[q], n[q], f); return c } prev = n; sw = n.sw; t0 = t1 } return c
  }
  step(dt) {
    this.t += dt; const raw = dt; if (this.stop > 0) { this.stop -= dt; dt *= .05 } if (this.slow > 0) { this.slow -= raw; dt *= .32 }
    this.shake *= Math.exp(-raw * 9); this.flash *= Math.exp(-raw * 9); this.zoom *= Math.exp(-raw * 3); this.card = Math.max(0, this.card - raw); this.hitT -= raw; if (this.hitT <= 0) this.hits = 0; for (const b in this.buff) this.buff[b] = Math.max(0, this.buff[b] - dt); this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4)
    if (this.wipe) { const w = this.wipe, b = w.t; w.t += raw / .75; if (b < .5 && w.t >= .5) this.enter(w.to); if (w.t >= 1) this.wipe = null } if (this.won > 0) { this.won -= raw; if (this.won <= 0) { this.fighting = false; this.onwin?.(); if (this.app) this.spawn(); else if (this.journey) this.go((this.realm + 1) % REALMS.length); else this.spawn() } }
    const live = this.E.filter(e => e.hp > 0), gap = Math.min(...live.map(e => e.x - FOE[e.k].r * e.s * .6), 9e9) - this.hx, inReach = gap < 74 + this.Q.L * .22, moving = !this.atk && !inReach && !(this.won > 0), speed = moving ? 215 : 0
    this.pace = damp(this.pace, moving ? 1 : 0, 14, dt); const sc = this.sc = 215 * this.pace; this.cam += sc * dt; this.run += sc * dt * STANCE / (2 * RUN); if (moving && !this.was) this.carry ^= 1; this.was = moving
    for (const l of [this.P, this.trail, this.dead, this.ghosts, this.F]) for (const p of l) { p.x -= sc * dt; if (p.bx !== undefined) p.bx -= sc * dt } for (const a of this.arcs) a.x -= sc * dt
    if (!this.atk && inReach && !this.wipe) { if (!this.queue.length) this.choose(); else this.nextMove() }
    if (this.atk) {
      const a = this.atk, rate = (this.buff.swift > 0 ? 1.8 : 1) / a.m.dur, n = 9, d = dt * rate / n
      for (let i = 0; i < n; i++) { a.t += d; this.c = this.keys(a, Math.min(1, a.t)); this.ink(raw * (i + 1 - n) / n) } for (const e of a.m.ev) if (a.t >= e[0] && !a.ei.has(e)) { a.ei.add(e); this.event(a, e) }
      if (a.m.ghost || this.buff.swift > 0 || (this.tier > 2 && a.t < .6)) { this.gt = (this.gt || 0) + dt; if (this.gt > .045) { this.gt = 0; { const s = this.me; if (s?.c) { const c = document.createElement('canvas'); c.width = s.c.width; c.height = s.c.height; const g = c.getContext('2d'); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = this.fx[2]; g.fillRect(0, 0, c.width, c.height); this.ghosts.push({ t: 0, c, x: s.x, x0: s.x, y: s.y }) } } } }
      if (a.t >= 1) { this.atk = null; this.c.rot = 0; const close = this.E.some(e => e.hp > 0 && e.x - this.hx < 175); if (this.queue.length && (close || a.m.air || this.forced)) this.nextMove(); else this.queue = [] }
    } else {
      const drag = this.carry && this.pace > .5, tgt = { ...REST, sw: near(this.c.sw, drag ? 2.74 : -2.45), re: drag ? 13 : 9, lean: .2 * this.pace }; for (const q in REST) this.c[q] = damp(this.c[q], tgt[q], q === 'sw' ? 13 : 16, dt)
      if (drag && Math.random() < dt * 34) { const p = this.look(this.pose()); this.p({ k: 'spark', x: p.tip[0], y: GY - 1, vx: $r(-190, -40), vy: $r(-130, -20), g: 460, s: $r(.8, 1.8), life: $r(.15, .4) }) }
      const st = Math.floor(this.run * 2); if (moving && st !== this.st) { this.st = st; for (let i = 0; i < 3; i++) this.p({ k: 'dust', x: this.hx - 4, y: GY, vx: $r(-70, -10), vy: $r(-46, -8), s: $r(2, 4), life: $r(.2, .4) }) }
    }
    this.low = damp(this.low, this.atk ? 0 : 1, 18, dt); for (const p of this.trail) p.t += dt; this.trail = this.trail.filter(p => p.t < .17)
    if (this.ult) { const u = this.ult; u.t += raw / .5; if (!u.d && u.t > 1) { u.d = 1; this.flash = .45; this.shake = 12; for (let i = 0; i < 15; i++) this.p({ k: 'cut', x: this.W * .58 + $r(-this.W * .28, this.W * .32), y: GY - $r(5, 160), rot: $r(TAU), s: $r(200, 380), life: .4, wait: i * .014 }); for (const e of live) if (e.x < this.W + 60) this.hurt(e, 7, { push: 140, up: 120 }) } if (u.t > 2) this.ult = null }
    for (const e of this.E) { const f = FOE[e.k]; if (e.boss && this.stage && e.hp > 0) e.hp = Math.max(.01, e.max * (1 - this.stage.part)); e.hit = Math.max(0, e.hit - dt); e.sq *= Math.exp(-dt * 11); e.vx *= Math.exp(-dt * 6); const hold = e.x - this.hx > (e.boss ? 112 : 60); e.x += (e.vx - (hold ? f.v * (e.boss ? .9 : 1) : 0) - sc) * dt; if (f.fly) { e.off = damp(e.off ?? 0, 0, 3, dt) + e.vz * dt * .5; e.vz *= Math.exp(-dt * 5); e.z = f.fly + Math.sin(this.t * 3.4 + e.id) * 6 + e.off } else { e.vz -= 900 * dt; e.z = Math.max(0, e.z + e.vz * dt); if (!e.z) { if (e.vz < -120) e.sq = .7; e.vz = 0 } } if (e.x < 10) e.x = 10 }
    { const S = this.E.filter(e => !FOE[e.k].fly).sort((a, b) => a.x - b.x); for (let i = 1; i < S.length; i++) { const m = (FOE[S[i].k].r * S[i].s + FOE[S[i - 1].k].r * S[i - 1].s) * .82, d = S[i].x - S[i - 1].x; if (d < m) S[i].x += (m - d) * Math.min(1, dt * 10) } } this.E = this.E.filter(e => e.hp > 0); if (!this.E.length && !(this.won > 0) && !this.wipe) this.spawn()
    for (const w of this.arcs) { w.t += dt; if (w.fly) { w.x += w.vx * dt; for (const e of this.E) if (!w.h.has(e) && Math.abs(e.x - w.x - w.r * .7) < 26) { w.h.add(e); this.hurt(e, 1.2, { push: 120 }) } } } this.arcs = this.arcs.filter(a => a.t < a.life); for (const o of this.dead) o.t += dt; this.dead = this.dead.filter(o => o.t < o.life); for (const o of this.ghosts) o.t += dt; this.ghosts = this.ghosts.filter(o => o.t < .2); for (const o of this.F) { o.t += raw; o.y += o.vy * raw; o.vy *= Math.exp(-raw * 4) } this.F = this.F.filter(o => o.t < .75); if (this.say && (this.say.t += raw) > 1.3) this.say = null; if (this.word && (this.word.t += raw) > 3) this.word = null
    for (const p of this.P) { if (p.wait > 0) { p.wait -= dt; continue } p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.k === 'orb') { if (p.y > GY - 3 && p.vy > 0) { p.y = GY - 3; p.vy *= -.45; p.vx *= .6 } if (p.t > .5) { const q = 1 - Math.exp(-dt * 9); p.x = mix(p.x, this.hx, q); p.y = mix(p.y, GY - 36, q); p.g = 0; p.vy = 0; if (Math.abs(p.x - this.hx) < 9) p.t = p.life } } else if (p.y > GY && p.vy > 0 && (p.k === 'spark' || p.k === 'ash')) { p.y = GY; p.vy *= -.35; p.vx *= .6 } } this.P = this.P.filter(p => p.t < p.life)
    this.air(dt); if (this.Q.aura && Math.random() < dt * 34) this.p({ k: 'mote', x: this.hx + this.c.ox + $r(-20, 20), y: GY - $r(6), vy: -$r(40, 110), s: $r(1, 2.4), life: $r(.35, .8) })
    this.cloth(raw, sc)
  }
  cloth(raw, sc) {
    const p = this.pose(), nk = this.spot(p, p.neck), on = 0; this.sim(this.scarf, 7.6, 250, nk, raw, sc); this.sim(this.tail, 6.2, 70, nk, raw, sc); if (this.tier > 2 && Math.random() < raw * 9) this.p({ k: 'dot', c: this.fx[2], x: p.hd[0] + $r(-50, 44), y: p.hd[1] + $r(-30, 60), vx: $r(-10, 10), vy: -$r(8, 26), s: $r(.8, 1.7), life: $r(.7, 1.4) })
  }
  sim(c, L, wt, nk, raw, sc) {
    c[0].x = nk[0]; c[0].y = nk[1]
    for (let i = 1; i < c.length; i++) { const o = c[i], vx = (o.x - o.px) * .88, vy = (o.y - o.py) * .88; o.px = o.x; o.py = o.y; o.x += vx - (40 + sc * 4.5 + Math.sin(this.t * 8 + i) * 80) * raw * raw * 8; o.y += vy + wt * raw * raw * 8 + Math.sin(this.t * 11 - i * .9) * .34 }
    for (let k = 0; k < 5; k++) for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], dx = b.x - a.x || .01, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (d - L) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m } else { a.x += dx * m * .5; a.y += dy * m * .5; b.x -= dx * m * .5; b.y -= dy * m * .5 } b.y = Math.min(b.y, GY - 2) }
  }
  air(dt) { const k = this.R.amb, W = this.W, n = { leaf: 7, drop: 16, sand: 34, spore: 13, snow: 34, ember: 26, star: 12 }[k]; if (Math.random() < dt * n) { const o = { leaf: { y: $r(20, 190), x: W + 10, vx: -$r(40, 90), vy: $r(8, 30), s: $r(2, 3.8), vr: $r(-3, 3), life: 5 }, drop: { y: GY - $r(6), x: $r(W * 1.2), vy: -$r(20, 60), s: $r(1, 2.6), life: $r(1, 2.4) }, sand: { y: $r(60, GY), x: W + 20, vx: -$r(260, 460), s: $r(10, 34), life: 1.6 }, spore: { y: $r(90, GY), x: $r(W * 1.2), vx: $r(-16, 6), vy: -$r(6, 22), s: $r(1, 2.6), life: $r(2, 4) }, snow: { y: -6, x: $r(W * 1.5), vx: -$r(30, 80), vy: $r(40, 95), s: $r(.8, 2.4), life: 6 }, ember: { y: GY + $r(16), x: $r(W * 1.25), vx: -$r(10, 55), vy: -$r(25, 85), s: $r(.8, 2.1), life: $r(1.4, 3) }, star: { y: $r(10, GY - 20), x: $r(W * 1.1), vy: -$r(2, 12), s: $r(.8, 2), life: $r(1.2, 2.6) } }[k]; this.p({ k: 'amb', a: k, ...o }) } }

  // ---- the rig: big head, small body, bigger sword
  pose(c = this.c, run = this.run, m = this.pace) {
    const K = this.Z.rig, idle = 1 - m, u = run % 1, J = c.jy * 1.2, bob = Math.sin(run * TAU * 2 + .9) * 3.6 * m + Math.sin(this.t * 2.1) * 1.1 * idle, lt = c.lean * .8 + .03 + .2 * m, x = this.hx + c.ox, hip = [x, GY - K.hip + c.cr * 1.5 + bob + J], n = Math.sin(lt), q = Math.cos(lt), sh = [hip[0] + n * K.sp, hip[1] - q * K.sp], hd = [sh[0] + n * 11 + 3, sh[1] - q * 19 - 1]
    const foot = o => { const s = (u + o) % 1; let fx, fy = 0, r = 0; if (s < STANCE) { fx = mix(K.st, -K.st, s / STANCE); r = mix(-.2, .55, s / STANCE) } else { const v = (s - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v); fx = mix(-K.st, K.st, e); fy = Math.sin(v * Math.PI) ** .8 * 15 * (1 - v * .3); r = mix(1.15, -.3, e) } const st = o ? -10 : 8, wide = this.atk && !this.atk.m.air ? 1.35 : 1, up = c.jy < -6 ? 1 : 0; return [x + fx * m + st * idle * wide + (up ? (o ? -5 : 5) : 0), Math.min(GY - 4, GY - 4 - fy * m + J * (up ? .92 : 1) - (up ? (o ? 6 : 15) : 0)), r * m + (up ? .55 : 0)] }
    const dx = Math.cos(c.sw), dy = Math.sin(c.sw) * c.fl, up = Math.max(0, -dy), hand = [sh[0] + 5 + dx * c.re * 1.2 + this.low * 6, sh[1] + 6 + dy * c.re * 1.2 - up * 13 * (this.atk ? 1 : .2) + this.low * (dy < 0 ? 17 : 5)], sy = 1 + (c.sy - 1) * .5
    return { x, hip, sh, hd, hand, dx, dy, fl: c.fl, lean: lt, rot: c.rot, sy, f1: foot(0), f2: foot(.5), neck: [sh[0] - 5, sh[1] - 2], mid: [x, GY - 50 + J], base: GY + J }
  }
  spot(p, a) { let [x, y] = a; y = p.base + (y - p.base) * p.sy; x = p.x + (x - p.x) * (2 - p.sy); if (p.rot) { const c = Math.cos(p.rot), s = Math.sin(p.rot), dx = x - p.mid[0], dy = y - p.mid[1]; x = p.mid[0] + dx * c - dy * s; y = p.mid[1] + dx * s + dy * c } return [x, y] }
  look(p) { const L = this.Q.L * this.size * (this.Z.len || 1), f = this.atk?.m.fly; if (f && this.atk.t > f[0] && this.atk.t < f[1]) { const u = (this.atk.t - f[0]) / (f[1] - f[0]), a = u * 34, c = [this.hx + 26 + Math.sin(u * Math.PI) ** .7 * Math.min(190, this.W - this.hx - 50), GY - 44 - Math.sin(u * TAU) * 16], d = [Math.cos(a), Math.sin(a) * .5]; return { loose: 1, hand: [c[0] - d[0] * L * .5, c[1] - d[1] * L * .5], d, tip: [c[0] + d[0] * L * .5, c[1] + d[1] * L * .5], L } } return { hand: p.hand, d: [p.dx, p.dy], tip: this.spot(p, [p.hand[0] + p.dx * L, p.hand[1] + p.dy * L]), L } }
  ink(age) { const p = this.pose(), s = this.look(p), b = s.loose ? s.hand : this.spot(p, [p.hand[0] + p.dx * s.L * .34, p.hand[1] + p.dy * s.L * .34]); this.trail.push({ x: s.tip[0], y: s.tip[1], bx: b[0], by: b[1], t: -age }) }

  // ---- drawing
  // One drawn shape: heavy ink on the shadow side, thin on the lit side, a flat colour, a hard-edged cel shadow.
  part(role, list, hit) {
    const g = this.g; if (!Array.isArray(list)) list = [list]; if (hit) { g.fillStyle = use(hit === 2 ? this.R.foeRim : '#ffffff'); for (const p of list) g.fill(p); return }
    const C = this.shades(role), u = 1 / this.q; for (const c of C) use(c); g.lineJoin = 'round'
    for (const p of list) {
      const z = (p.z || 8) * this.q; if (z > (role.startsWith('foe') ? 5 : 3.2)) { g.strokeStyle = C[0]; g.lineWidth = 2 * u; g.stroke(p) } g.fillStyle = C[2]; g.fill(p); if (z < 3) continue
      g.save(); g.clip(p); const cut = (dx, dy, c) => { const o = new Path2D(); o.rect(-3000, -3000, 6000, 6000); o.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); g.fillStyle = c; g.fill(o, 'evenodd') }, k = clamp(z * .3, 1, 7) * u; const foe = role.startsWith('foe'); if (z > 5 && (!foe || role === 'foeB' || role === 'foeM')) cut(-1.15 * u, 1.15 * u, C[3]); if (!foe || z > 4.5) cut(k, -k * .6, C[1]); g.restore()
    }
  }
  pen(p, w = 1.2, a, b, c) { if (this.emit || w < (this.q > .55 ? 1 : 1.25)) return; this.g.fillStyle = use(c || this.INK); this.g.fill(stroke(p, Math.max(w * 1.1, 1.25 / this.q), .7, .5)) }
  dab(c, l) { if (this.emit) return; this.g.fillStyle = use(c || this.INK); for (const p of l) this.g.fill(p) }
  wash(role, l) { this.g.fillStyle = use(this.shades(role)[1]); for (const p of l) this.g.fill(p) }
  shine(role, l) { this.g.fillStyle = use(this.shades(role)[3]); for (const p of l) this.g.fill(p) }
  glowEyes(list, hot = this.R.eye) { const g = this.g; g.fillStyle = hot; for (const p of list) g.fill(p) }
  blade(p) {
    const g = this.g, s = this.look(p), B = this.fx, w = this.Q.w * (this.size > 1 ? 1.15 : 1), L = s.L, k = this.hero, T = this.tier, [hx, hy] = s.hand, len = Math.hypot(s.d[0], s.d[1]) || 1, ux = s.d[0], uy = s.d[1], nx = -uy / len, ny = ux / len, sq = mix(.55, 1, p.fl), at = (u, v) => [hx + ux * u + nx * v * sq, hy + uy * u + ny * v * sq]; g.lineJoin = 'round'
    ;(this.worn('weapon') || ART.own).draw(this.kit('weapon', { at, L, w }))
  }
  rib(c) { return (a, b, off) => { const l = [], r = []; for (let i = 0; i < c.length; i++) { const q = c[Math.min(i + 1, c.length - 1)], o = c[Math.max(0, i - 1)], t = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2, u = i / (c.length - 1), w = mix(a, b, u), wy = off * u * (9 + Math.sin(this.t * 9 - i) * 2); l.push([c[i].x + Math.cos(t) * w, c[i].y + Math.sin(t) * w + wy]); r.unshift([c[i].x - Math.cos(t) * w, c[i].y - Math.sin(t) * w + wy]) } return soft([...l, ...r]) } }
  cape(p, turn) { const K = this.worn('back'), Z = this.Z, c = this.scarf, g = this.g; if (K) { g.save(); if (K.pack) turn(); K.draw(this.kit('back', { rib: this.rib(c), c, s: p.sh })); g.restore() } if (!this.emit) { begin(20); const t = K ? this.tail.slice(0, 7) : this.tail; for (const [o, w] of [[5, 3.4], [0, 4.6]]) this.part('scarf', ragged(t, 2.6, w, this.t + o, o)); this.pen(t.slice(1, -1).map(a => [a.x, a.y]), 1) } }
  torso(p) { const n = Math.sin(p.lean), q = Math.cos(p.lean), B = (u, v) => [p.hip[0] + n * v + q * u, p.hip[1] - q * v + n * u], it = this.worn('body'), k = this.Z.fit.wide || 1, K = this.Z.rig, g = this.g; g.save(); g.translate(...p.hip); g.rotate(p.lean); g.scale(K.bx, K.by); g.rotate(-p.lean); g.translate(-p.hip[0], -p.hip[1]); if (it) it.draw(this.kit('body', { B: (u, v) => B(u * k, v), f: this })); else if (!this.emit) this.Z.body(this, p, B); g.restore() }
  over(p) { const it = this.worn('body'), s = [p.sh[0] - 6, p.sh[1] + 5], g = this.g; g.save(); g.translate(...s); g.scale(.86, .8); g.translate(-s[0], -s[1]); this.over1(p, it, s); g.restore() }
  over1(p, it, s) { if (it?.over) it.over(this.kit('body', { s, f: this })); else if (!it && !this.emit) this.Z.over(this, s) }
  hat(A) { const it = this.worn('head'); if (!it) return; const [x, y, z, a = 0] = this.Z.fit.hat, c = Math.cos(a) * z, s = Math.sin(a) * z; it.draw(this.kit('head', { H: (u, v) => A(x + u * c - v * s, y + u * s + v * c), r: this.Z.rig.R * z, f: this })) }
  lights(p) { const g = this.g, turn = () => { if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } g.translate(p.x, p.base); g.scale(2 - p.sy, p.sy); g.translate(-p.x, -p.base) }; g.save(); g.globalAlpha *= .6; this.cape(p, turn); turn(); this.torso(p); this.over(p); g.restore() }
  man(p, ghost) {
    const g = this.g, Z = this.Z, K = Z.rig, back = p.dx < -.1; g.save(); this.sway = Math.sin(this.run * TAU * 2 - .7) * .07 * this.pace + Math.sin(this.t * 2.4) * .02; const turn = () => { if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } g.translate(p.x, p.base); g.scale(2 - p.sy, p.sy); g.translate(-p.x, -p.base) }
    if (!ghost) this.cape(p, turn); turn()
    const dirs = (n, a) => { const t = Math.atan2(a[1] - n[1], a[0] - n[0]); return (u, v) => [mix(n[0], a[0], u) - Math.sin(t) * v, mix(n[1], a[1], u) + Math.cos(t) * v] }
    const leg = f => { const a = [f[0] - Math.sin(f[2]) * 4, f[1] - 6], n = bend(p.hip, a, K.leg, 1), z = spin(f[0], f[1], f[2]), S = dirs(n, a), Q = dirs(p.hip, n)
      this.part('boot', form([z(-6, 4), z(-6.500, -2), S(.86, 4.600), S(.5, 6), S(.2, 6.500), S(.2, -6), S(.55, -5.200), S(.88, -4.200), z(5, -6), z(12, -2.500), z(15.500, 1), z(15, 4)])); this.pen([z(-6, 2.200), z(4, 2.600), z(15, 2)], 1.3, .5, .4); this.pen([S(.72, -4.500), S(.76, 0), S(.7, 4.800)], 1); this.part('leather', form([S(.18, -7), S(.36, -6.600), S(.38, 6.800), S(.2, 7.400)]))
      this.part('trouser', form([Q(-.12, -6.500), Q(.2, -7.600), Q(.62, -7.400), Q(.98, -7), S(.12, -7.200), S(.22, -3), S(.24, 4), S(.1, 7.600), Q(.9, 6.400), Q(.5, 6.400), Q(.12, 6.400), Q(-.12, 4.500)])); this.pen([Q(.62, -6), Q(.86, -1), Q(.98, 1)], 1.1); this.pen([Q(.3, 5.500), Q(.52, 1.500)], .9); this.pen([S(.02, -5.500), S(.08, 0)], .9) }
    const it = this.worn('body'), sl = it?.sleeve, arm = (s, h) => { const d = Math.hypot(h[0] - s[0], h[1] - s[1]), e = bend(s, h, Math.max(K.arm, d / 2 + .5), -1), U = dirs(s, e), S = dirs(e, h), q = spin(h[0], h[1], Math.atan2(p.dy, p.dx) + 1.57)
      this.part(sl || 'skin', limb(s, e, 5.6, 4.4, 6.6, 6)); if (!sl) this.pen([U(.35, 3.500), U(.62, 2.500)], .9); this.part(sl || 'cloth', form([U(-.2, -6.500), U(.1, -7.200), U(.4, -6.800), U(.44, -1), U(.4, 6.400), U(.05, 7), U(-.2, 5)])); this.part('skin', limb(e, h, 4.8, 3.4, 5.6, 5)); this.part(it ? 'leather' : 'wrap', form([S(.12, -5.500), S(.5, -5.400), S(.86, -4), S(.88, 4), S(.5, 5), S(.1, 5.500)])); for (const u of [.28, .46, .64, .78]) this.pen([S(u, -4.800), S(u + .08, 4.600)], .85, .3, .3)
      this.part('skin', form([q(-4.500, -3), q(-3, -5.500), q(3, -5.800), q(6.500, -3), q(6.800, 3), q(4, 5.200), q(-3, 4.800)])); for (const v of [-2.600, .2, 2.800]) this.pen([q(6.600, v), q(2.500, v + .3)], .9, .5, .1); this.pen([q(-3.500, -2), q(0, -1), q(1, 2.500)], .9) }
    const loose = this.look(p).loose, h2 = loose ? [p.sh[0] - 18, p.sh[1] + 16] : [p.hand[0] - p.dx * 12, p.hand[1] - p.dy * 12], h1 = loose ? [p.sh[0] + 28, p.sh[1] - 2] : p.hand
    begin(40); this.dim = 1; leg(p.f2); arm([p.sh[0] + 3, p.sh[1] + 4], h2); this.dim = 0; begin(300); if (back && !loose) this.blade(p); begin(400); leg(p.f1); begin(500); this.torso(p); begin(700); this.head(p); begin(1100); if (!back && !loose) this.blade(p); begin(1200); arm([p.sh[0] - 4, p.sh[1] + 5], h1); this.over(p); g.restore()
  }
  head(p) { const a = p.lean * .55 - .1, c = Math.cos(a), s = Math.sin(a), R = this.Z.rig.R, [x, y] = p.hd, A = (u, v) => [x + (u * c - v * s) * R, y + (u * s + v * c) * R]; this.tilt = a; if (this.emit) { this.hat(A) } else this.Z.head(this, p, A) }
  // Draw something small, make it pixels, keep it.
  bake(o, box, fn, line = this.line, ss = 3) {
    const q = this.q, x0 = Math.floor(box[0] * q), y0 = Math.floor(box[1] * q), w = Math.max(1, Math.ceil(box[2] * q)), h = Math.max(1, Math.ceil(box[3] * q)), old = this.g, os = this.ss
    if (!o.c) { o.c = document.createElement('canvas'); o.g = o.c.getContext('2d', { willReadFrequently: true }); o.w = document.createElement('canvas').getContext('2d', { willReadFrequently: true }) } if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h; o.w.canvas.width = w * ss; o.w.canvas.height = h * ss }
    const g = o.w; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w * ss, h * ss); g.setTransform(q * ss, 0, 0, q * ss, -x0 * ss, -y0 * ss); g.imageSmoothingEnabled = false; this.g = g; this.ss = ss; PAL.clear(); fn(); o.pal = [...PAL]; snap(g, ss, o.g, w, h, line); this.g = old; this.ss = os; o.x = x0; o.y = y0; return o
  }
  put(o, dx = 0, dy = 0) { const z = this.ps; this.g.drawImage(o.c, (o.x + Math.round(dx * this.q) + this.jx) * z, (o.y + Math.round(dy * this.q) + this.jy) * z, o.c.width * z, o.c.height * z) }
  shadow(x, r) { const g = this.g, z = this.ps, n = 3; g.fillStyle = 'rgba(8,4,16,.42)'; for (let i = -n; i <= n; i++) { const w = Math.round(r * this.q * Math.sqrt(1 - (i / (n + .6)) ** 2)); g.fillRect((Math.round(x * this.q) - w + this.jx) * z, (Math.round((GY + 3) * this.q) + i + this.jy) * z, w * 2 * z, z) } }
  // Each monster keeps its own drawing and is redrawn about ten times a second, like hand-drawn animation.
  foe(e) {
    if (!this.shot && this.set && e.x - 90 * e.s > this.W && e.x > this.hx + 60) return; const g = this.g, h = e.hit > (e.boss ? .105 : .06) ? (e.boss ? 2 : 1) : 0, near = e.x - this.hx < (e.boss ? 125 : 78), q = e.sq * .13; g.save(); g.translate(e.x, GY - e.z); g.scale(1 + q, 1 - q)
    if (this.emit) { g.scale(e.s, e.s); this.beastie(e, e.at ?? this.t + e.id, 0, near); g.restore(); return } g.restore()
    const o = e.pic ||= {}; if (!o.c || e.ph !== h || this.t - e.pt > .1 + e.id % .03 || e.pq !== this.q + this.line) { e.pt = this.t; e.at = this.t + e.id; e.ph = h; e.pq = this.q + this.line; this.bake(o, [-86 * e.s, -140 * e.s, 164 * e.s, 146 * e.s], () => { this.g.scale(e.s, e.s); this.beastie(e, e.at, h, near) }) }
    if (this.inFx) { for (const c of o.pal) PAL.add(c); PAL.add('#150d1a'); g.drawImage(o.c, e.x + o.x / this.q, GY - e.z + o.y / this.q, o.c.width / this.q, o.c.height / this.q) } else this.put(o, e.x, GY - e.z)
  }
  beastie(e, t, h, near) {
    const g = this.g, B = this.R.blade; g.lineJoin = 'round'
    const P = (r, l) => { if (!this.emit) this.part(r, l, h) }, G = (l, hot) => { if (hot === undefined && !h) { g.strokeStyle = use(this.R.eye); g.lineWidth = 1.7 / this.q / e.s; for (const p of l) if ((p.z || 0) < 9) g.stroke(p) } use(this.R.eye); use(B[1]); use(B[2]); use(this.R.foeRim); use('#ffffff'); g.fillStyle = h ? (h === 2 ? this.R.foeRim : '#fff') : hot ? B[1] : hot === undefined ? this.R.eye : B[2]; for (const p of l) g.fill(p) }
    begin(e.id * 97); HORDE[e.k](P, G, B, { t, near, boss: e.boss, pen: (p, w, a, b) => { if (!h) this.pen(p, w, a, b) }, bite: near ? 1 + Math.sin(t * 6) : .2, lift: e.boss ? Math.max(0, Math.sin(t * 1.7)) * 13 : Math.max(0, Math.sin(t * 2.3)) * 6, crown: (x, y, r) => CROWNS[this.R.id](P, (l, k) => G(l, k ? 1 : 0), x, y, r, t) })
  }
  corpse(o) { const g = this.g, u = o.t / o.life, f = FOE[o.e.k], cy = -f.h * o.e.s, a = o.a, sep = EASE.o(clamp(u * 2.4)) * 13; for (const s of [-1, 1]) { g.save(); g.globalAlpha = clamp((1 - u) * 3.5); g.translate(o.x, GY - o.z + cy); g.translate(-Math.sin(a) * s * sep * .7 + s * 3 * u + 16 * u, Math.cos(a) * s * sep * (s > 0 ? .5 : 1) + (s < 0 ? u * u * 30 : 0)); g.rotate(s * u * .5); const w = new Path2D(); const c = Math.cos(a), n = Math.sin(a), pt = (x, y) => [x * c - y * n, x * n + y * c]; [[-200, 0], [200, 0], [200, s * 200], [-200, s * 200]].forEach((q, i) => i ? w.lineTo(...pt(...q)) : w.moveTo(...pt(...q))); g.clip(w); g.translate(-o.e.x, -(GY - o.e.z) - cy); this.foe(o.e); g.restore() } }
  cutGlow(o) { const u = o.t / o.life, g = this.g, r = FOE[o.e.k].h * o.e.s * 1.35; if (u > .4) return; g.save(); g.translate(o.x + 8 * u, GY - o.z - FOE[o.e.k].h * o.e.s); g.rotate(o.a); const w = 3.4 * (1 - u / .4); g.fillStyle = this.R.blade[0]; g.fill(poly([[-r, 0], [0, -w], [r, 0], [0, w]])); g.restore() }
  above() { const g = this.g, q = new Path2D(); q.rect(-60, -200, this.W + 120, GY + 203); g.clip(q) }
  ribbon() {
    const g = this.g, T = this.trail, B = this.fx; if (T.length < 8 || this.arcs.some(a => !a.fly && a.t < .2)) return; g.save(); this.above(); begin(77); if (this.emit) g.globalAlpha = .5
    for (const c of B) use(c); const lay = (from, col, cutA) => { const c0 = Math.floor(T.length * cutA); if (T.length - c0 < 4) return; const o = [], i = []; for (let n = c0; n < T.length; n++) { const p = T[n], u = (n - c0) / (T.length - c0 - 1), w = mix(1, from, u); o.push([p.x, p.y]); i.unshift([mix(p.bx, p.x, w), mix(p.by, p.y, w)]) } g.fillStyle = col; g.fill(band(o, i)) }; const a = T[0], b = T[T.length - 1]; if (Math.hypot(a.x - b.x, a.y - b.y) > 26) { lay(.15, B[3], 0); lay(.42, B[2], .1); lay(.72, B[1], .3); lay(.88, B[0], .45) } g.restore()
  }
  arc(a) {
    const g = this.g, B = this.fx, u = a.t / a.life, grow = a.fly ? 1 : EASE.s(clamp(u * 2.4)), fade = 1 - clamp((u - .4) / .6), tail = a.fly ? 0 : clamp((u - .2) / .8) * .9, N = 34; g.save(); this.above(); g.translate(a.x, a.y); g.globalCompositeOperation = 'lighter'
    g.globalCompositeOperation = 'source-over'; for (const c of B) use(c); const C = (th, tl, r = 1) => { const h = mix(a.a0, a.a1, grow), s = mix(a.a0, h, tl), o = [], i = []; for (let n = 0; n <= N; n++) { const v = n / N, t = mix(s, h, v), w = (a.fly ? Math.sin(Math.PI * v) ** .8 : Math.sin(Math.PI * Math.min(1, v * .94 + .02)) ** .8 * (.2 + .8 * v)) * th * fade; o.push([Math.cos(t) * a.r * r, Math.sin(t) * a.r * r * a.f]); i.unshift([Math.cos(t) * a.r * r * (1 - w), Math.sin(t) * a.r * r * a.f * (1 - w)]) } return band(o, i) }
    if (this.emit) g.globalAlpha = .7; for (const [th, c, t] of [[.5, B[3], 0], [.4, B[2], .06], [.24, B[1], .16], [.12, B[0], .28]]) { g.fillStyle = c; g.fill(C(th, a.fly ? 0 : clamp(tail + t, 0, .96))) }
    g.fillStyle = B[1]; if (!a.fly && fade > .4) for (let s = 0; s < 3; s++) { const h = mix(a.a0, a.a1, grow), r = a.r * (.52 - s * .1), e = mix(a.a0, h, .9 - s * .1), b = mix(a.a0, h, Math.max(tail, .5 + s * .1)); if ((e - b) * (a.a1 - a.a0) <= .1) continue; g.fill(stroke(Array.from({ length: 6 }, (_, n) => { const t = mix(b, e, n / 5); return [Math.cos(t) * r, Math.sin(t) * r * a.f] }), 1.6 / this.q, .5, .8)) } g.restore()
  }
  bit(p) {
    if (p.wait > 0) return; const g = this.g, R = this.R, B = p.k === 'amb' ? R.blade : this.fx, u = p.t / p.life, f = 1 - u, E = this.emit; if (E && ['ash', 'dust'].includes(p.k)) return; g.save(); g.translate(p.x, p.y); begin(p.seed ||= 1 + (Math.random() * 3000 | 0)); for (const c of B) use(c); const PX = 1 / this.q, sq = (s, c) => { g.fillStyle = use(c); const n = Math.max(1, Math.round(s * this.q)) * PX; g.fillRect(-n / 2, -n / 2, n, n) }
    const cut = (l, w) => { for (const [m, c] of [[2, B[3]], [1.1, B[2]], [.45, B[0]]]) { g.fillStyle = c; g.fill(poly([[-l / 2, 0], [0, -w * m], [l / 2, 0], [0, w * m]])) } }
    switch (p.k) {
      case 'dot': g.fillStyle = use(B[2]); { const n = (u < .6 ? 2 : 1) * PX; g.fillRect(0, 0, n, n) } break
      case 'rain': g.globalAlpha *= .8; g.strokeStyle = p.c; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, p.s); g.stroke(); break
      case 'flare': { const s = p.s * (.95 - u * .4) * (E ? .6 : 1); g.rotate(p.rot); const star = (r, q, n) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, d = i % 2 ? r * q : r * (.75 + Math.abs(nz(p.seed + i)) * .6); return [Math.cos(a) * d, Math.sin(a) * d] })); g.fillStyle = B[2]; g.fill(star(s * 1.25, .34, 6)); g.fillStyle = B[0]; g.fill(star(s, .4, 6)); break }
      case 'spark': { const v = Math.hypot(p.vx, p.vy) || 1, l = (6 + v * .05) * f, n = Math.max(1, Math.round(l * this.q / 2)); g.fillStyle = u < .45 ? B[0] : B[2]; for (let i = 0; i < n; i++) g.fillRect(-p.vx / v * i * 2 * PX, -p.vy / v * i * 2 * PX, 2 * PX, 2 * PX); break }
      case 'mote': sq(p.s * 2.4 * (1 - u * .6), u < .45 ? B[0] : B[2]); break
      case 'orb': g.fillStyle = B[2]; g.rotate(this.t * 4); g.fill(poly([[0, -p.s * 1.7], [p.s, 0], [0, p.s * 1.7], [-p.s, 0]])); g.fillStyle = B[0]; g.fill(poly([[0, -p.s * .9], [p.s * .5, 0], [0, p.s * .9], [-p.s * .5, 0]])); break
      case 'ash': sq(p.s * 1.7 * (1 - u * .5), u < .3 ? B[2] : BEAST[R.id][0]); break
      case 'dust': { const s = p.s * (1.2 - u * .3), c = blend(R.turf, '#fff3d6', .4); g.fillStyle = use(c); g.fill(ball(0, -s * .6, s, s * .8)); g.fillStyle = use(blend(c, R.body, .35)); g.fill(ball(-s * .3, -s * .2, s * .7, s * .4)); break }
      case 'ring': { const r = p.s + EASE.o(u) * 56, w = Math.max(1, Math.round(4 * f)) * PX; g.strokeStyle = u < .4 ? B[1] : B[2]; g.lineWidth = w; const q = new Path2D(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU; i ? q.lineTo(Math.cos(a) * r, Math.sin(a) * r) : q.moveTo(r, 0) } g.stroke(q); break }
      case 'shock': { const r = p.s + EASE.o(u) * 160; g.strokeStyle = B[1]; g.lineWidth = Math.max(1, Math.round(5 * f)) * PX; const q = new Path2D(); q.ellipse(0, 0, r, r * .17, 0, 0, TAU); g.stroke(q); break }
      case 'spike': { const h = p.s * EASE.s(clamp(u * 4)) * (1 - clamp((u - .55) / .45)); g.rotate(p.rot); g.fillStyle = B[3]; g.fill(poly([[-10, 2], [-5, -h * .55], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[2]; g.fill(poly([[-1, 2], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[0]; g.fill(poly([[2, 2], [1.4, -h * .9], [4, -h * .42], [6, 2]])); break }
      case 'cut': g.rotate(p.rot); { const l = p.s * EASE.s(clamp(u * 3)), k = (w, c) => { g.fillStyle = c; g.fill(poly([[-l / 2, 0], [0, -w], [l / 2, 0], [0, w]])) }; k(6 * f + 1, B[2]); k(3 * f + 1, B[0]) } break
      case 'lance': { const l = p.s * EASE.s(clamp(u * 3)); for (const [y, k] of [[0, 1], [-9, .4], [10, .34]]) { const d = (w, c) => { g.fillStyle = c; g.fill(poly([[l * (1 - k) * .4, y], [l * .5, y - w], [l * mix(.75, 1, k), y * .4], [l * .5, y + w]])) }; d(11 * f * k + 1, B[2]); d(5.500 * f * k + .6, B[0]) } break }
      case 'amb': { const a = Math.sin(Math.PI * clamp(u * 1.02)); g.globalAlpha = a; g.fillStyle = { leaf: '#e9f79a', drop: '#c8fbff', sand: '#ffe2b0', spore: '#ffb4f6', snow: '#ffffff', ember: B[2], star: '#fff3c8' }[p.a]; if (p.a === 'leaf') { g.rotate(p.rot); g.fill(ball(0, 0, p.s * 1.5, p.s * .6)) } else if (p.a === 'sand') { g.globalAlpha = a * .45; g.fillRect(0, 0, p.s, 1) } else if (p.a === 'star') g.fill(poly([[0, -p.s * 2], [p.s * .4, 0], [0, p.s * 2], [-p.s * .4, 0]])); else if (p.a === 'drop') { g.globalAlpha = a * .7; g.strokeStyle = g.fillStyle; g.lineWidth = .8; g.stroke(ball(0, 0, p.s)) } else g.fill(ball(0, 0, p.s)); break }
    } g.restore()
  }
  each(par, gap, seed, fn) { const o = this.cam * par, a = Math.floor(o / gap) - 2; for (let i = a; i * gap - o < this.W + gap; i++) fn(i * gap - o + hash(i + seed) * gap * .45, hash(i * 3.1 + seed), i) }
  tile(c, par) { const m = this.g, z = this.ps, w = c.width, o = ((Math.round(this.cam * par * this.q) % w) + w) % w; for (let x = -o; x * z < this.cv.width; x += w) m.drawImage(c, (x + this.jx) * z, this.jy * z, w * z, c.height * z); if (this.jx > 0) m.drawImage(c, (-o - w + this.jx) * z, this.jy * z, w * z, c.height * z) }
  back() {
    const S = this.set = paintScene(this.R, this.q), m = this.g, z = this.ps, W = this.cv.width, Hh = this.cv.height; for (let x = 0; x < W; x += S.sky.width * z) m.drawImage(S.sky, x, 0, S.sky.width * z, S.sky.height * z)
    if (this.R.sun) { const [sx, sy, r, , gl] = this.R.sun, x = W * sx, y = sy * this.k, q = m.createRadialGradient(x, y, r * this.k * .6, x, y, r * this.k * 5); q.addColorStop(0, `rgba(${gl},.75)`); q.addColorStop(.3, `rgba(${gl},.26)`); q.addColorStop(1, `rgba(${gl},0)`); m.fillStyle = q; m.fillRect(0, 0, W, Hh); const c = S.sun; m.drawImage(c, Math.round(x / z - c.width / 2) * z, Math.round(y / z - c.height / 2) * z, c.width * z, c.height * z) }
    S.layers.forEach((c, i) => { this.tile(c, [.05, .13, .27, .5][i]); if (i < 3) { const y0 = 120 * this.k, y1 = GY * this.k, q = m.createLinearGradient(0, y0, 0, y1), k = this.R.sky[2]; q.addColorStop(0, k + '00'); q.addColorStop(1, k + ['8c', '5a', '2a'][i]); m.fillStyle = q; m.fillRect(0, y0, W, y1 - y0) } })
  }
  floor(front) {
    const g = this.g, R = this.R, W = this.W, id = R.id, F = (c, ...p) => { g.fillStyle = c; for (const q of p) g.fill(q) }
    if (front) { this.each(1.5, 420, 3, (x, h) => { const c = R.id === 'frost' ? '#0f2450' : R.body, y = H + 8; if (id === 'wood' || id === 'tide') for (let i = 0; i < 8; i++) F(c, soft([[x + i * 8 - 4, y], [x + i * 8 - 8 + Math.sin(this.t * 1.5 + i) * 3, y - 24 - hash(i + h) * 26], [x + i * 8 + (i - 4) * 5, y - 40 - hash(i + h) * 30], [x + i * 8 + 5, y]])); else if (id === 'gloam') for (const [d, s] of [[0, 1], [30, .7]]) F(c, soft([[x + d - 5 * s, y], [x + d - 4 * s, y - 32 * s], [x + d + 4 * s, y - 32 * s], [x + d + 5 * s, y]]), soft([[x + d - 24 * s, y - 28 * s], [x + d - 16 * s, y - 46 * s], [x + d, y - 54 * s], [x + d + 16 * s, y - 46 * s], [x + d + 24 * s, y - 28 * s]])); else F(c, poly([[x - 40, y], [x - 26, y - 22 - h * 10], [x - 8, y - 18], [x + 6, y - 42 - h * 14], [x + 20, y - 20], [x + 48, y]])) }); return }
    this.tile(this.set.ground, 1)
  }
  // The hero redraws about 18 times a second: clear key poses, with the effects carrying the speed in between.
  heroSprite() { const o = this.me ||= {}, key = [this.q, this.line, this.realm, this.tier, JSON.stringify(this.gear), JSON.stringify(this.style)].join(); if (!o.c || o.key !== key || this.t - o.t > 1 / 18 || this.t < o.t) { o.t = this.t; o.key = key; this.bake(o, [this.hx - 200, GY - 250, 420, 262], () => { this.g.save(); this.above(); this.man(this.pose()); this.g.restore() }) } return o }
  scene(emit) {
    const g = this.g; this.emit = emit; const p = this.pose()
    if (!emit) {
      this.back(); this.tile(this.set.ground, 1); if (this.slow > 0 || this.ult) { g.fillStyle = 'rgba(5,3,10,.45)'; g.fillRect(0, 0, this.cv.width, this.cv.height) }
      this.shadow(this.hx + this.c.ox, 27 * (1 + this.c.jy / 170)); for (const e of this.E) this.shadow(e.x, FOE[e.k].r * 1.3 * e.s * (1 - e.z / 200)); this.motes()
      for (const e of [...this.E].sort((a, b) => FOE[b.k].r * b.s - FOE[a.k].r * a.s)) this.foe(e)
      for (const o of this.ghosts) if (o.c) { g.globalAlpha = .5 * (1 - o.t / .2); this.put(o, o.x - o.x0) ; g.globalAlpha = 1 }
      const f = this.fxl ||= {}; for (const back of [1, 0]) { if (back && !this.arcs.some(a => a.f < 1)) continue; if (!back) { this.put(this.heroSprite()); if (!this.dead.length && !this.arcs.length && this.trail.length < 8 && !this.look(p).loose && !this.P.some(q => q.k !== 'amb')) continue } this.inFx = 1; this.bake(f, [0, 0, this.W + 2, H], () => { if (back) { for (const a of this.arcs) if (a.f < 1) this.arc(a); return } for (const o of this.dead) this.corpse(o); this.ribbon(); if (this.look(p).loose) this.blade(p); for (const a of this.arcs) if (a.f === 1) this.arc(a); for (const o of this.dead) this.cutGlow(o); for (const q of this.P) if (q.k !== 'amb') this.bit(q) }, 0, 2); this.inFx = 0; this.put(f) }
    } else {
      for (const e of this.E) this.foe(e); for (const o of this.dead) this.cutGlow(o); for (const a of this.arcs) this.arc(a); this.ribbon(); if (this.look(p).loose) this.blade(p)
      g.save(); this.above(); this.lights(p); if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } if (!this.look(p).loose) this.blade(p); this.hide(p); this.head(p); g.restore(); for (const q of this.P) if (q.k !== 'amb') this.bit(q)
    } this.emit = 0
  }
  hide(p) { if (p.dx > .2) return; const g = this.g, R = this.Z.rig.R; g.fillStyle = '#000'; g.fill(ball(p.hd[0] - 3, p.hd[1] - 4, R * 1.2, R * 1.15)); g.fill(ball(p.sh[0], p.sh[1] + 12, 15, 15)) }
  sheet(cv, move) {
    const m = cv.getContext('2d'), n = move ? 6 : 8, N = n / 2, D = DETAIL[this.detail], cw = move ? 256 : 176, ch = move ? 226 : 150, ps = Math.max(1, Math.floor(cv.width / N / (cw * D))), K = { c: this.c, run: this.run, pace: this.pace, low: this.low, q: this.q, atk: this.atk }; cv.height = Math.ceil(ch * D) * 2 * ps; m.imageSmoothingEnabled = false; m.clearRect(0, 0, cv.width, cv.height); this.q = D
    const col = Math.floor(cv.width / N / ps); for (let i = 0; i < n; i++) { this.t += .06; if (move) { const M = MOVES[move], u = [.1, .28, .36, .42, .55, .85][i]; this.atk = { n: move, m: M, t: u, from: { ...REST }, ei: new Set() }; this.c = this.keys(this.atk, u); this.low = 0; this.pace = 0 } else { this.atk = null; this.c = { ...REST, sw: 2.74, re: 13, lean: .2 }; this.run = i / n; this.pace = 1; this.low = 1 } for (let k = 0; k < 6; k++) this.cloth(1 / 60, move ? 40 : 200); const x = i % N, y = Math.floor(i / N), o = this.bake({}, [move ? this.hx - 114 : this.hx - 122, GY - ch + 14, cw, ch], () => { this.g.save(); this.above(); this.man(this.pose()); this.g.restore() }); m.drawImage(o.c, (x * col + Math.max(0, (col - o.c.width) >> 1)) * ps, y * Math.ceil(ch * D) * ps, o.c.width * ps, o.c.height * ps) } Object.assign(this, K)
  }
  motes() { const g = this.g, z = this.ps, q = this.q, B = this.R.blade; for (const p of this.P) if (p.k === 'amb') { const u = p.t / p.life; if (u < .06 || u > .94) continue; g.fillStyle = { leaf: '#e4f08a', drop: '#c8fbff', sand: '#ffdca0', spore: '#ff9cf0', snow: '#ffffff', ember: B[2], star: '#fff3c8' }[p.a]; const n = p.s > 1.7 ? 2 : 1, x = Math.round(p.x * q) + this.jx, y = Math.round(p.y * q) + this.jy; if (p.a === 'sand') g.fillRect(x * z, y * z, Math.round(p.s * q * .6) * z, z); else { g.fillRect(x * z, y * z, n * z, (p.a === 'leaf' ? 1 : n) * z); if (p.a === 'leaf') g.fillRect((x + 1) * z, (y + 1) * z, z, z) } } }
  // One item on its own, for bags and rewards.
  icon(cv, id, room = .9, fine = .48) {
    const it = ART[id] || ICONS[id]; if (!it) return; const k = it.slot, oq = this.q, old = this.gear, o = {}; this.q = fine; this.gear = { [k]: id }
    this.bake(o, [-60, -60, 220, 220], () => { const g = this.g; this.emit = 0
      if (!k) it.draw(this.kit('icon', { X: GLOW[it.x] || this.R.blade }))
      else if (k === 'weapon') { const a = -.785, c = Math.cos(a), s = Math.sin(a); it.draw(this.kit(k, { at: (u, v) => [23 + c * u - s * v, 73 + s * u + c * v], L: 66, w: 8 })) }
      else if (k === 'head') it.draw(this.kit(k, { H: (u, v) => [48 + u * 23, 68 + v * 23], r: 23, f: this }))
      else if (k === 'body') { this.sway = 0; const pc = this.pace; this.pace = 0; g.translate(50, 66); g.scale(1.2, 1.2); it.draw(this.kit(k, { B: (u, v) => [u, -v], f: this })); it.over?.(this.kit(k, { s: [-9, -26], f: this })); this.pace = pc }
      else { const c = Array.from({ length: 10 }, (_, n) => ({ x: 62 - n * 1.9 - n * n * .12, y: 14 + n * 6.4 })); it.draw(this.kit(k, { c, s: [74, 56] })) }
    }); this.gear = old; this.q = oq
    // centre it by its own outline, at the largest whole-pixel size that fits
    const W = o.c.width, H = o.c.height, d = o.g.getImageData(0, 0, W, H).data; let a = W, b = H, c = 0, e = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); e = Math.max(e, y + 1) }
    const w = c - a, h = e - b, want = Math.max(1, Math.round(cv.width / (cv.width > 200 ? 46 : 62))), fit = Math.min(cv.width / w, cv.height / h) * room + .1
    // Too big at the shared pixel size: draw it smaller rather than with smaller pixels, so a bag of items matches.
    if (fit < want && fine === .48) return this.icon(cv, id, room, .48 * (fit - .1) / want)
    const z = Math.max(1, Math.min(want, Math.floor(fit + .06))), m = cv.getContext('2d'); m.imageSmoothingEnabled = false; m.clearRect(0, 0, cv.width, cv.height); m.drawImage(o.c, a, b, w, h, Math.round((cv.width - w * z) / 2), Math.round((cv.height - h * z) / 2), w * z, h * z)
  }
  // one creature on a plain backdrop
  beast(cv, k, boss, z) { const m = cv.getContext('2d'), D = DETAIL[this.detail], e = { k, boss, s: z, x: 0, z: 0, id: 1, hit: 0, sq: 0 }, span = 235, ps = Math.max(1, Math.round(cv.height / span / D)), oq = this.q; this.q = cv.height / span / ps; const o = this.bake({}, [-86 * z, -140 * z, 164 * z, 146 * z], () => { this.emit = 0; this.g.scale(z, z); this.beastie(e, 1.9, 0, 0) }); this.q = oq; m.imageSmoothingEnabled = false; m.clearRect(0, 0, cv.width, cv.height); const cx = Math.round(cv.width / 2 / ps + 6 * z * .4), y = Math.round(cv.height / ps) - 10 - (k === 'bat' ? 26 : 0); m.fillStyle = 'rgba(0,0,0,.35)'; for (let i = -2; i <= 2; i++) { const w = Math.round(FOE[k].r * z * 1.3 * D * Math.sqrt(1 - (i / 2.6) ** 2)); m.fillRect((cx - w) * ps, (Math.round(cv.height / ps) - 9 + i) * ps, w * 2 * ps, ps) } m.drawImage(o.c, (cx + o.x) * ps, (y + o.y) * ps, o.c.width * ps, o.c.height * ps) }
  idle(dt) { this.t += dt; this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4); this.cloth(dt, 34 + Math.sin(this.t * .9) * 16); for (const p of this.P) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt } this.P = this.P.filter(p => p.t < p.life) }
  draw() {
    const m = this.cv.getContext('2d'), k = this.k; ST.boil = 0; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.imageSmoothingEnabled = false; this.g = m; this.jx = this.jy = 0
    const bloom = (view, amt, s) => { const a = this.em, g = a.getContext('2d'); a.width = Math.ceil(this.cv.width * s); a.height = Math.ceil(this.cv.height * s); this.g = g; view(g, s); const b = this.em2, q = b.getContext('2d'); b.width = a.width >> 1; b.height = a.height >> 1; q.globalAlpha = .17; q.globalCompositeOperation = 'lighter'; for (const [x, y] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [-3, -3], [3, 3], [3, -3], [-3, 3], [0, 5], [0, -5]]) q.drawImage(a, x, y, b.width, b.height); this.g = m; m.globalCompositeOperation = 'lighter'; m.imageSmoothingEnabled = true; m.imageSmoothingQuality = 'high'; m.globalAlpha = amt; m.drawImage(b, 0, 0, this.cv.width, this.cv.height); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.imageSmoothingEnabled = false }
    if (this.shot) {
      const [z, cx, cy] = this.shot, D = DETAIL[this.detail], ps = Math.max(1, Math.round(this.cv.height * z / H / D)), oq = this.q, op = this.ps; this.ps = ps; this.q = this.cv.height * z / H / ps; m.clearRect(0, 0, this.cv.width, this.cv.height); const q = this.q, X = Math.round(this.cv.width / 2 / ps - (this.hx + cx) * q), Y = Math.round(this.cv.height / 2 / ps - (GY + cy) * q); this.jx = X; this.jy = Y; this.shadow(this.hx, 30); this.put(this.heroSprite()); const s = .25; bloom((g, s) => { g.setTransform(q * ps * s, 0, 0, q * ps * s, X * ps * s, Y * ps * s); this.emit = 1; const p = this.pose(); this.lights(p); this.blade(p); this.hide(p); this.head(p); this.emit = 0 }, .4, s); this.q = oq; this.ps = op; this.jx = this.jy = 0; return
    }
    this.jx = Math.round(Math.sin(this.t * 91) * this.shake * this.q); this.jy = Math.round(Math.cos(this.t * 77) * this.shake * .7 * this.q); this.scene(0)
    if (!this.lite) bloom((g, s) => { g.setTransform(k * s, 0, 0, k * s, this.jx * this.ps * s, this.jy * this.ps * s); this.scene(1) }, R_GLOW[this.tier], .25)
    { const q = m.createLinearGradient(0, GY * k, 0, this.cv.height); q.addColorStop(0, 'rgba(6,3,12,0)'); q.addColorStop(1, 'rgba(6,3,12,.62)'); m.fillStyle = q; m.fillRect(0, GY * k, this.cv.width, this.cv.height); const v = m.createLinearGradient(0, 0, 0, 90 * k); v.addColorStop(0, 'rgba(6,3,12,.34)'); v.addColorStop(1, 'rgba(6,3,12,0)'); m.fillStyle = v; m.fillRect(0, 0, this.cv.width, 90 * k) }
    m.setTransform(k, 0, 0, k, 0, 0); this.hud(m); m.setTransform(1, 0, 0, 1, 0, 0)
  }
  hud(g) {
    const R = this.R, W = this.W, B = R.blade, T = (s, x, y, z, c, al = 'center') => { g.font = `400 ${z * 1.28}px "Jersey 15",Figtree,sans-serif`; g.textAlign = al; g.lineJoin = 'miter'; g.miterLimit = 2; g.strokeStyle = '#150d1a'; g.lineWidth = z * .26; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y) }
    if (this.flash > .02) { g.globalAlpha = this.flash; g.fillStyle = B[1]; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } for (const o of this.F) { const u = o.t / .75, s = (o.crit ? 21 : 15) * (1 + (1 - clamp(u * 7)) * .7); g.globalAlpha = clamp((1 - u) * 3); T(o.n, o.x, o.y, s, o.crit ? B[1] : '#fff') } g.globalAlpha = 1
    const b = !this.stage && this.E.find(e => e.boss); if (b) { const w = Math.min(230, W - 60), x = (W - w) / 2; this.bh = damp(this.bh ?? 1, b.hp / b.max, 8, 1 / 60); T(R.boss, W / 2, 30, 16, '#fff'); g.fillStyle = R.body; g.fill(poly([[x - 4, 36], [x + w + 4, 36], [x + w, 48], [x, 48]])); g.fillStyle = B[1]; g.fill(poly([[x, 38], [x + w * this.bh, 38], [x + w * this.bh - 2, 46], [x + 1, 46]])); g.fillStyle = B[2]; const v = clamp(b.hp / b.max); g.fill(poly([[x, 38], [x + w * v, 38], [x + w * v - 2, 46], [x + 1, 46]])) } else this.bh = 1
    if (this.hits > 2 && !this.card && !this.app) { const s = 1 + clamp(this.hitT - 1.45, 0, .15) * 2; T(this.hits + ' hits', 14, 34, 21 * s, '#fff', 'left'); if (this.comboName) T(this.comboName, 14, 51, 13, B[1], 'left') }
    if (this.say) { const u = this.say.t / 1.3; g.globalAlpha = clamp((1 - u) * 3); T(this.say.s, W / 2, (this.app ? 104 : 86) - u * 6, Math.min(34, W * 1.75 / this.say.s.length) * (1 + (1 - clamp(u * 8)) * .6), B[1]); g.globalAlpha = 1 } if (this.card > 0) { const u = 2.6 - this.card, al = clamp(u * 3) * clamp(this.card * 2); g.globalAlpha = al; T(R.name, W / 2, 104, Math.min(44, W * .13), '#fff'); g.fillStyle = B[2]; const w = 62 * EASE.s(clamp(u)); g.fill(poly([[W / 2 - w, 119], [W / 2, 116.500], [W / 2 + w, 119], [W / 2, 121.500]])); g.globalAlpha = 1 }
    if (this.word && this.word.t > 0 && !(this.card > 1)) { const w = this.word, z = 1 / this.q, sn = v => Math.round(v / z) * z, L = []; g.font = '400 17px "Jersey 15",Figtree,sans-serif'; g.textAlign = 'left'; const mw = Math.min(150, W * .56); for (const q of w.s.split(' ')) { const l = L[L.length - 1]; if (l !== undefined && g.measureText(l + ' ' + q).width < mw) L[L.length - 1] = l + ' ' + q; else L.push(q) } const bw = sn(Math.max(...L.map(l => g.measureText(l).width)) + 20), bh = sn(L.length * 15 + 12), ty = this.py = damp(this.py ?? 150, Math.min(GY - 132, this.pose().hd[1] - 36), 14, 1 / 60), bx = sn(clamp(this.hx - 26, 8, W - bw - 8)), by = sn(Math.max(4, ty - bh) + (w.t < .08 ? 6 : 0)), tx = sn(this.hx), box = (k, c) => { g.fillStyle = c; g.fillRect(bx + k + z, by + k, bw - 2 * k - 2 * z, bh - 2 * k); g.fillRect(bx + k, by + k + z, bw - 2 * k, bh - 2 * k - 2 * z) }; if (w.t < 2.9) { box(-z, this.INK); box(0, this.fx[2]); box(z, blend(R.body, '#000000', .2)); g.fillStyle = this.fx[2]; for (let i = 0; i < 3; i++) g.fillRect(tx - (2 - i) * z, by + bh + i * z, (5 - 2 * i) * z, z); g.fillStyle = '#fff'; L.forEach((l, i) => g.fillText(l, bx + 10, by + 17 + i * 15)) } }
    if (this.wipe) { const u = this.wipe.t, S = H * .5, L = W + S * 2, a = u < .5 ? -S : -S + L * EASE.w((u - .5) * 2), z = u < .5 ? -S + L * EASE.w(u * 2) : W + S; g.fillStyle = R.body; g.fill(poly([[a + S, -2], [z + S, -2], [z - S * 0, H + 2], [a, H + 2]])); g.fillStyle = B[1]; const e = u < .5 ? z : a; g.fill(poly([[e + S - 3, -2], [e + S + 5, -2], [e + 5, H + 2], [e - 3, H + 2]])) }
  }
}
const R_GLOW = [.4, .46, .54, .62]
export { TIERS, FOE, WAVES, REST, RUN, STANCE, Fight, R_GLOW }
