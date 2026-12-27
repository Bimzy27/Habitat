import { TAU, H, GY, $r, mix, clamp, damp, hash, EASE, near, band, bend, blend, TONE, BEAST } from './util.js'
import { form, limb, oval, poly, soft, spin, stroke } from './brush.js'
import { REALMS } from './realms.js'
import { paintScene, TW } from './scenes.js'
import { MOVES, COMBOS, INSTEAD, WAYS } from './moves.js'
import { FIGURE, HEROES } from './heroes.js'
import { belt, cuff, flare, greave, HELD, shoe, shoulder } from './armour.js'
import { Fx } from './fx.js'
import { ART, GLOW, ragged } from './gear.js'
import { ICONS } from './icons.js'
import { HORDE, CROWNS } from './foes.js'
const TIERS = [{ n: 'Day 1', L: 104, w: 10, arc: .96 }, { n: 'Day 7', L: 118, w: 11.5, arc: 1.0 }, { n: 'Day 30', L: 132, w: 13.5, arc: 1.08, waves: 1 }, { n: 'Day 100', L: 148, w: 15.5, arc: 1.16, waves: 1, aura: 1 }]
// r half as wide as it is, h where a hit lands, v walking speed, box: how much room its picture needs [left, up, width, height].
const FOE = {
  wolf: { r: 27, h: 22, hp: 2.4, v: 74 }, spider: { r: 27, h: 20, hp: 2.4, v: 52, box: [-66, -74, 128, 84] }, skeleton: { r: 22, h: 40, hp: 3, v: 34, box: [-78, -104, 130, 114] }, elemental: { r: 28, h: 44, hp: 5, v: 24, box: [-70, -118, 134, 126] },
  bat: { r: 15, h: 16, hp: 2, v: 56, fly: 88 }, ghost: { r: 24, h: 46, hp: 3.4, v: 34, fly: 8 }, golem: { r: 32, h: 60, hp: 6, v: 22, box: [-72, -152, 128, 159], big: [-130, -165, 200, 178] },
  treant: { r: 40, h: 66, hp: 8, v: 18, box: [-104, -190, 200, 200] }, demon: { r: 38, h: 66, hp: 8, v: 20, box: [-132, -170, 236, 180] }, dragon: { r: 46, h: 54, hp: 9, v: 18, box: [-130, -178, 262, 188] },
  scout: { r: 20, h: 30, hp: 2.4, v: 46, box: [-88, -165, 200, 175] }, warrior: { r: 25, h: 40, hp: 4, v: 32, box: [-100, -205, 250, 215] }, caster: { r: 20, h: 38, hp: 2.6, v: 30, box: [-100, -175, 200, 185] }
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
  dawn: { scout: ['goblin', 'cleaver'], warrior: ['orc', 'ax-doom'], caster: ['goblin', 'st-ember'], boss: 'golem' }, maw: { scout: ['dwarf', 'breaker'], warrior: ['guard', 'knight'], caster: ['elf', 'bo-long'], boss: 'elemental' }
}
const REST = { sw: -2.5, fl: 1, re: 15, lean: 0, ox: 0, jy: 0, cr: 0, rot: 0, sy: 1, pl: 0 }, RUN = 13, STANCE = .34


class Fight extends Fx {
  constructor(cv, o = {}) {
    super(); if (o.race) o.hero = FIGURE[o.race] || 'wanderer'; Object.assign(this, { cv, realm: 0, hero: 'wanderer', gear: {}, tier: 1, journey: true, app: false, might: 100, moves: null, next: null }, o); this.g = cv.getContext('2d'); this.t = this.cam = this.stop = this.shake = this.flash = this.slow = this.run = this.pace = this.zoom = this.hits = this.hitT = 0; this.wave = -1
    this.E = []; this.P = []; this.F = []; this.spare = []; this.echoes = []; this.trail = []; this.arcs = []; this.shots = []; this.ghosts = []; this.dead = []; this.c = { ...REST }; this.atk = null; this.queue = []; this.past = []; this.buff = { swift: 0, fuel: 0 }; this.card = 0; this.blink = 2; this.carry = 0; this.low = 1
    this.tail = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })); this.scarf = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })); this.em = document.createElement('canvas'); this.em2 = document.createElement('canvas'); this.resize(); this.spawn(this.hx + 150)
  }
  // Setting a size wipes the canvas, so it only happens when the size really changed. Says whether it did.
  resize() { const c = this.cv, was = [c.width, c.height].join(), d = Math.min(this.maxDpr || 2, window.devicePixelRatio || 1); if (c.clientWidth && !this.fixed) { const w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } } this.k = Math.max(1, c.height) / H; this.sharp = this.k > 1.3 ? 1.6 : 1; this.W = c.width / this.k; this.hx = clamp(this.W * .27, 74, 200); return was !== [c.width, c.height].join() }
  get Z() { return HEROES[this.hero] }
  /** Which side he fights against. */
  get side() { return ['orc', 'goblin', 'ogre'].includes(this.hero) ? 'maw' : 'dawn' }
  get lair() { return LAIR[this.realm] } get bossKind() { const b = this.lair.boss; return b === 'golem' ? RIVALS[this.side].boss : b }
  get angry() { return !!(this.atk && this.atk.t < .7) || this.fierce } get shut() { return this.blink < 0 && !this.angry }
  /** How he fights, read from what he holds. */
  get way() { return ART[this.gear.weapon]?.way || (ART[this.gear.off]?.c?.held === 'shield' ? 'shield' : 'blade') }
  get far() { const w = this.way; return w === 'bow' || w === 'staff' }
  tone(k) { const id = 't' + this.realm + (k[0] === '#' ? '' : this.hero) + k; return TONE[id] ||= blend(k[0] === '#' ? (k.length < 7 ? '#ffffff' : k) : this.Z.col[k] || '#ff00ff', this.R.body, .02) }
  get INK() { return TONE['i' + this.realm] ||= blend(this.R.body, '#1c1030', .6) }
  shades(k) {
    const R = this.R, id = 's' + this.realm + (this.dim ? 1 : 0) + (k[0] === '#' || k.startsWith('foe') ? '' : this.hero) + k; if (TONE[id]) return TONE[id]; let m
    if (k.startsWith('foe')) m = { '': BEAST[R.id][0], 2: BEAST[R.id][1], D: blend(BEAST[R.id][0], '#150d1a', .45), C: BEAST[R.id][2], B: '#efe2c0', M: blend(BEAST[R.id][3], '#2a2440', .12), V: '#0b0712', I: R.blade[2] }[k.slice(3)]; else m = this.tone(k)
    if (this.dim) m = blend(m, blend(R.body2, '#241a40', .4), .34); const sh = k === 'skin' ? blend(m, '#b04a52', .34) : k === 'hair' && this.hero === 'wanderer' ? '#b0badf' : blend(blend(m, '#2c1c56', .34), R.body2, .08); return TONE[id] = [blend(sh, '#1a0f28', .62), sh, m, blend(m, '#fffaf0', k === 'skin' ? .4 : .32)]
  }
  talk(k, wait = 0) { const s = this.Z.lines[k]; if (s) this.word = { s, t: -wait } }
  get fx() { return this.light(this.gear.weapon) }
  light(id) { const x = ART[id]?.x; return x ? GLOW[x] : this.R.blade }
  lit(c, l) { const g = this.g; if (!Array.isArray(l)) l = [l]; if (this.sil) { for (const p of l) this.edge(p, 3); return } g.fillStyle = c; for (const p of l) g.fill(p); if (!this.emit) { g.strokeStyle = blend(c, '#3a1c40', .5); g.lineWidth = .8; g.lineJoin = 'round'; for (const p of l) if ((p.z || 0) > 3) g.stroke(p) } }
  flat(c, l) { if (this.emit || this.sil) return; this.g.fillStyle = c; for (const p of Array.isArray(l) ? l : [l]) this.g.fill(p) }
  worn(k) { return ART[this.gear[k]] || null }
  // everything an item needs to draw itself; lights are the only thing painted in the glow pass
  kit(k, o) { return { X: this.light(this.gear[k] || (k === 'weapon' ? 'own' : '')), t: this.t, F: (c, l) => this.flat(c, l), f: this, P: (c, l) => { if (!this.emit) this.part(c, l) }, G: (c, l) => this.lit(c, l), pen: (...a) => this.pen(...a), ...o } }
  get R() { return REALMS[this.realm] } get Q() { return TIERS[this.tier] } get size() { return this.buff.fuel > 0 ? 1.28 : 1 }
  go(i) { if (i !== this.realm && !this.wipe) this.wipe = { t: 0, to: i } }
  // Drawing surfaces are reused, never made anew for each monster: phones hold on to old ones for a long time.
  reuse(l) { for (const e of l) if (e.pic) { if (this.spare.length < 8 && !this.spare.includes(e.pic)) this.spare.push(e.pic); else e.pic.c && (e.pic.c.width = 0); e.pic = null } }
  dispose() { for (const o of [...this.E, ...this.dead.map(d => d.e)].map(e => e.pic).concat(this.spare, this.me, this.bg)) if (o?.c) o.c.width = o.c.height = 0; for (const c of [this.em, this.em2, ...this.echoes, ...this.ghosts.map(o => o.c)]) c.width = c.height = 0; this.spare = []; this.E = []; this.dead = []; this.ghosts = []; this.me = this.bg = null }
  enter(i) { this.realm = i; this.reuse([...this.E, ...this.dead.map(d => d.e)]); this.E = []; this.dead = []; this.P = []; this.F = []; this.arcs = []; this.shots = []; this.wave = -1; this.card = 2.6; this.spawn(); this.onrealm?.(i) }
  spawn(at, boss = this.app && !!this.stage?.boss) {
    const W = this.lair.waves; do this.wave = (this.wave + 1) % W.length; while (this.app && (W[this.wave][0] === 'boss') !== !!boss); if (W[this.wave][0] === 'boss') this.talk('boss'); let x = at || this.W + 24
    for (const w of W[this.wave]) { const b = w === 'boss', k = b ? this.bossKind : w, f = FOE[k], s = b ? { treant: 1.12, dragon: 1.05, demon: 1.1, elemental: 1.75 }[k] || 1.5 : $r(.96, 1.08) * (k === 'bat' ? 1.15 : k === 'wolf' ? 1.12 : 1); this.E.push({ k, boss: b, s, x: x + (b ? 40 : 0), y: 0, z: 0, vz: 0, vx: 0, hp: b ? 24 : f.hp, max: b ? 24 : f.hp, id: $r(99), hit: 0, sq: 0 }); x += f.r * $r(1.8, 2.5) }
  }
  p(o) { if (this.P.length < (this.lite ? 170 : 460)) this.P.push({ t: 0, vx: 0, vy: 0, g: 0, s: 2, rot: $r(TAU), vr: 0, life: .5, ...o }) }

  // The realm's boss steps out for a real fight.
  duel() { this.fighting = true; this.wipe = null; this.E = []; this.won = 0; this.spawn(this.hx + 190, 1); this.card = 0 }
  // The app says which wave this is and how far through it he is. A boss stays until its wave is over, however long that takes.
  on(wave, part, boss) {
    const was = this.stage; this.stage = { wave, part, boss }; const b = this.E.find(e => e.boss)
    if (!was) { if (boss) { this.E = []; this.spawn(this.hx + 190) } return }
    if (b && (!boss || wave !== was.wave)) { b.hp = 0; this.kill(b, GY - b.z - FOE[b.k].h * b.s, FOE[b.k]) }
    else if (boss && !b && !this.wipe && !(this.won > 0)) for (const e of this.E) if (e.hp > 0) { e.hp = 0; this.kill(e, GY - e.z - FOE[e.k].h * e.s, FOE[e.k]) }
  }
  cast(h, label) {
    this.comboName = ''; if (!label) this.talk(h, h === 'focus' ? 1.5 : 1.1); this.spell(h, label || { stretch: 'Swift', food: 'Fuelled', gym: 'Heavy blow', move: 'Fleet', rest: 'Rested', water: 'Renewed', focus: 'Focus' }[h])
    if (h === 'stretch') this.buff.swift = 5; else if (h === 'food') this.buff.fuel = 7; else if (h === 'gym') this.play(['slam'], 1); else if (h === 'move') { this.buff.swift = 2.5; this.play(['dash', 'spin']) } else if (h === 'focus') { this.slow = 1.1; this.ult = { t: 0 } } else this.play(['launch', 'flip', 'slam'], 1)
  }
  play(list, big) { const swap = INSTEAD[this.way]; this.queue = swap ? list.map(m => swap[m] || m) : [...list]; this.big = big; this.atk = null; this.nextMove() }
  combo(name) { this.comboName = name; this.play((WAYS[this.way] || COMBOS)[name] || COMBOS[name]) }
  nextMove() { const n = this.queue.shift(); if (!n) return; const m = MOVES[n]; this.atk = { n, m, t: 0, from: { ...this.c }, ei: new Set(), sw0: null }; if (this.atk.from.rot) this.atk.from.rot = 0 }
  choose() { const own = WAYS[this.way], can = own ? Object.keys(own).slice(0, this.moves ? 1 + Math.ceil(this.moves.length / 2) : 9) : Object.keys(COMBOS).filter(k => this.moves ? this.moves.includes(k) : k !== 'Tempest' || this.tier > 1), fresh = can.filter(k => !this.past.includes(k)), all = fresh.length ? fresh : can, k = all[(Math.random() * all.length) | 0]; this.past = [k, ...this.past].slice(0, 3); this.combo(k) }

  hurt(e, d, o = {}) {
    if (e.hp <= 0) return; if (this.sheet && !e.boss && Math.random() < this.sheet.miss) return this.say2(e.x, GY - e.z - FOE[e.k].h * e.s * 1.8, 'Miss', '#dfe6f5'); const f = FOE[e.k], y = GY - e.z - f.h * e.s, B = this.R.blade; if (!(e.boss && this.stage)) e.hp -= d; e.hit = .13; e.sq = 1; if (!e.boss) { e.vx += (o.push ?? 95) * (FOE[e.k].hp > 4 ? .5 : 1); if (o.up) e.vz = Math.max(e.vz, o.up * (FOE[e.k].hp > 4 ? .4 : 1)) } else e.vx += 14
    this.hits++; this.hitT = 1.6; const n = Math.round(d * (this.sheet ? this.sheet.dps * 1.9 : this.app ? this.might * .3 : 31 * (1 + this.tier * 1.4)) * $r(.85, 1.2)), crit = d > 1.5 || Math.random() < .16
    { const lane = this.F.filter(o => o.t < .12).length; this.F.push({ x: e.x + $r(-1, 1) * f.r * e.s * .5, y: y - f.h * e.s * $r(.5, .8) - 4 - lane * 13, vx: $r(-14, 34), vy: crit ? -150 : -115, a: $r(-.14, .14), t: 0, n: (crit ? n * 2 : n).toLocaleString(), crit, tag: crit && d < 3 && !this.F.some(o => o.tag && o.t < .4) }) } this.impact(e.x - 5, y, f.r * e.s, crit)
    if (e.hp <= 0) this.kill(e, y, f)
  }
  /** A word from the fight: Dodge, Parry, Block, Miss, or what he took. */
  say2(x, y, n, c) { this.F.push({ x, y, vx: $r(-26, 26), vy: -84, a: $r(-.08, .08), t: 0, n, c }) }
  /** The other side hits back. His stats decide how that goes. It is for show: he never loses. */
  struck(dt) {
    const near = this.E.find(e => e.hp > 0 && e.x - this.hx < (e.boss ? 150 : 88)); this.guard = (this.guard ?? 1.2) - dt; if (!near || this.guard > 0 || this.wipe) return; this.guard = $r(1.3, 2.4)
    const s = this.sheet, r = Math.random(), x = this.hx - 6, y = GY - 104, B = this.fx; if (!s) return
    if (r < s.dodge) { this.say2(x, y, 'Dodge', '#9ff0c8'); this.echo() } else if (r < s.dodge + s.parry) { this.say2(x, y, 'Parry', '#ffe08a'); this.many?.(6, () => ({ k: 'spark', x: x + 34, y: GY - 56, vx: $r(-60, 240), vy: $r(-240, 20), g: 520, s: $r(1, 2), life: $r(.2, .4) })) } else if (r < s.dodge + s.parry + s.block) { this.say2(x, y, 'Block', '#a8ccff'); this.p({ k: 'ring', x: x + 26, y: GY - 48, s: 6, c: '#a8ccff', life: .25 }) }
    else { const d = Math.max(1, Math.round(s.health * $r(.02, .05) * (1 - s.absorb))); this.say2(x, y, '-' + d.toLocaleString(), '#ff8f8f'); this.shake = Math.max(this.shake, 2) } void B
  }
  kill(e, y, f) {
    const R = f.r * e.s; this.dead.push({ e: { ...e, hit: 0 }, t: 0, a: $r(-.9, .5), x: e.x, z: e.z, life: e.boss ? 1.4 : .5, y }); for (let i = 0; i < (e.boss ? 60 : 15); i++) this.p({ k: 'ash', x: e.x + $r(-R, R) * .8, y: y + $r(-R, R) * .8, vx: $r(-30, 170), vy: $r(-190, 10), g: -20, s: $r(.08, .2) * R, vr: $r(-7, 7), life: $r(.5, 1.2) })
    this.burst(e.x, y, R, e.boss); if (e.boss) { this.slow = .9; this.shake = 16; this.flash = .6; this.zoom = 1.6; this.won = 1.9 }
  }
  strike(o = {}) {
    const reach = (64 + this.Q.L * .52) * this.size * (o.far || 1), hx = this.hx + this.c.ox * .7; let n = 0
    for (const e of this.E) if (e.hp > 0 && e.x - hx < reach + FOE[e.k].r * e.s * .5) { this.hurt(e, o.d ?? (1 + (this.tier > 1 ? .4 : 0)), o); n++ } if (n) { this.stop = o.stop ?? .05; this.shake = Math.max(this.shake, o.shake ?? 3.5) }
  }
  event(a, e) {
    const [, k, ...v] = e, x = this.hx + this.c.ox, y = GY - 48 + this.c.jy * 1.2, r = (this.Q.L + 20) * this.Q.arc * this.size
    if (k === 'arc' || k === 'flat') this.swoosh(k === 'flat'); if (k === 'hit') this.strike(v[0]); else if (k === 'arc') this.arcs.push({ x: x + 6, y, a0: v[0], a1: v[1], r, f: 1, t: 0, life: .3 }); else if (k === 'flat') this.arcs.push({ x: x + 4, y: y + 4, a0: v[0], a1: v[1], r: r * 1.05, f: .3, t: 0, life: .3 })
    else if (k === 'lance') this.p({ k: 'lance', x: x + 26, y: y + 2, s: r * 1.5, life: .22, rot: 0 }); else if (k === 'charge') for (let i = 0; i < 7; i++) { const q = $r(TAU), d = $r(40, 70); this.p({ k: 'mote', x: x - 20 + Math.cos(q) * d, y: y - 40 + Math.sin(q) * d, vx: -Math.cos(q) * d * 3, vy: -Math.sin(q) * d * 3, s: $r(1.5, 3), life: .32 }) }
    else if (k === 'beam') this.arcs.push({ fly: 1, x: x + 40, y: GY - 54, a0: -1.25, a1: 1.25, r: 60 + this.tier * 9, f: 1, t: 0, life: .7, vx: 430, h: new Set() })
    else if (k === 'streak') this.p({ k: 'lance', x: x - 20, y: GY - 46, s: 170, life: .28, rot: 0 })
    else if (k === 'cuts') { for (let i = 0; i < v[0] + this.tier * 2; i++) this.p({ k: 'cut', x: this.hx + $r(50, 150), y: GY - $r(14, 90), rot: $r(-.9, .9), s: $r(90, 170), life: .24, wait: i * .014 }) }
    else if (k === 'scrape') { const p = this.look(this.pose()); for (let i = 0; i < 7; i++) this.p({ k: 'spark', x: p.tip[0], y: GY - 2, vx: $r(-160, 40), vy: $r(-190, -40), g: 520, s: $r(1, 2), life: $r(.2, .45) }) }
    else if (k === 'land') { this.shake = Math.max(this.shake, 4); this.dust(x, 9) }
    else if (k === 'quake') { const b = this.big; this.strike({ far: b ? 3 : 1.5, d: b ? 6 : 1.8, up: b ? 260 : 150, stop: .09, shake: b ? 14 : 8 }); this.shake = Math.max(this.shake, b ? 14 : 8); this.flash = b ? .32 : .1; this.p({ k: 'shock', x: x + 52, y: GY, s: 24, life: .45 }); const n = b ? 10 : 4 + this.tier; for (let i = 0; i < n; i++) this.p({ k: 'spike', x: x + 60 + i * 24, y: GY + 2, s: mix(28, 58, hash(i * 3 + this.t)) * (b ? 1.35 : 1) * (1 - i / n * .45), life: .55, wait: i * .032, rot: $r(-.22, .28) }); this.dust(x + 50, 16); this.crater(x + 52, b); this.big = 0 }
    else if (k === 'arrow') { const s = this.tipAt(), d = v[0] || 0; this.shots.push({ k: 'arrow', x: s[0], y: s[1], vx: 900, vy: d * 900, a: d, t: 0, life: .7, d: v[1] ?? 1.15, through: !!v[2], h: new Set() }); this.twinkle?.(s[0], s[1], this.fx[2], 8) }
    else if (k === 'bolt') { const s = this.tipAt(), d = v[0] || 0; this.shots.push({ k: 'bolt', x: s[0], y: s[1], vx: 620, vy: d * 620, a: d, t: 0, life: .9, d: v[1] ?? 1.25, s: v[2] ?? 1, h: new Set() }); this.p({ k: 'glow', x: s[0], y: s[1], c: this.fx[2], s: 46, life: .2 }) }
    else if (k === 'rain') { const n = v[0] || 7, foe = this.E.find(e => e.hp > 0)?.x ?? x + 120; for (let i = 0; i < n; i++) this.shots.push({ k: v[1] || 'arrow', x: foe + $r(-60, 90) - 110, y: -30 - i * 34, vx: 260, vy: 760, a: 1.24, t: 0, life: 1.2, d: .8, s: .8, h: new Set() }) }
    else if (k === 'comet') { const foe = this.E.find(e => e.hp > 0)?.x ?? x + 120; this.shots.push({ k: 'comet', x: foe - 130, y: -60, vx: 330, vy: 820, a: 1.19, t: 0, life: 1, d: 2.6, s: 2.3, h: new Set() }) }
    else if (k === 'nova') { this.strike({ far: 1.7, d: 1.7, up: 170, stop: .07, shake: 7 }); this.p({ k: 'shock', x: x + 10, y: GY, s: 30, life: .5 }); this.p({ k: 'ring', x: x + 6, y: GY - 46, s: 20, life: .4 }); for (let i = 0; i < 7; i++) this.p({ k: 'spike', x: x + 46 + i * 25, y: GY + 2, s: mix(34, 60, hash(i * 3 + this.t)), life: .6, wait: i * .03, rot: $r(-.22, .28) }) }
    if (this.Q.waves && !this.far && k === 'arc' && a.n === 'chop') this.arcs.push({ fly: 1, x: x + 30, y: GY - 54, a0: -1.1, a1: 1.1, r: 50, f: 1, t: 0, life: .5, vx: 460, h: new Set() })
  }
  /** Where arrows and spells leave from. */
  tipAt() { const p = this.pose(), s = this.look(p); return this.way === 'bow' ? this.spot(p, [p.hand[0] + p.dx * 16, p.hand[1] + p.dy * 16]) : this.spot(p, [p.hand[0] + p.dx * s.L * .5, p.hand[1] + p.dy * s.L * .5]) }
  flying(dt) {
    for (const s of this.shots) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.k !== 'arrow' && Math.random() < dt * 60) this.p({ k: 'mote', x: s.x + $r(-4, 4), y: s.y + $r(-4, 4), vx: -s.vx * .1, vy: -s.vy * .1, s: $r(1.4, 3) * s.s, life: $r(.2, .45) })
      for (const e of this.E) if (e.hp > 0 && !s.h.has(e) && Math.abs(e.x - s.x) < FOE[e.k].r * e.s + 8 && (s.vy > 300 ? s.y > GY - e.z - FOE[e.k].h * e.s * 1.6 : 1)) { s.h.add(e); this.hurt(e, s.d, { push: s.k === 'comet' ? 150 : 70, up: s.k === 'comet' ? 200 : 0 }); this.stop = Math.max(this.stop, s.k === 'comet' ? .08 : .025); this.shake = Math.max(this.shake, s.k === 'comet' ? 10 : 2.5); if (s.k === 'comet') { this.flash = .25; this.p({ k: 'shock', x: s.x, y: GY, s: 30, life: .45 }); this.dust(s.x, 12) } if (!s.through) { s.t = 9; break } }
      if (s.y > GY - 2 && s.t < 9) { if (s.k !== 'arrow') { this.p({ k: 'ring', x: s.x, y: GY - 6, s: 6, life: .3 }); this.dust(s.x, 3) } s.t = 9 }
    }
    this.shots = this.shots.filter(s => s.t < s.life)
  }
  missile(s) {
    const g = this.g, B = this.fx; g.save(); g.translate(s.x, s.y); g.rotate(s.a)
    if (s.k === 'arrow') { g.globalAlpha = this.emit ? .5 : .75; g.fillStyle = B[2]; g.fill(poly([[-46, 0], [-4, -2.6], [-4, 2.6]])); g.globalAlpha = 1; if (!this.emit) { g.fillStyle = '#c99a62'; g.fillRect(-20, -1.2, 26, 2.4); g.fillStyle = '#e8edf6'; g.fill(poly([[4, -4.4], [16, 0], [4, 4.4]])); g.fillStyle = '#d8412c'; g.fill(poly([[-24, -4.4], [-14, 0], [-24, 4.4], [-20, 0]])) } }
    else { const r = 9 * s.s, w = Math.sin(this.t * 40) * .1; for (const [k, c, al] of [[2.1, B[2], .32], [1.35, B[2], .9], [.95, B[1], 1], [.55, B[0], 1]]) { g.globalAlpha = al; g.fillStyle = c; g.fill(form([[-r * k * (2.6 + w), 0, 1], [-r * k * .5, -r * k * .8], [r * k * .7, -r * k * .6], [r * k, 0], [r * k * .7, r * k * .6], [-r * k * .5, r * k * .8]])) } }
    g.restore()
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
    const live = this.E.filter(e => e.hp > 0), gap = Math.min(...live.map(e => e.x - FOE[e.k].r * e.s * .6), 9e9) - this.hx, inReach = gap < (this.far ? Math.min(230, this.W - this.hx - 60) : 74 + this.Q.L * .22), moving = !this.atk && !inReach && !(this.won > 0), top = 215 * (this.rush > 0 ? 2.6 : 1)
    this.pace = damp(this.pace, moving ? 1 : 0, 14, dt); if (!moving && this.pace < .012) this.pace = 0; const sc = this.sc = top * this.pace; this.cam += sc * dt; this.run += sc * dt * STANCE / (2 * RUN); if (moving && !this.was) this.carry ^= 1; this.was = moving
    for (const l of [this.P, this.trail, this.dead, this.ghosts, this.F]) for (const p of l) { p.x -= sc * dt; if (p.bx !== undefined) p.bx -= sc * dt } for (const a of this.arcs) a.x -= sc * dt; for (const s of this.shots) s.x -= sc * dt
    if (!this.atk && inReach && !this.wipe) { if (!this.queue.length) this.choose(); else this.nextMove() }
    if (this.atk) {
      const a = this.atk, rate = (this.buff.swift > 0 ? 1.8 : 1) / a.m.dur, n = 9, d = dt * rate / n
      for (let i = 0; i < n; i++) { a.t += d; this.c = this.keys(a, Math.min(1, a.t)); this.ink(raw * (i + 1 - n) / n) } for (const e of a.m.ev) if (a.t >= e[0] && !a.ei.has(e)) { a.ei.add(e); this.event(a, e) }
      if (a.m.ghost || this.buff.swift > 0 || (this.tier > 2 && a.t < .6)) { this.gt = (this.gt || 0) + dt; if (this.gt > .045) { this.gt = 0; this.echo() } }
      if (a.t >= 1) { this.atk = null; this.c.rot = 0; const close = this.E.some(e => e.hp > 0 && e.x - this.hx < 175); if (this.queue.length && (close || a.m.air || this.forced)) this.nextMove(); else this.queue = [] }
    } else {
      const drag = this.carry && this.pace > .5 && !this.far, way = this.way, tgt = { ...REST, sw: near(this.c.sw, way === 'bow' ? .5 : way === 'staff' ? -1.32 : drag ? 2.74 : -2.45), re: way === 'bow' ? 14 : way === 'staff' ? 15 : drag ? 13 : 9, lean: .2 * this.pace }; for (const q in REST) this.c[q] = damp(this.c[q], tgt[q], q === 'sw' ? 13 : 16, dt)
      if (drag && Math.random() < dt * 34) { const p = this.look(this.pose()); this.p({ k: 'spark', x: p.tip[0], y: GY - 1, vx: $r(-190, -40), vy: $r(-130, -20), g: 460, s: $r(.8, 1.8), life: $r(.15, .4) }) }
      const st = Math.floor(this.run * 2); if (moving && st !== this.st) { this.st = st; for (let i = 0; i < 3; i++) this.p({ k: 'dust', x: this.hx - 4, y: GY, vx: $r(-70, -10), vy: $r(-46, -8), s: $r(2, 4), life: $r(.2, .4) }) }
    }
    this.struck(dt); this.low = damp(this.low, this.atk ? 0 : 1, 18, dt); for (const p of this.trail) p.t += dt; this.trail = this.trail.filter(p => p.t < .17)
    if (this.ult) { const u = this.ult; u.t += raw / .5; if (!u.d && u.t > 1) { u.d = 1; this.flash = .45; this.shake = 12; for (let i = 0; i < 15; i++) this.p({ k: 'cut', x: this.W * .58 + $r(-this.W * .28, this.W * .32), y: GY - $r(5, 160), rot: $r(TAU), s: $r(200, 380), life: .4, wait: i * .014 }); for (const e of live) if (e.x < this.W + 60) this.hurt(e, 7, { push: 140, up: 120 }) } if (u.t > 2) this.ult = null }
    for (const e of this.E) { const f = FOE[e.k]; if (e.boss && this.stage && e.hp > 0) e.hp = Math.max(.01, e.max * (1 - this.stage.part)); e.hit = Math.max(0, e.hit - dt); e.sq *= Math.exp(-dt * 11); e.vx *= Math.exp(-dt * 6); const hold = e.x - this.hx > (e.boss ? 112 : 60); e.x += (e.vx - (hold ? f.v * (e.boss ? .9 : 1) : 0) - sc) * dt; if (f.fly) { e.off = damp(e.off ?? 0, 0, 3, dt) + e.vz * dt * .5; e.vz *= Math.exp(-dt * 5); e.z = f.fly + Math.sin(this.t * 3.4 + e.id) * 6 + e.off } else { e.vz -= 900 * dt; e.z = Math.max(0, e.z + e.vz * dt); if (!e.z) { if (e.vz < -120) e.sq = .7; e.vz = 0 } } if (e.x < 10) e.x = 10 }
    { const S = this.E.filter(e => !FOE[e.k].fly).sort((a, b) => a.x - b.x); for (let i = 1; i < S.length; i++) { const m = (FOE[S[i].k].r * S[i].s + FOE[S[i - 1].k].r * S[i - 1].s) * .82, d = S[i].x - S[i - 1].x; if (d < m) S[i].x += (m - d) * Math.min(1, dt * 10) } } this.E = this.E.filter(e => e.hp > 0); if (!this.E.length && !(this.won > 0) && !this.wipe) this.spawn()
    for (const w of this.arcs) { w.t += dt; if (w.fly) { w.x += w.vx * dt; for (const e of this.E) if (!w.h.has(e) && Math.abs(e.x - w.x - w.r * .7) < 26) { w.h.add(e); this.hurt(e, 1.2, { push: 120 }) } } } this.arcs = this.arcs.filter(a => a.t < a.life); this.flying(dt); for (const o of this.dead) o.t += dt; this.reuse(this.dead.filter(o => o.t >= o.life).map(o => o.e)); this.dead = this.dead.filter(o => o.t < o.life); for (const o of this.ghosts) o.t += dt; for (const o of this.ghosts) if (o.t >= .2) this.echoes.push(o.c); this.ghosts = this.ghosts.filter(o => o.t < .2); for (const o of this.F) { o.t += raw; o.x += o.vx * raw; o.y += o.vy * raw; o.vy += 330 * raw } this.F = this.F.filter(o => o.t < .8); if (this.say && (this.say.t += raw) > 1.6) this.say = null; if (this.word && (this.word.t += raw) > 3) this.word = null
    for (const p of this.P) { if (p.wait > 0) { p.wait -= dt; continue } p.t += dt; p.vy += p.g * dt; if (p.d) { const q = Math.exp(-p.d * dt); p.vx *= q; p.vy *= q } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.k === 'coin') this.pay(p, dt); else if (p.k === 'orb') { if (p.y > GY - 3 && p.vy > 0) { p.y = GY - 3; p.vy *= -.45; p.vx *= .6 } if (p.t > .5) { const q = 1 - Math.exp(-dt * 9); p.x = mix(p.x, this.hx, q); p.y = mix(p.y, GY - 36, q); p.g = 0; p.vy = 0; if (Math.abs(p.x - this.hx) < 9) p.t = p.life } } else if (p.y > GY && p.vy > 0 && (p.k === 'spark' || p.k === 'ash' || p.k === 'shard' || p.k === 'bitty')) { p.y = GY; p.vy *= -.35; p.vx *= .6 } } this.P = this.P.filter(p => p.t < p.life)
    this.shimmer(raw, dt); this.air(dt); if (this.Q.aura && Math.random() < dt * 34) this.p({ k: 'mote', x: this.hx + this.c.ox + $r(-20, 20), y: GY - $r(6), vy: -$r(40, 110), s: $r(1, 2.4), life: $r(.35, .8) })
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
    const K = this.Z.rig, idle = 1 - m, u = run % 1, J = c.jy * 1.2, bob = Math.sin(run * TAU * 2 + .9) * 3.6 * m + Math.sin(this.t * 2.1) * 1.1 * idle, lt = c.lean * .8 + .03 + .2 * m, x = this.hx + c.ox, hip = [x, GY - K.hip + c.cr * 1.5 + bob + J], n = Math.sin(lt), q = Math.cos(lt), sh = [hip[0] + n * K.sp, hip[1] - q * K.sp], hd = [sh[0] + n * 14 + 2.5, sh[1] - q * (K.R + K.neck + 4)]
    const foot = o => { const s = (u + o) % 1; let fx, fy = 0, r = 0; if (s < STANCE) { fx = mix(K.st, -K.st, s / STANCE); r = mix(-.2, .55, s / STANCE) } else { const v = (s - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v); fx = mix(-K.st, K.st, e); fy = Math.sin(v * Math.PI) ** .8 * 15 * (1 - v * .3); r = mix(1.15, -.3, e) } const st = o ? -10 : 8, wide = this.atk && !this.atk.m.air ? 1.35 : 1, up = c.jy < -6 ? 1 : 0; return [x + fx * m + st * idle * wide + (up ? (o ? -5 : 5) : 0), Math.min(GY - 4, GY - 4 - fy * m + J * (up ? .92 : 1) - (up ? (o ? 6 : 15) : 0)), r * m + (up ? .55 : 0)] }
    const dx = Math.cos(c.sw), dy = Math.sin(c.sw) * c.fl, up = Math.max(0, -dy), hand = [sh[0] + 5 + dx * c.re * 1.2 + this.low * 6 + up * (this.atk ? 10 : 0), sh[1] + 6 + dy * c.re * 1.2 - up * (this.atk ? 25 : 2.6) + this.low * (dy < 0 ? 17 : 5)], sy = 1 + (c.sy - 1) * .5
    return { x, hip, sh, hd, hand, dx, dy, fl: c.fl, lean: lt, rot: c.rot, pl: c.pl, sy, f1: foot(0), f2: foot(.5), neck: [sh[0] - 5, sh[1] - 2], mid: [x, GY - 44 + J], base: GY + J }
  }
  spot(p, a) { const z = this.Z.rig.z || 1; let [x, y] = a; y = p.base + (y - p.base) * p.sy * z; x = p.x + (x - p.x) * (2 - p.sy) * z; if (p.rot) { const c = Math.cos(p.rot), s = Math.sin(p.rot), dx = x - p.mid[0], dy = y - p.mid[1]; x = p.mid[0] + dx * c - dy * s; y = p.mid[1] + dx * s + dy * c } return [x, y] }
  look(p) { const L = this.Q.L * this.size * (this.Z.len || 1) * (ART[this.gear.weapon]?.long || 1), f = this.atk?.m.fly; if (f && this.atk.t > f[0] && this.atk.t < f[1]) { const u = (this.atk.t - f[0]) / (f[1] - f[0]), a = u * 34, c = [this.hx + 26 + Math.sin(u * Math.PI) ** .7 * Math.min(190, this.W - this.hx - 50), GY - 44 - Math.sin(u * TAU) * 16], d = [Math.cos(a), Math.sin(a) * .5]; return { loose: 1, hand: [c[0] - d[0] * L * .5, c[1] - d[1] * L * .5], d, tip: [c[0] + d[0] * L * .5, c[1] + d[1] * L * .5], L } } return { hand: p.hand, d: [p.dx, p.dy], tip: this.spot(p, [p.hand[0] + p.dx * L, p.hand[1] + p.dy * L]), L } }
  ink(age) { const p = this.pose(), s = this.look(p), b = s.loose ? s.hand : this.spot(p, [p.hand[0] + p.dx * s.L * .34, p.hand[1] + p.dy * s.L * .34]); this.trail.push({ x: s.tip[0], y: s.tip[1], bx: b[0], by: b[1], t: -age }) }

  // ---- drawing
  // A clean cartoon line: flat colour, one shadow side, a thin light side and a smooth dark outline. Everything is drawn twice:
  // first a wider dark copy (sil), then the colours on top, which leaves one even outline around the whole figure.
  outlined(fn) { this.sil = 1; fn(); this.sil = 0; fn() }
  edge(p, w = 3.6) { const g = this.g; g.strokeStyle = this.INK; g.lineJoin = g.lineCap = 'round'; g.lineWidth = w; g.stroke(p) }
  part(role, list, hit) {
    const g = this.g; if (!Array.isArray(list)) list = [list]; if (this.sil) { for (const p of list) this.edge(p); return }
    const C = this.shades(role); g.lineJoin = 'round'
    for (const p of list) {
      const z = p.z || 8
      if (z > 3.4) { const k = clamp(z * .24, .8, 7), kx = k, ky = -k * .62; g.fillStyle = C[1]; g.fill(p); g.save(); g.clip(p); if (z > 8 && !this.lite) { g.translate(kx, ky); g.fillStyle = C[3]; g.fill(p); g.translate(-1.5, 1.5) } else g.translate(kx, ky); g.fillStyle = C[2]; g.fill(p); g.restore() } else { g.fillStyle = C[2]; g.fill(p) }
      g.strokeStyle = C[0]; g.lineWidth = clamp(z * .13, .6, 1.35); g.stroke(p)
    }
  }
  pen(p, w = 1.2, a, b, c) { if (this.emit || this.sil) return; const g = this.g; g.fillStyle = c || this.INK; if (!c) g.globalAlpha *= .72; g.fill(stroke(p, Math.max(.8, w), a ?? .5, b ?? .4)); if (!c) g.globalAlpha /= .72 }
  shine(role, l) { if (this.sil || this.emit) return; this.g.fillStyle = this.shades(role)[3]; for (const p of l) this.g.fill(p) }
  blade(p) {
    const s = this.look(p), w = this.Q.w * (this.size > 1 ? 1.15 : 1), L = s.L, [hx, hy] = s.hand, len = Math.hypot(s.d[0], s.d[1]) || 1, ux = s.d[0], uy = s.d[1], nx = -uy / len, ny = ux / len, sq = mix(.55, 1, p.fl), at = (u, v) => [hx + ux * u + nx * v * sq, hy + uy * u + ny * v * sq]
    ;(this.worn('weapon') || ART.own).draw(this.kit('weapon', { at, L, w }))
  }
  rib(c) { return (a, b, off) => { const l = [], r = []; for (let i = 0; i < c.length; i++) { const q = c[Math.min(i + 1, c.length - 1)], o = c[Math.max(0, i - 1)], t = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2, u = i / (c.length - 1), w = mix(a, b, u), wy = off * u * (9 + Math.sin(this.t * 9 - i) * 2); l.push([c[i].x + Math.cos(t) * w, c[i].y + Math.sin(t) * w + wy]); r.unshift([c[i].x - Math.cos(t) * w, c[i].y - Math.sin(t) * w + wy]) } return soft([...l, ...r]) } }
  cape(p, turn) { const K = this.worn('back'), c = this.scarf, g = this.g; if (K) { g.save(); if (K.pack) turn(); K.draw(this.kit('back', { rib: this.rib(c), c, s: p.sh })); g.restore() } if (!this.emit) { const t = K ? this.tail.slice(0, 7) : this.tail; for (const [o, w] of [[5, 3.4], [0, 4.8]]) this.part('scarf', ragged(t, 2.4, w, this.t + o, o)); this.pen(t.slice(1, -1).map(a => [a.x, a.y]), 1.1, .3, .1, this.shades('scarf')[0]) } }
  torso(p) { const n = Math.sin(p.lean), q = Math.cos(p.lean), B = (u, v) => [p.hip[0] + n * v + q * u, p.hip[1] - q * v + n * u], it = this.worn('body'), k = this.Z.fit.wide || 1, K = this.Z.rig, g = this.g; g.save(); g.translate(...p.hip); g.rotate(p.lean); g.scale(K.bx, K.by); g.rotate(-p.lean); g.translate(-p.hip[0], -p.hip[1]); if (it) it.draw(this.kit('body', { B: (u, v) => B(u * k, v), f: this })); else if (!this.emit) this.Z.body(this, p, B); const w = this.worn('waist'); if (w) belt(this.kit('waist', { B: (u, v) => B(u * k, v) }), w.c); g.restore() }
  over(p) { const pads = this.worn('shoulder'); if (pads) { const w = this.Z.rig.bx / .86; return this.pad(pads, [p.sh[0] - 9 * w, p.sh[1] + 4], .74 * (this.Z.rig.th || 1) ** .5) } const it = this.worn('body'), s = [p.sh[0] - 8, p.sh[1] + 5], g = this.g; g.save(); g.translate(...s); g.scale(.7, .62); g.translate(-s[0], -s[1]); this.over1(p, it, s); g.restore() }
  over1(p, it, s) { if (it?.over) it.over(this.kit('body', { s, f: this })); else if (!it && !this.emit) this.Z.over(this, s) }
  hat(A) { const it = this.worn('head'); if (!it) return; const [x, y, z, a = 0] = this.Z.fit.hat, c = Math.cos(a) * z, s = Math.sin(a) * z; it.draw(this.kit('head', { H: (u, v) => A(x + u * c - v * s, y + u * s + v * c), r: this.Z.rig.R * z, f: this })) }
  turner(p) { const g = this.g, z = this.Z.rig.z || 1; return () => { if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } g.translate(p.x, p.base); g.scale((2 - p.sy) * z, p.sy * z); g.translate(-p.x, -p.base) } }
  lights(p) { const g = this.g, turn = this.turner(p); g.save(); g.globalAlpha *= .6; this.cape(p, turn); turn(); this.torso(p); this.over(p); g.restore() }
  man(p, ghost) {
    const g = this.g, K = this.Z.rig, T = K.th || 1, way = this.way, back = p.dx < -.1 && way !== 'staff', wearing = k => { const o = this.worn(k); return o?.c && !this.emit ? { c: o.c, k: this.kit(k, {}) } : null }, G = wearing('hands'), W = wearing('wrist'), L = wearing('legs'), S0 = wearing('feet'); g.save(); this.sway = Math.sin(this.run * TAU * 2 - .7) * .07 * this.pace + Math.sin(this.t * 2.4) * .02; const turn = this.turner(p); if (!ghost) this.cape(p, turn); turn()
    const dirs = (n, a) => { const t = Math.atan2(a[1] - n[1], a[0] - n[0]); return (u, v) => [mix(n[0], a[0], u) - Math.sin(t) * v, mix(n[1], a[1], u) + Math.cos(t) * v] }
    const leg = f => {
      const a = [f[0] - Math.sin(f[2]) * 4, f[1] - 6], n = bend(p.hip, a, K.leg, 1), z = spin(f[0], f[1], f[2]), S = (d => (u, v) => d(u, v * T))(dirs(n, a)), Q = (d => (u, v) => d(u, v * T))(dirs(p.hip, n)), Tc = L ? L.c.m : 'trouser', Bc = S0 ? S0.c.m : 'boot'
      this.part(Tc, form([Q(-.1, -6.4), Q(.3, -7), Q(.75, -6.2), Q(1.02, -5.6), S(.2, -5.2), S(.4, -4), S(.4, 4), S(.1, 5.8), Q(.95, 5.6), Q(.5, 6.4), Q(.1, 6.6), Q(-.1, 4.6)])); this.pen([Q(.7, 4.6), Q(.98, 1), Q(1, -3)], .9, .2, .3, this.shades(Tc)[0]); if (L && !this.sil) greave(L.k, L.c, S, Q); else if (L) greave(L.k, L.c, S, Q)
      this.part(Bc, form([z(-5.6, 3.8), z(-6, -2), S(.7, 4.6), S(.26, 5.8), S(.24, -5.6), S(.7, -4.8), z(3.6, -5.4), z(10, -2.8), z(13.4, .8), z(12.8, 3.9)])); this.part(S0 ? S0.c.t : 'leather', form([S(.2, -6.6), S(.36, -6.3), S(.38, 6.4), S(.22, 6.8)])); this.pen([z(-5, 2), z(4, 2.2), z(12.6, 2)], 1, .5, .4, this.shades(Bc)[0]); if (S0) shoe(S0.k, S0.c, z, S)
    }
    const it = this.worn('body'), sl = it?.sleeve, arm = (s, h) => {
      const d = Math.hypot(h[0] - s[0], h[1] - s[1]), e = bend(s, h, Math.max(K.arm, d / 2 + .5), -1), U = dirs(s, e), F = dirs(e, h), q = spin(h[0], h[1], Math.atan2(p.dy, p.dx) + 1.57, Math.min(1.3, T))
      this.part(sl || 'cloth', limb(s, e, 6 * T, 4.8 * T, 6.6 * T, 6.2 * T)); this.part(sl || 'cloth', limb(e, h, 4.9 * T, 3.8 * T, 5.4 * T, 5 * T)); if (W) cuff(W.k, W.c, e, h); else { this.part(it ? 'leather' : 'wrap', form([F(.3, -5), F(.6, -4.9), F(.92, -4), F(.92, 4), F(.6, 4.9), F(.3, 5.2)])); this.pen([F(.5, -4.4), F(.54, 4.4)], .8, .3, .3, this.shades(it ? 'leather' : 'wrap')[0]); this.pen([F(.72, -4), F(.76, 4)], .8, .3, .3, this.shades(it ? 'leather' : 'wrap')[0]) } if (G) flare(G.k, G.c, e, h); void U; const Hc = G ? G.c.m : 'skin'
      // a closed fist round the grip: back of the hand, three finger lines, a thumb across
      this.part(Hc, form([q(-3.6, -3.8), q(-1.6, -5), q(3, -4.9), q(5.6, -3), q(5.8, 2.8), q(3.6, 4.6), q(-2.4, 4.2), q(-4, 1)])); const C = this.shades(Hc)[0]; for (const v of [-1.9, .3, 2.4]) this.pen([q(5.6, v), q(2.6, v + .2)], .8, .5, .3, C); this.part(Hc, form([q(-3.4, -3.4), q(-.4, -4), q(2.4, -1.6), q(1.8, .4), q(-1, -.6), q(-3.4, -.4)]))
    }
    const loose = this.look(p).loose, off = this.worn('off'), held = off?.c?.held, low = [p.sh[0] + 21 * (K.bx / .86), p.sh[1] + 19], h2 = held ? low : way === 'bow' ? p.hand : loose ? [p.sh[0] - 18, p.sh[1] + 16] : [p.hand[0] - p.dx * 11, p.hand[1] - p.dy * 11], h1 = loose ? [p.sh[0] + 28, p.sh[1] - 2] : way === 'bow' ? [p.hand[0] - p.dx * (9 + p.pl * 19), p.hand[1] - p.dy * (9 + p.pl * 19)] : p.hand
    const pads = this.worn('shoulder'), wide = K.bx / .86; this.dim = 1; leg(p.f2); arm([p.sh[0] + 5 * wide, p.sh[1] + 4], h2); if (pads && !this.emit) this.pad(pads, [p.sh[0] + 13 * wide, p.sh[1] + 1], .62 * T ** .5); this.dim = 0; if (back && !loose) this.blade(p); leg(p.f1); this.torso(p); if (held && !this.emit) this.hold(off, h2, p); this.head(p); if (!back && !loose) this.blade(p); arm([p.sh[0] - 6 * wide, p.sh[1] + 6], h1); this.over(p); g.restore()
  }
  /** One big shoulder pad. */
  pad(it, [x, y], s) { shoulder(this.kit('shoulder', { q: (u, v) => [x + u * s, y + v * s] }), it.c) }
  /** What the other hand carries: a shield, a second blade, or something that glows. */
  hold(off, [x, y], p) { const k = this.kit('off', {}); if (off.c.held === 'blade') { const a = p.dx < 0 ? .5 : -.35, c = Math.cos(a), s = Math.sin(a); off.draw({ ...k, L: this.Q.L * .52, w: this.Q.w * .7, at: (u, v) => [x + c * u - s * v, y + s * u + c * v] }) } else HELD[off.c.held](k, off.c, x + (off.c.held === 'shield' ? 5 : 3), y - (off.c.held === 'shield' ? 0 : 9), off.c.held === 'shield' ? .82 : .62) }
  head(p) { const a = p.lean * .5 - .04, c = Math.cos(a), s = Math.sin(a), R = this.Z.rig.R, [x, y] = p.hd, A = (u, v) => [x + (u * c - v * s) * R, y + (u * s + v * c) * R]; if (this.emit) this.hat(A); else this.Z.head(this, p, A) }
  shadow(x, r) { const g = this.g, q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(8,4,16,.5)'); q.addColorStop(.6, 'rgba(8,4,16,.34)'); q.addColorStop(1, 'rgba(8,4,16,0)'); g.save(); g.translate(x, GY + 3); g.scale(r * 1.15, r * .2); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore() }
  // Keeps a drawing and only repeats it a set number of times a second. Moving it around in between costs almost nothing.
  // glare adds the drawing to itself in light, which is a cheap white flash.
  keep(o, key, hz, [x, y, w, h], fn, glare) {
    const k = this.k, g = this.g; if (!o.c) { o.c = document.createElement('canvas'); o.g = o.c.getContext('2d') }
    // Only a few new drawings a frame, so frames stay even.
    if (o.key !== key || (this.t - o.t >= 1 / hz || this.t < o.t) && this.budget-- > 0) { const W = Math.ceil(w * k), H1 = Math.ceil(h * k); if (o.c.width !== W || o.c.height !== H1) { o.c.width = W; o.c.height = H1 } else { o.g.setTransform(1, 0, 0, 1, 0, 0); o.g.clearRect(0, 0, W, H1) } o.g.setTransform(k, 0, 0, k, -x * k, -y * k); o.t = this.t; o.key = key; this.g = o.g; fn(); this.g = g }
    g.drawImage(o.c, x, y, o.c.width / k, o.c.height / k); if (glare) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= glare; g.drawImage(o.c, x, y, o.c.width / k, o.c.height / k); if (glare > .6) g.drawImage(o.c, x, y, o.c.width / k, o.c.height / k); g.restore() }
  }
  foe(e) {
    if (e.x - 90 * e.s > this.W && e.x > this.hx + 60) return; const g = this.g, h = e.hit > (e.boss ? .105 : .06) ? (e.boss ? 2 : 1) : 0, near = e.x - this.hx < (e.boss ? 125 : 78), q = e.sq * .13; g.save(); g.translate(e.x, GY - e.z); g.scale(e.s * (1 + q), e.s * (1 - q))
    const go = () => RIVALS[this.side][e.k] ? this.rival(e, this.t + e.id, near) : this.beastie(e, this.t + e.id, h, near); if (this.emit) go(); else this.keep(e.pic ||= this.spare.pop() || {}, [e.id, this.k, this.realm, e.s, this.lite].join(), this.lite ? 9 : 16, (e.boss && FOE[e.k].big) || FOE[e.k].box || [-62, -114, 112, 124], () => this.outlined(go), h ? (h === 2 ? .45 : .85) : 0); g.restore()
  }
  /** A soldier of the other side. He is drawn by the same hand as the hero, turned round and dressed for the realm. */
  rival(e, t, near) {
    if (this.emit) return; const [who, weapon] = RIVALS[this.side][e.k], keep = {}, g = this.g, set = SETS[this.realm], names = ['hero', 'gear', 'c', 'run', 'pace', 'atk', 'fierce', 'scarf', 'tail', 'hx', 'low', 't', 'blink', 'tier', 'dim', 'size0']; for (const n of names) keep[n] = this[n]
    const bow = weapon.startsWith('bo-'), staff = weapon.startsWith('st-'), a = near || bow || staff ? Math.sin(t * 5) : 0, wind = Math.max(0, a), hit = Math.max(0, -a)
    this.hero = who; this.tier = 0; this.gear = { weapon, shoulder: 'sh-' + set, ...(e.k === 'warrior' ? { hands: 'ha-' + set, legs: 'le-' + set, waist: 'wa-' + set, head: who === 'guard' ? 'visor' : undefined } : e.k === 'caster' ? { waist: 'wa-' + set } : { feet: 'fe-' + set }) }; this.atk = null; this.fierce = 1; this.hx = 0; this.t = t; this.blink = 1; this.low = 0; this.pace = near ? 0 : .8; this.run = t * 1.1
    this.c = { ...REST, sw: bow ? .05 : staff ? -1.3 + hit * .8 : -2.35 - wind * .3 + hit * 2.7, re: bow ? 17 : 11 + hit * 9, lean: hit * .3 - wind * .12, ox: hit * 9 - wind * 4, cr: hit * 5, pl: bow ? wind : 0 }
    g.save(); g.scale(-1, 1); g.translate(0, -GY); const p = this.pose(), n = this.spot(p, p.neck), chain = k => Array.from({ length: 10 }, (_, i) => ({ x: n[0] - i * k * .82, y: n[1] + i * k * .3 + Math.sin(t * 5 - i * .8) * i * .5 })); this.scarf = chain(6); this.tail = chain(5.4); this.man(p); g.restore(); Object.assign(this, keep)
  }
  beastie(e, t, h, near) {
    const g = this.g, B = this.R.blade, P = (r, l) => { if (!this.emit) this.part(r, l, h) }
    const G = (l, hot) => { if (this.sil) { for (const p of l) this.edge(p, 3); return } g.fillStyle = h ? '#fff' : hot ? B[1] : hot === undefined ? this.R.eye : B[2]; for (const p of l) g.fill(p) }
    // A living eye: white, a coloured iris that looks at the hero, and a lid that gives the mood.
    const eye = (x, y, rx, ry, lid = .3, tilt = .3) => { if (this.sil || this.emit) return; const o = oval(x, y, rx, ry); g.fillStyle = '#fff9e6'; g.fill(o); g.save(); g.clip(o); g.fillStyle = blend(this.R.eye, '#c8641e', .35); g.fill(oval(x - rx * .32, y + ry * .1, rx * .6, ry * .74)); g.fillStyle = '#1a0f26'; g.fill(oval(x - rx * .36, y + ry * .1, rx * .28, ry * .56)); g.fillStyle = '#fff'; g.fill(oval(x - rx * .06, y - ry * .2, rx * .17, ry * .17)); g.fillStyle = this.shades('foeD')[2]; g.fill(poly([[x - rx * 1.3, y - ry * 1.4], [x + rx * 1.3, y - ry * 1.4], [x + rx * 1.3, y - ry * (1 - lid) + ry * -tilt], [x - rx * 1.3, y - ry * (1 - lid) + ry * tilt]], 0)); g.restore(); g.strokeStyle = this.INK; g.lineWidth = 1.1; g.stroke(o) }
    HORDE[e.k](P, G, B, { t, near, eye, boss: e.boss, pen: (p, w, a, b, c) => { if (!h) this.pen(p, w, a, b, c && this.shades(c)[0]) }, bite: near ? 1 + Math.sin(t * 6) : .2, lift: e.boss ? Math.max(0, Math.sin(t * 1.7)) * 13 : Math.max(0, Math.sin(t * 2.3)) * 6, crown: (x, y, r) => CROWNS[this.R.id](P, (l, k) => G(l, k ? 1 : 0), x, y, r, t) })
  }
  corpse(o) { const g = this.g, u = o.t / o.life, f = FOE[o.e.k], cy = -f.h * o.e.s, a = o.a, sep = EASE.o(clamp(u * 2.4)) * 13; for (const s of [-1, 1]) { g.save(); g.globalAlpha = clamp((1 - u) * 3.5); g.translate(o.x, GY - o.z + cy); g.translate(-Math.sin(a) * s * sep * .7 + s * 3 * u + 16 * u, Math.cos(a) * s * sep * (s > 0 ? .5 : 1) + (s < 0 ? u * u * 30 : 0)); g.rotate(s * u * .5); const w = new Path2D(), c = Math.cos(a), n = Math.sin(a), pt = (x, y) => [x * c - y * n, x * n + y * c]; [[-200, 0], [200, 0], [200, s * 200], [-200, s * 200]].forEach((q, i) => i ? w.lineTo(...pt(...q)) : w.moveTo(...pt(...q))); g.clip(w); g.translate(-o.e.x, -(GY - o.e.z) - cy); this.foe(o.e); g.restore() } }
  cutGlow(o) { const u = o.t / o.life, g = this.g, r = FOE[o.e.k].h * o.e.s * 1.35; if (u > .4) return; g.save(); g.translate(o.x + 8 * u, GY - o.z - FOE[o.e.k].h * o.e.s); g.rotate(o.a); const w = 3.4 * (1 - u / .4); g.fillStyle = this.R.blade[0]; g.fill(poly([[-r, 0], [0, -w], [r, 0], [0, w]], 0)); g.restore() }
  above() { const g = this.g, q = new Path2D(); q.rect(-60, -200, this.W + 120, GY + 203); g.clip(q) }
  ribbon() {
    const g = this.g, T = this.trail, B = this.fx; if (T.length < 8 || this.arcs.some(a => !a.fly && a.t < .2)) return; g.save(); this.above()
    const lay = (from, col, cutA, al) => { const c0 = Math.floor(T.length * cutA); if (T.length - c0 < 4) return; const o = [], i = []; for (let n = c0; n < T.length; n++) { const p = T[n], u = (n - c0) / (T.length - c0 - 1), w = mix(1, from, u); o.push([p.x, p.y]); i.unshift([mix(p.bx, p.x, w), mix(p.by, p.y, w)]) } g.globalAlpha = al * (this.emit ? .5 : 1); g.fillStyle = col; g.fill(band(o, i)) }; const a = T[0], b = T[T.length - 1]; if (Math.hypot(a.x - b.x, a.y - b.y) > 26) { lay(.15, B[3], 0, .45); lay(.42, B[2], .1, .7); lay(.72, B[1], .3, .85); lay(.88, B[0], .45, 1) } g.restore()
  }
  arc(a) {
    const g = this.g, B = this.fx, u = a.t / a.life, grow = a.fly ? 1 : EASE.s(clamp(u * 2.4)), fade = 1 - clamp((u - .4) / .6), tail = a.fly ? 0 : clamp((u - .2) / .8) * .9, N = 34; g.save(); this.above(); g.translate(a.x, a.y)
    const C = (th, tl, r = 1) => { const h = mix(a.a0, a.a1, grow), s = mix(a.a0, h, tl), o = [], i = []; for (let n = 0; n <= N; n++) { const v = n / N, t = mix(s, h, v), w = (a.fly ? Math.sin(Math.PI * v) ** .8 : Math.sin(Math.PI * Math.min(1, v * .94 + .02)) ** .8 * (.2 + .8 * v)) * th * fade; o.push([Math.cos(t) * a.r * r, Math.sin(t) * a.r * r * a.f]); i.unshift([Math.cos(t) * a.r * r * (1 - w), Math.sin(t) * a.r * r * a.f * (1 - w)]) } return band(o, i) }
    if (!this.emit) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .3 * fade; g.fillStyle = B[2]; g.fill(C(.78, a.fly ? 0 : clamp(tail - .1), 1.07)); g.restore(); g.globalAlpha = .8 * fade; g.fillStyle = B[1]; g.fill(C(.035, a.fly ? 0 : clamp(tail + .1, 0, .9), 1.16)); g.fill(C(.05, a.fly ? 0 : clamp(tail + .2, 0, .9), .5)) }
    for (const [th, c, t, al] of [[.5, B[3], 0, .4], [.4, B[2], .06, .75], [.24, B[1], .16, .9], [.12, B[0], .28, 1]]) { g.globalAlpha = al * (this.emit ? .7 : 1); g.fillStyle = c; g.fill(C(th, a.fly ? 0 : clamp(tail + t, 0, .96))) } g.restore()
  }
  bit(p) {
    if (p.wait > 0) return; if (this.spark(p)) return; const g = this.g, R = this.R, B = this.fx, u = p.t / p.life, f = 1 - u, E = this.emit; if (E && ['ash', 'dust'].includes(p.k)) return; g.save(); g.translate(p.x, p.y); const dot = (r, c) => { g.fillStyle = c; g.fill(oval(0, 0, r)) }
    switch (p.k) {
      case 'dot': g.globalAlpha = f; dot(p.s * .8, B[2]); break
      case 'flare': { const s = p.s * (.95 - u * .4) * (E ? .6 : 1); g.rotate(p.rot); const star = (r, q, n) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, d = i % 2 ? r * q : r * (i % 4 ? .8 : 1.15); return [Math.cos(a) * d, Math.sin(a) * d] }), .5); g.globalAlpha = .8; g.fillStyle = B[2]; g.fill(star(s * 1.25, .3, 6)); g.globalAlpha = 1; g.fillStyle = B[0]; g.fill(star(s, .34, 6)); break }
      case 'spark': { const v = Math.hypot(p.vx, p.vy) || 1, l = (5 + v * .05) * f; g.strokeStyle = u < .45 ? B[0] : B[2]; g.lineCap = 'round'; g.lineWidth = p.s * 1.5 * (1 - u * .5); g.beginPath(); g.moveTo(0, 0); g.lineTo(-p.vx / v * l, -p.vy / v * l); g.stroke(); break }
      case 'mote': g.globalAlpha = f ** .5; dot(p.s * 1.7 * (1 - u * .6), B[2]); dot(p.s * .9 * (1 - u * .6), B[0]); break
      case 'orb': g.fillStyle = B[2]; g.rotate(this.t * 4); g.fill(poly([[0, -p.s * 1.7], [p.s, 0], [0, p.s * 1.7], [-p.s, 0]])); g.fillStyle = B[0]; g.fill(poly([[0, -p.s * .9], [p.s * .5, 0], [0, p.s * .9], [-p.s * .5, 0]])); break
      case 'ash': g.globalAlpha = f; dot(p.s * .8 * (1 - u * .5), u < .3 ? B[2] : BEAST[R.id][0]); break
      case 'dust': g.globalAlpha = f * .55; dot(p.s * (1 + u * .9), blend(R.turf, '#fff3d6', .5)); break
      case 'ring': g.globalAlpha = f; g.strokeStyle = p.c || (u < .4 ? B[1] : B[2]); g.lineWidth = Math.max(.6, 5 * f); g.stroke(oval(0, 0, p.s + EASE.o(u) * 56)); break
      case 'shock': { const r = p.s + EASE.o(u) * 160; g.globalAlpha = f; g.strokeStyle = B[1]; g.lineWidth = Math.max(.6, 6 * f); g.stroke(oval(0, 0, r, r * .17)); break }
      case 'spike': { const h = p.s * EASE.s(clamp(u * 4)) * (1 - clamp((u - .55) / .45)); g.rotate(p.rot); g.fillStyle = B[3]; g.fill(poly([[-10, 2], [-5, -h * .55], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[2]; g.fill(poly([[-1, 2], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[0]; g.fill(poly([[2, 2], [1.4, -h * .9], [4, -h * .42], [6, 2]])); break }
      case 'cut': g.rotate(p.rot); { const l = p.s * EASE.s(clamp(u * 3)), k = (w, c) => { g.fillStyle = c; g.fill(poly([[-l / 2, 0], [0, -w], [l / 2, 0], [0, w]], 0)) }; k(6 * f + 1, B[2]); k(3 * f + 1, B[0]) } break
      case 'lance': { const l = p.s * EASE.s(clamp(u * 3)); for (const [y, k] of [[0, 1], [-9, .4], [10, .34]]) { const d = (w, c) => { g.fillStyle = c; g.fill(form([[l * (1 - k) * .4, y, 1], [l * .5, y - w], [l * mix(.75, 1, k), y * .4, 1], [l * .5, y + w]])) }; d(11 * f * k + 1, B[2]); d(5.5 * f * k + .6, B[0]) } break }
    } g.restore()
  }
  /** A slim bar over a monster that has been hurt. */
  plate(e) { if (e.boss || e.hp >= e.max || e.hp <= 0) return; const g = this.g, w = 34, x = e.x - w / 2, y = GY - e.z - (FOE[e.k].h * 2 + 26) * e.s; g.fillStyle = 'rgba(12,8,20,.85)'; g.fillRect(x - 1.5, y - 1.5, w + 3, 7); g.fillStyle = '#e23b4a'; g.fillRect(x, y, w * clamp(e.hp / e.max), 4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, w * clamp(e.hp / e.max), 1.2) }
  motes() { const g = this.g, B = this.R.blade; for (const p of this.P) if (p.k === 'amb') { const u = p.t / p.life, a = Math.sin(Math.PI * clamp(u * 1.02)); g.save(); g.translate(p.x, p.y); g.fillStyle = { leaf: '#dcee8a', drop: '#c8fbff', sand: '#ffdca0', spore: '#ff9cf0', snow: '#ffffff', ember: B[2], star: '#fff3c8' }[p.a]; g.globalAlpha = a * (p.a === 'sand' ? .35 : .85); if (p.a === 'sand') g.fillRect(0, 0, p.s, .9); else if (p.a === 'leaf') { g.rotate(p.rot); g.fill(form([[-p.s * 1.7, 0, 1], [0, -p.s * .8], [p.s * 1.7, 0, 1], [0, p.s * .8]])) } else g.fill(oval(0, 0, p.s * (p.a === 'star' ? .7 : .9))); g.restore() } }
  tile(c, par) { const g = this.g, o = ((this.cam * par % TW) + TW) % TW; for (let x = -o - (o < 30 ? TW : 0); x < this.W + 30; x += TW) g.drawImage(c, x, 0, TW + .6, H) }
  // While he stands and fights the scenery does not move, so it is painted once and reused.
  back() {
    const g = this.g, key = [this.k, this.realm, this.W, this.sharp].join(), o = this.bg ||= {}, k = this.k, m = 24; if (o.key === key && o.cam === this.cam) { g.drawImage(o.c, -m, -m, o.c.width / k, o.c.height / k); return }
    if (o.last !== this.cam) { o.last = this.cam; o.key = ''; return this.scenery() } o.c ||= document.createElement('canvas'); const w = Math.ceil((this.W + m * 2) * k), h = Math.ceil((H + m * 2) * k); if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h }
    const q = o.c.getContext('2d', { alpha: false }); q.setTransform(k, 0, 0, k, m * k, m * k); this.g = q; this.scenery(); this.g = g; o.key = key; o.cam = this.cam; g.drawImage(o.c, -m, -m, w / k, h / k)
  }
  scenery() {
    const S = this.set = paintScene(this.R, this.sharp), g = this.g, W = this.W; for (let x = -30; x < W + 30; x += TW) g.drawImage(S.sky, x, -10, TW + .6, H)
    if (this.R.sun) { const x = W * this.R.sun[0], y = this.R.sun[1], r = this.R.sun[2]; g.drawImage(S.glow, x - r * 5, y - r * 5, r * 10, r * 10); g.drawImage(S.sun, x - S.D / 2, y - S.D / 2, S.D, S.D) }
    S.layers.forEach((c, i) => this.tile(c, [.05, .13, .27, .5][i])); this.tile(S.ground, 1)
  }
  scene(emit) {
    const g = this.g, p = this.pose(); this.emit = emit; g.save()
    if (!emit) {
      this.back(); if (this.slow > 0 || this.ult) { g.fillStyle = 'rgba(5,3,10,.4)'; g.fillRect(-30, -20, this.W + 60, H + 40) }
      this.shadow(this.hx + this.c.ox, 27 * (1 + this.c.jy / 170)); for (const e of this.E) this.shadow(e.x, FOE[e.k].r * 1.3 * e.s * (1 - e.z / 200)); this.motes()
      for (const e of [...this.E].sort((a, b) => FOE[b.k].r * b.s - FOE[a.k].r * a.s)) this.foe(e); for (const e of this.E) this.plate(e)
      for (const o of this.ghosts) { g.globalAlpha = .45 * (1 - o.t / .2); g.drawImage(o.c, o.x, GY - 250, 420, 262) } g.globalAlpha = 1
      for (const a of this.arcs) if (a.f < 1) this.arc(a); this.keep(this.me ||= {}, [this.k, this.realm, this.tier, this.hero, JSON.stringify(this.gear)].join(), this.lite ? 16 : 26, [Math.round(this.hx + this.c.ox) - 225, GY - 290, 470, 296], () => { this.g.save(); this.above(); this.outlined(() => this.man(p)); this.g.restore() })
      for (const o of this.dead) this.corpse(o); this.ribbon(); if (this.look(p).loose) this.outlined(() => this.blade(p)); for (const a of this.arcs) if (a.f === 1) this.arc(a); for (const s of this.shots) this.missile(s); for (const o of this.dead) this.cutGlow(o); for (const q of this.P) if (q.k !== 'amb') this.bit(q)
    } else {
      for (const e of this.E) this.foe(e); for (const o of this.dead) this.cutGlow(o); for (const a of this.arcs) this.arc(a); for (const s of this.shots) this.missile(s); this.ribbon(); if (this.look(p).loose) this.blade(p)
      g.save(); this.above(); this.lights(p); if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } if (!this.look(p).loose) this.blade(p); this.hide(p); this.head(p); g.restore(); for (const q of this.P) if (q.k !== 'amb') this.bit(q)
    } this.emit = 0; g.restore()
  }
  hide(p) { if (p.dx > .2) return; const g = this.g, R = this.Z.rig.R; g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.fill(oval(p.hd[0] - 3, p.hd[1] - 4, R * 1.2, R * 1.15)); g.fill(oval(p.sh[0], p.sh[1] + 12, 15, 15)); g.restore() }
  // A one-colour copy of the hero, left behind by very fast moves.
  echo() { if (this.lite || this.ghosts.length > 5) return; const c = this.echoes.pop() || document.createElement('canvas'), g = c.getContext('2d'), old = this.g; if (c.width !== 420) { c.width = 420; c.height = 262 } else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 420, 262) } g.translate(200 - this.hx, 250 - GY); this.g = g; this.man(this.pose(), 1); this.g = old; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = this.fx[2]; g.fillRect(0, 0, 420, 262); this.ghosts.push({ t: 0, c, x: this.hx - 200 }) }
  // One item on its own, for bags and rewards. A small test drawing finds its edges, then it is drawn once at full size.
  icon(cv, id, room = .92) {
    const it = ART[id] || ICONS[id]; if (!it) return; const k = it.slot, old = this.gear, was = this.g, pc = this.pace; this.gear = k ? { [k]: id } : {}; this.pace = this.sway = 0
    const paint = () => { const g = this.g; g.save()
      if (it.icon) it.icon(this.kit('icon', { X: GLOW[it.x] || this.R.blade, f: this }))
      else if (!k) it.draw(this.kit('icon', { X: GLOW[it.x] || this.R.blade }))
      else if (k === 'weapon' || k === 'off') { const a = -.785, c = Math.cos(a), s = Math.sin(a); it.draw(this.kit(k, { at: (u, v) => [23 + c * u - s * v, 73 + s * u + c * v], L: 66, w: 8 })) }
      else if (k === 'head') it.draw(this.kit(k, { H: (u, v) => [48 + u * 23, 68 + v * 23], r: 23, f: this }))
      else if (k === 'body') { g.translate(50, 66); g.scale(1.2, 1.2); it.draw(this.kit(k, { B: (u, v) => [u, -v], f: this })); it.over?.(this.kit(k, { s: [-9, -26], f: this })) }
      else { const c = Array.from({ length: 10 }, (_, n) => ({ x: 62 - n * 1.9 - n * n * .12, y: 14 + n * 6.4 })); it.draw(this.kit(k, { c, s: [74, 56] })) }
      g.restore() }
    const t = document.createElement('canvas'), q = t.getContext('2d', { willReadFrequently: true }), N = 220; t.width = t.height = N; q.translate(60, 60); this.g = q; this.outlined(paint)
    const d = q.getImageData(0, 0, N, N).data; let a = N, b = N, c = 0, e = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 20) { a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); e = Math.max(e, y + 1) }
    const w = c - a, h = e - b, z = Math.min(cv.width / w, cv.height / h) * room, m = cv.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, cv.width, cv.height); m.setTransform(z, 0, 0, z, cv.width / 2 - (a + w / 2 - 60) * z, cv.height / 2 - (b + h / 2 - 60) * z); this.g = m; this.outlined(paint); m.setTransform(1, 0, 0, 1, 0, 0); this.g = was; this.gear = old; this.pace = pc
  }
  idle(dt) { this.t += dt; this.glint(dt); this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4); this.cloth(dt, 34 + Math.sin(this.t * .9) * 16); for (const p of this.P) { p.t += dt; p.vy += p.g * dt; if (p.d) { const q = Math.exp(-p.d * dt); p.vx *= q; p.vy *= q } p.x += p.vx * dt; p.y += p.vy * dt } this.P = this.P.filter(p => p.t < p.life) }
  draw() {
    const m = this.cv.getContext('2d'), k = this.k, cw = this.cv.width, ch = this.cv.height; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.imageSmoothingEnabled = true; m.imageSmoothingQuality = 'low'; this.g = m; this.budget = this.lite ? 1 : 2
    const bloom = (view, amt, s) => { const a = this.em, g = a.getContext('2d'); const size = (c, w, h) => { const q = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } else { q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h) } }; size(a, Math.ceil(cw * s), Math.ceil(ch * s)); this.g = g; view(g, s); const b = this.em2, q = b.getContext('2d'); size(b, a.width >> 1, a.height >> 1); q.globalAlpha = .17; q.globalCompositeOperation = 'lighter'; for (const [x, y] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [-3, -3], [3, 3], [3, -3], [-3, 3], [0, 5], [0, -5]]) q.drawImage(a, x, y, b.width, b.height); this.g = m; m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'lighter'; m.globalAlpha = amt; m.drawImage(b, 0, 0, cw, ch); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over' }
    if (this.shot) {
      const [z, cx, cy] = this.shot, q = ch * z / H, X = cw / 2 - (this.hx + cx) * q, Y = ch / 2 - (GY + cy) * q, p = this.pose(); m.clearRect(0, 0, cw, ch); m.setTransform(q, 0, 0, q, X, Y); this.shadow(this.hx, 30); this.outlined(() => this.man(p))
      bloom((g, s) => { g.setTransform(q * s, 0, 0, q * s, X * s, Y * s); this.emit = 1; this.lights(p); this.blade(p); this.hide(p); this.head(p); this.emit = 0 }, .4, .25); m.setTransform(q, 0, 0, q, X, Y); for (const b of this.P) this.bit(b); m.setTransform(1, 0, 0, 1, 0, 0); return
    }
    const zz = 1 + Math.min(.12, this.zoom * .05), zx = this.W * .45, zy = GY - 60, jx = Math.sin(this.t * 91) * this.shake + zx * (1 - zz), jy = Math.cos(this.t * 77) * this.shake * .7 + zy * (1 - zz); m.setTransform(k * zz, 0, 0, k * zz, jx * k, jy * k); this.scene(0)
    if (!this.lite) bloom((g, s) => { g.setTransform(k * s * zz, 0, 0, k * s * zz, jx * k * s, jy * k * s); this.scene(1) }, R_GLOW[this.tier], .25)
    m.setTransform(k, 0, 0, k, 0, 0); { const q = m.createLinearGradient(0, GY, 0, H); q.addColorStop(0, 'rgba(6,3,12,0)'); q.addColorStop(1, 'rgba(6,3,12,.6)'); m.fillStyle = q; m.fillRect(0, GY, this.W, H - GY); const v = m.createLinearGradient(0, 0, 0, 90); v.addColorStop(0, 'rgba(6,3,12,.34)'); v.addColorStop(1, 'rgba(6,3,12,0)'); m.fillStyle = v; m.fillRect(0, 0, this.W, 90) }
    this.hud(m); m.setTransform(1, 0, 0, 1, 0, 0)
  }
  hud(g) {
    const R = this.R, W = this.W, B = R.blade, T = (s, x, y, z, c, al = 'center') => { g.font = `400 ${z}px "Lilita One",Figtree,sans-serif`; g.textAlign = al; g.lineJoin = 'round'; g.strokeStyle = '#150d1a'; g.lineWidth = z * .26; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y) }
    if (this.flash > .02) { g.globalAlpha = Math.min(.75, this.flash); g.fillStyle = B[1]; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } this.lines(g); this.numbers(g, T)
    const b = !this.stage && this.E.find(e => e.boss); if (b) { const w = Math.min(230, W - 60), x = (W - w) / 2; this.bh = damp(this.bh ?? 1, b.hp / b.max, 8, 1 / 60); T(R.boss, W / 2, 30, 16, '#fff'); g.fillStyle = R.body; g.fill(poly([[x - 4, 36], [x + w + 4, 36], [x + w, 48], [x, 48]])); g.fillStyle = B[1]; g.fill(poly([[x, 38], [x + w * this.bh, 38], [x + w * this.bh - 2, 46], [x + 1, 46]])); g.fillStyle = B[2]; const v = clamp(b.hp / b.max); g.fill(poly([[x, 38], [x + w * v, 38], [x + w * v - 2, 46], [x + 1, 46]])) } else this.bh = 1
    if (this.hits > 2 && !this.card && !this.app) { const s = 1 + clamp(this.hitT - 1.45, 0, .15) * 2; T(this.hits + ' hits', 14, 34, 21 * s, '#fff', 'left'); if (this.comboName) T(this.comboName, 14, 51, 13, B[1], 'left') }
    this.banner(g); if (this.card > 0) { const u = 2.6 - this.card, al = clamp(u * 3) * clamp(this.card * 2); g.globalAlpha = al; T(R.name, W / 2, 104, Math.min(44, W * .13), '#fff'); g.fillStyle = B[2]; const w = 62 * EASE.s(clamp(u)); g.fill(poly([[W / 2 - w, 119], [W / 2, 116.500], [W / 2 + w, 119], [W / 2, 121.500]])); g.globalAlpha = 1 }
    if (this.word && this.word.t > 0 && !(this.card > 1)) { const w = this.word, L = []; g.font = '400 13px "Lilita One",Figtree,sans-serif'; g.textAlign = 'left'; const mw = Math.min(150, W * .56); for (const q of w.s.split(' ')) { const l = L[L.length - 1]; if (l !== undefined && g.measureText(l + ' ' + q).width < mw) L[L.length - 1] = l + ' ' + q; else L.push(q) } const bw = Math.max(...L.map(l => g.measureText(l).width)) + 22, bh = L.length * 16 + 12, ty = this.py = damp(this.py ?? 150, Math.min(GY - 132, this.pose().hd[1] - 34), 14, 1 / 60), bx = clamp(this.hx - 26, 8, W - bw - 8), by = Math.max(4, ty - bh) + (w.t < .08 ? 4 : 0); if (w.t < 2.9) { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(bx, by, bw, bh, 9); g.moveTo(this.hx - 5, by + bh - 1); g.lineTo(this.hx + 8, by + bh - 1); g.lineTo(this.hx + 1, by + bh + 8); g.fill(); g.fillStyle = '#1c2450'; L.forEach((l, i) => g.fillText(l, bx + 11, by + 18.5 + i * 16)) } }
    if (this.wipe) { const u = this.wipe.t, S = H * .5, L = W + S * 2, a = u < .5 ? -S : -S + L * EASE.w((u - .5) * 2), z = u < .5 ? -S + L * EASE.w(u * 2) : W + S; g.fillStyle = R.body; g.fill(poly([[a + S, -2], [z + S, -2], [z - S * 0, H + 2], [a, H + 2]])); g.fillStyle = B[1]; const e = u < .5 ? z : a; g.fill(poly([[e + S - 3, -2], [e + S + 5, -2], [e + 5, H + 2], [e - 3, H + 2]])) }
  }
}
const R_GLOW = [.26, .3, .35, .4]
export { TIERS, FOE, LAIR, REST, RUN, STANCE, Fight, R_GLOW }
