import { TAU, GY, HZ, $r, mix, clamp, damp, hash, EASE, blend } from './util.js'
import { poly } from './brush.js'
import { Duel } from './duel.js'
import { figure } from './heroes.js'
import { paintScene, TW } from './scenes.js'
import { painting, wash } from './painted.js'
import { Poser, stand } from './poses.js'
import { REST } from './figure.js'
import { REALMS } from './realms.js'
import T from './pieces.json'
/* The opening scene, a sample that no player sees yet: a hero in the gear of a long road meets the last boss, strikes three times, and loses everything.
   It stands on the duel at the end of a dungeon (duel.js) with a camera of its own, upright and over the whole phone. script() is the whole story, in seconds.
   Three taps and a storm of them belong to the player. ask() waits for one, tap() answers it. Nothing here is saved or decided: whatever anybody does, it ends the same way. */
const READY = 4, STRIKE = 5, WIND = 6, LOW = 8, HIT = 9, ROAR = 11
const VIEW = 330, FEET = .68, FAR = 1.5 // how many units the picture is wide, how far down the ground is, and how much larger than in a fight the world behind them is
const INK = '#0b0810', DARK = [INK, '#4a1a9a', '#ffb02e', '#fff6c8'], TEAL = ['#06342f', '#12a08c', '#3cf0c8', '#ffffff'], GOLD = '#ffd45c'
/** What he wears at the end of the road: everything of it can be found in the game. In this order it is taken from him. */
const KIT = { back: 'ba-link', shoulder: 'sh-link', head: 'he-link', hands: 'ha-link', wrist: 'wr-link', waist: 'wa-link', body: 'bd-link', legs: 'le-link', feet: 'fe-link' }
export const KITS = { melee: { gear: { weapon: 'oa-blade-3', ...KIT } }, ranged: { gear: { weapon: 'oa-bow-3', ...KIT } }, magic: { gear: { weapon: 'oa-staff-3', ...KIT } } }
export const RAGS = { weapon: 'club', body: 'rags', legs: 'le-rags', feet: 'fe-rags' }
const FLYING = { ba: 'ba-link', sh: 'sh-link', he: 'he-link', ha: 'ha-link', wa: 'wa-link', bd: 'bd-link', fe: 'fe-link' }

export class Prologue extends Duel {
  constructor(cv, o) {
    super(cv, { ...o, calm: true, realm: 6, tier: 3, kits: KITS }); Object.assign(this, { real: 0, cam: 0, eyeAt: { x: 268, y: GY - 232, z: 1.55 }, black: 1, sun: { moon: -2.3, ring: 1, glow: 1 }, hp: { on: 0, boss: 1, me: 1, late: 1, mine: 1 }, says: null, asks: null, taps: [], lie: 0, hz: 0, bare: false, twin: null, fire: null, shade: 0, mist2: 0, button: 0, rate: 1, gloom: 0, flash2: 0, sounds: [], marks: [] })
    this.B.x = 290; this.B.z = 560; this.B.gone = true; this.hx = this.left; this.going = true; this.list = []; this.follow = () => {}
  }
  /** How far down the words stand. */
  get line() { return this.button ? .795 : .83 }
  /** How long the name of the boss stays. */
  get stays() { return 2.15 }
  get bulk() { return 2.1 } get close() { return 1 }
  resize() { const c = this.cv, was = this.u; this.u = this.k = c.width / VIEW; this.V = this.W = VIEW; this.sharp = 1.6; if (this.B) this.places(); return was !== this.u }
  places() { this.left = 62; this.right = 252; this.mid = 122 }
  ring(n) { this.sounds?.push([this.real, n]) }
  plan() {} jolt(x, y, t) { super.jolt(x * .8, y * .8, t) }

  // ---- what the script can say
  run2(gen) { const on = () => { const r = gen.next(); if (!r.done) this.cue(r.value, on) }; on() }
  look2(x, y, z, secs, ease = 'w') { this.to(this.eyeAt, { x, y, z }, secs, ease) }
  tell2(text, o = {}) { this.says = { text, t: 0, secs: o.secs ?? 2.6, ...o } }
  /** Time nearly stands still until the player taps. In the sample somebody does, after a moment. */
  ask(label, then) { this.asks = { label, t: 0, then, wait: .72 }; this.rate = .07 }
  tap(quiet) { const a = this.asks; this.taps.push({ t: 0, x: a?.many ? .5 + $r(-.05, .05) : .5, y: .865 }); this.ring('tap'); if (!a || quiet) return; this.asks = null; this.rate = 1; a.then?.() }
  hold3(c) { this.still = c }

  *script() {
    const B = this.B, E = this.eyeAt, hp = this.hp, hit = (left, text, top) => { this.onsay = w => { if (w.startsWith('blow')) { hp.boss = left; this.onsay = null } }; return { i: 0, text, top } }
    // The sun goes out, and one is left.
    this.to(this, { black: 0 }, .9); this.to(this.sun, { moon: 0 }, 2.9, 'w', .3); this.look2(262, GY - 222, 1.35, 3.2); this.to(this, { gloom: .16 }, 3); yield .7
    this.tell2('The sun is going out.', { secs: 2.3 }); yield 2.3
    this.look2(92, GY - 44, 2.1, 1.5); yield 1.1
    this.tell2('Only you still stand in its light.', { secs: 2.4 }); yield 1.5
    // It comes down.
    for (let i = 0; i < 12; i++) this.cue(i * .07, () => { this.jolt($r(-30, 30), $r(20, 60)); this.p({ k: 'chunk', x: $r(30, 300), y: GY, cols: this.R.blade, vy: -$r(90, 230), vx: $r(-20, 20), g: 900, s: $r(2, 4.5), rot: $r(TAU), vr: $r(-8, 8), life: .5 }) }); this.ring('roar-6'); yield .75
    this.look2(184, GY - 96, .93, .5, 'o'); yield .12; B.gone = false; B.x = 262; B.z = 470; B.vz = -760; this.strikePose(LOW)
    this.thud = () => { this.ring('fell'); this.ring('slam'); this.crash(B.x - 20, this.R.blade, 1.7); this.jolt(0, 420, 1); this.stop = .06; B.vq = -6; this.hp.on = .001; this.to(this.hp, { on: 1 }, .5, 'o', .3); this.to(this, { hx: this.left - 6 }, .3); this.puffs(this.hx, 8, 1) }
    yield 1; this.strikePose(ROAR, 2); this.roar(1.6); this.ring('roar-6'); this.plate2 = { t: 0 }; yield 1.5; this.strikePose(READY, 1)
    // Three blows, one with each weapon.
    yield .75; this.ask('TAP', () => {}); yield .06
    this.look2(182, GY - 90, .98, .3); yield this.arrows(hit(.8, '48.2M')) - .25
    this.strikePose(WIND, 1.5); this.ring('roar-6'); yield .12; this.ask('TAP', () => {}); yield .06; yield this.comet(hit(.58, '91.7M', true)) - .2
    this.wear('melee'); yield .1; yield this.clash(hit(.5, '36.9M')) - .1
    this.ask('TAP', () => {}); yield .06; yield this.leap(hit(.31, '128M', true)) + .05
    // It has had enough.
    this.strikePose(ROAR, 3); this.roar(2); this.ring('roar-6'); this.to(this, { gloom: .42 }, .8); this.to(this.sun, { glow: .35, ring: .6 }, 1.2); this.to(this, { hx: 30 }, .5, 'o'); this.to(B, { x: 336 }, .5, 'o'); this.look2(188, GY - 84, .78, .8); yield 1
    yield* this.struggle()
    yield* this.fallen2()
    yield* this.dawn()
    this.over = true; this.tell('over')
  }
  /** Fire against light. For a moment it looks as if he could win. */
  *struggle() {
    const B = this.B, hp = this.hp; this.hold3({ sw: -1.18, re: 22, lean: .22, ox: 6, cr: 9, sy: .96 }); this.strikePose(WIND, 2); for (let i = 0; i < 10; i++) this.cue(i * .05, () => { this.gather(this.hx + 30, GY - 54, TEAL.slice().reverse()); this.gather(B.x - 84, GY - 130, this.R.blade) }); this.ring('cast'); yield .52
    this.strikePose(STRIKE, -2); this.fire = { at: .5, w: 0, t: 0, me: 0 }; this.to(this.fire, { w: 1, me: 1 }, .2, 'o'); this.ring('spell-fire'); this.ring('bolt'); B.tremble = .6; this.jolt(-200, 60, 1); yield .3
    this.asks = { label: 'TAP TAP TAP', many: true, t: 0 }; const n = 13, secs = 2.1
    for (let i = 0; i < n; i++) this.cue(.15 + i * secs / n, () => { this.tap(true); this.fire.me = 1.35; this.to(this.fire, { me: 1 }, .14); this.jolt($r(20, 60), $r(-30, 30)); if (i % 3 === 0) this.ring('hit') })
    this.to(this.fire, { at: .8 }, secs, 'o', .1); this.to(hp, { boss: .09 }, secs, 'w', .1); this.look2(196, GY - 84, .84, secs); yield secs + .25
    // Then it breathes in.
    this.asks = null; this.rate = .3; this.ring('surge'); this.to(this.fire, { w: 2.3, me: .5 }, .5, 'i'); this.to(this, { gloom: .7 }, .3); this.to(this.sun, { glow: .1 }, .3); yield .2
    this.rate = 1; this.ring('spell-fire'); this.ring('boom'); this.to(this.fire, { at: .1 }, .5, 'i'); this.to(hp, { me: .12 }, .6, 'i'); this.to(this, { hx: 30 }, .5); this.look2(120, GY - 66, 1.16, .5); for (let i = 0; i < 9; i++) this.cue(i * .055, () => { this.jolt(-90, $r(-60, 60)); const [x, y] = this.ends().a; this.p({ k: 'chunk', x: x + 8, y: y - 22, cols: ['#fff', '#fff', '#cfe9e6', '#12a08c'], vx: $r(-70, 130), vy: -$r(240, 460), g: 700, s: $r(3, 6), rot: $r(TAU), vr: $r(-14, 14), life: .8 }) }); yield .52
  }
  /** The blade breaks, he goes down, and everything he had is torn from him. */
  *fallen2() {
    const B = this.B, hp = this.hp, x = this.hx + 46, y = GY - 54
    this.frame0 = .15; this.mark2 = [x, y]; this.stop = .17; this.ring('crit'); this.ring('crumble'); this.ring('slam'); yield .004
    this.fire = null; B.tremble = 0; hp.me = 0; this.shatter(); this.bare = true; this.meet(x, y, 1.9, 1); this.flash2 = 1; this.to(this, { flash2: 0 }, .5); this.jolt(-500, -200, 2); this.slow = .5; this.slowly = .3; this.ring('hurt')
    this.hold3({ sw: -2.2, lean: -.6, re: 15, cr: 2, sy: 1.04, ox: 0 }); this.to(this, { lie: 1 }, .42, 'o'); this.to(this, { hz: 40 }, .2, 'o'); this.to(this, { hz: 0 }, .24, 'i', .2); this.to(this, { hx: 62 }, .44); this.strikePose(READY, 2); this.look2(52, GY - 50, 1.4, .5); yield .44
    this.ring('land'); this.ring('thump'); this.puffs(this.hx, 12); this.jolt(0, 220); this.to(hp, { on: 0 }, .6, 'o', .5); this.marks.push([this.real, 'hush']); this.to(this, { gloom: .62 }, 1); yield 1.15
    // He tries to get up once more.
    this.hold3({ sw: 1, lean: .74, re: 12, cr: 22, sy: .84, ox: 0 }); this.to(this, { lie: 0 }, .7, 'w'); this.tell2('You gave it everything.', { secs: 2 }); yield 1.5
    this.to(B, { x: 240 }, .9, 'w'); this.look2(160, GY - 92, 1.02, .9); for (const s of [.15, .55]) this.cue(s, () => { this.ring('slam'); this.jolt(0, 130); this.puffs(B.x - 60, 5) }); yield 1.1
    this.strikePose(ROAR, 2.4); this.roar(1); this.ring('roar-6'); yield .35; this.tell2('It took everything.', { secs: 2.4 }); this.draw3 = true
    for (const [slots, n] of [[['back'], 'ba'], [['shoulder'], 'sh'], [['head'], 'he'], [['hands', 'wrist'], 'ha'], [['waist'], 'wa'], [['body'], 'bd'], [['legs', 'feet'], 'fe']]) { this.strip(slots, FLYING[n]); yield .27 }
    yield .7; this.draw3 = false
    // What stands there now has his shape.
    this.ring('gate'); this.twin = { t: 0, in: 0, x: 196 }; this.to(this.twin, { in: 1 }, 1, 'w'); this.look2(134, GY - 74, 1.3, 1.3); this.to(this.sun, { ring: 1, glow: 1 }, 1.2); this.to(this, { gloom: .38 }, 1.2); for (let i = 0; i < 40; i++) this.cue(i * .025, () => this.p({ k: 'smoke2', x: 196 + $r(-70, 70) * (1 - i / 50), y: GY - $r(0, 170) * (1 - i / 60), vx: $r(-30, 30), vy: -$r(20, 90), s: $r(10, 24), life: $r(.4, .8), rot: $r(TAU) })); yield 1.15
    this.tell2('A shadow with your face is putting out the sun.', { secs: 3.4 }); this.look2(178, GY - 118, .9, 1.9); yield 1.9
    this.to(this.sun, { ring: 0, glow: 0 }, 1.3, 'w'); this.to(this, { shade: 1 }, 1.5, 'w', .35); this.ring('spell-arcane'); yield 2; this.twin.out = true; this.to(this, { black: 1 }, .35); yield .7
  }
  /** The next morning. */
  *dawn() {
    this.marks.push([this.real, 'dark']); this.tell2('It fears only one thing.', { secs: 1.8, mid: true }); yield 1.8; this.tell2('You keep coming back.', { secs: 1.9, mid: true, gold: true }); yield 1.8
    this.realm = 0; this.fog = null; this.art = null; this.B.gone = true; this.twin = null; this.P = []; this.gear = RAGS; this.tier = 1; this.kits = null; this.shade = this.gloom = 0; this.bare = true; this.lie = 1; this.hx = 150; this.sun = { moon: 9, ring: 1, glow: 1, low: 150 }; this.night = 1; this.sil2 = 1; this.hold3({ sw: 1, lean: .2, re: 12, cr: 4, sy: 1, ox: 0 }); Object.assign(this.eyeAt, { x: 124, y: GY - 66, z: 1.5 })
    this.marks.push([this.real, 'dawn']); this.to(this, { black: 0 }, 1.2); this.to(this.sun, { low: 0 }, 4, 'o'); this.to(this, { night: 0 }, 3.4, 'w', .3); this.look2(165, GY - 70, 1.28, 5); yield 1.5
    this.hold3({ sw: 1, lean: .74, re: 12, cr: 20, sy: .86, ox: 0 }); this.to(this, { lie: 0 }, .9, 'w'); this.ring('land'); yield 1
    this.hold3(null); this.tell2('One kept promise at a time.', { secs: 2.3 }); this.puffs(this.hx, 4); yield .55; this.bare = false; this.ring('equip'); yield 1.95
    this.tell2('Who will you be?', { secs: 9, gold: true }); this.to(this, { button: 1 }, .4, 'o', .3); yield 1.5; this.taps.push({ t: 0, x: .5, y: .88 }); this.ring('press'); yield .25; this.ring('surge'); this.to(this, { white: 1 }, .4, 'i'); yield .45
  }

  // ---- things that happen
  /** The blade in six pieces, cut across its length, each flying its own way. */
  shatter() {
    const p = this.pose(), W = this.arms(p), id = 'w-oa-blade-3', [a, b] = T[id].ends, L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[1] - a[1], b[0] - a[0]), n = 6, [x0, y0] = this.spot(p, [W.x, W.y])
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, d = (u - .11) * L * W.sx; this.p({ k: 'piece', id, cut: [i / n - (i ? 0 : .2), (i + 1) / n + (i === n - 1 ? .2 : 0), i], a, L, r, sc: W.sx, x: x0 + Math.cos(W.a) * d, y: y0 + Math.sin(W.a) * d, rot: W.a, vx: -$r(20, 200) + i * 14, vy: -$r(190, 430), g: 620, vr: $r(-9, 9), life: 1.7 }) }
  }
  /** One part of his gear comes off and is drawn into the dark. */
  strip(slots, id) {
    const gear = { ...this.gear }; for (const s of slots) { delete gear[s]; if (RAGS[s]) gear[s] = RAGS[s] } this.gear = gear; const p = this.pose(), at = { back: p.neck, shoulder: p.sh, head: p.hd, hands: p.hand, waist: p.hip, body: [p.sh[0], p.sh[1] + 12], legs: [p.x, GY - 14] }[slots[0]], [x, y] = this.spot(p, at)
    this.ring('equip'); this.ring('hit'); this.stop = .035; this.jolt(70, -50); this.p({ k: 'gear', id, x, y, x0: x, y0: y, rot: 0, vr: $r(-5, 5), life: .78 }); if (id === 'sh-link' || id === 'ha-link' || id === 'fe-link') this.p({ k: 'gear', id, wait: .05, x: x + 12, y: y + 4, x0: x + 12, y0: y + 4, rot: .4, vr: $r(-5, 5), life: .78 })
    this.many(9, () => this.dart(x, y, $r(-1.2, .5), $r(160, 420), TEAL.slice().reverse())); this.many(4, () => ({ k: 'link', x, y, vx: $r(-120, 220), vy: -$r(120, 320), g: 760, rot: $r(TAU), vr: $r(-12, 12), life: $r(.6, .9) })); this.hold3({ ...this.still, lean: .74 + .02 }); this.c.lean = .4
  }
  maw() { return [this.B.x - 52, GY - 178] }

  step(raw) {
    this.real += raw; const dt = raw * this.rate, was = { ...this.c }; if (this.asks) { const a = this.asks; a.t += raw; if (!a.many && a.t > a.wait) this.tap() }
    super.step(dt); if (this.still && !this.atk) for (const q in REST) this.c[q] = damp(was[q], this.still[q] ?? stand(this)[q], 9, dt)
    for (const t of this.taps) t.t += raw; this.taps = this.taps.filter(t => t.t < .5); if (this.says && (this.says.t += raw) > this.says.secs) this.says = null; if (this.plate2) { this.plate2.t += raw; if (this.plate2.t > this.stays) this.plate2 = null }
    const h = this.hp; h.late = h.boss < h.late ? damp(h.late, h.boss, 3, raw) : h.boss; h.mine = h.me < h.mine ? damp(h.mine, h.me, 3, raw) : h.me; if (this.twin) this.twin.t += raw; if (this.fire) this.fire.t += dt
    for (const p of this.P) if (p.k === 'gear' && !(p.wait > 0)) { const u = EASE.i(clamp(p.t / p.life * 1.05)), [mx, my] = this.maw(); p.x = mix(p.x0, mx, u) - Math.sin(u * Math.PI) * 34; p.y = mix(p.y0, my, u) - Math.sin(u * Math.PI) * 46; p.z = 1 - u * .75 }
    if (this.draw3 && Math.random() < raw * 60) { const [mx, my] = this.maw(), x = this.hx + $r(-26, 26), y = GY - $r(4, 70), v = .36; this.p({ k: 'dart', x, y, vx: (mx - x) / v, vy: (my - y) / v, g: 0, s: $r(1.6, 3), life: v, cols: TEAL.slice().reverse() }) }
    if (this.fire && this.fire.w > .3 && raw) { const f = this.ends(), [x, y] = f.m; if (Math.random() < .8) this.p({ k: 'star', x, y, s: $r(18, 30) * (.7 + this.fire.w * .4), n: 7, life: .09, seed: $r(99), rot: $r(TAU), cols: Math.random() < .5 ? TEAL.slice().reverse() : this.R.blade }); this.many(2, () => this.dart(x, y, $r(TAU), $r(200, 620), Math.random() < .5 ? TEAL.slice().reverse() : this.R.blade)) }
  }
  embers(n, dt) { if (this.realm === 6) super.embers(this.bare ? 0 : n, dt) }
  shimmer(...a) { if (!this.bare) super.shimmer(...a) }
  get dull() { return this.bare || super.dull }

  // ---- drawing
  /** Draws him into a picture of his own, whatever he is doing. */
  hero2(z, as) {
    const f = as || this, c = document.createElement('canvas'), L = 230, U = 300, g = c.getContext('2d'), p = f.pose(); c.width = Math.ceil(L * 2 * z); c.height = Math.ceil((U + 24) * z); g.imageSmoothingQuality = 'high'; g.setTransform(z, 0, 0, z, (L - p.x) * z, (U - GY) * z); const was = f.g; f.g = g; f.outlined(() => f.man(p)); f.g = was; return { c, x: -L, y: GY - U, w: L * 2, h: U + 24, px: 0, J: 0 }
  }
  look(p) { const l = super.look(p); return this.bare ? { ...l, loose: this.lie > .5 ? [22, 14] : [13, 27] } : l }
  /** A camera: what it looks at is .6 of the way down. */
  lens2(g) { const k = this.u, c = this.kick, e = this.eyeAt, z = e.z * (1 + (this.eye.z - 1) * .8), lim = (v, r) => clamp(v, -r, r), y = FEET - 60 * k / this.cv.height; g.setTransform(k, 0, 0, k, this.cv.width / 2, this.cv.height * y); g.translate(lim(c.x, 14), lim(c.y, 12)); g.rotate(lim(c.r, .03)); g.scale(z, z); g.translate(-e.x, -e.y); return z * k }
  world() {
    const g = this.g, R = this.R, S = this.set = paintScene(R, 2.6), E = this.eyeAt, q = (c, par, y = c.y, h = c.h) => { const o = (E.x - 165) * (1 - par) * .5; for (let x = -TW * .72; x < TW; x += TW) g.drawImage(c, x + o / FAR, y, TW + .6, h) }; g.save(); g.fillStyle = blend(R.sky[0], '#05030a', .35); g.fillRect(-600, -900, 1500, 1800); g.translate(165, GY); g.scale(FAR, FAR); g.translate(-165 + (this.realm ? 30 : 0), -GY)
    q(S.sky, 0, -110, HZ + 118); if (this.sun && R.sun) this.orb(S); S.layers.forEach((c, i) => q(c, [.03, .1, .25, .5][i])); g.fillStyle = blend(R.ground, INK, .45); g.fillRect(-700, GY + 40, 1600, 400); S.floor.forEach((c, i) => q(c, [.8, 1, 1.15][i])); { const a = g.createLinearGradient(0, GY + 30, 0, GY + 110), d = blend(R.ground, INK, .55); a.addColorStop(0, d + '00'); a.addColorStop(1, d); g.fillStyle = a; g.fillRect(-700, GY + 30, 1600, 400) } g.restore()
  }
  /** The sun. In the last realm a black disc slides over it, and later the ring of light around that dies too. */
  orb(S) {
    const g = this.g, s = this.sun, wood = this.realm === 0, x = wood ? 190 : 205, y = (wood ? 116 : 92) + (s.low || 0), r = wood ? 30 : 42, disc = (q, f, dx = 0) => { g.fillStyle = f; g.beginPath(); g.arc(x + dx, y, q, 0, TAU); g.fill() }
    g.save(); g.globalAlpha = clamp(s.glow) * (wood ? .5 : 1); const G = r * (6.5 + 3 * clamp(Math.abs(s.moon) / 2)); g.globalCompositeOperation = 'lighter'; g.drawImage(S.glow, x - G, y - G, G * 2, G * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
    if (wood) { disc(r, '#fffbd8'); disc(r * .84, '#ffffff'); g.restore(); return }
    if (s.ring > .01) { const k = r / REALMS[6].sun[2] * mix(.9, 1, s.ring), D = S.D * k; g.globalAlpha = clamp(s.ring * 1.6); g.save(); g.translate(x, y); g.rotate(this.real * .05); g.drawImage(S.sun, -D / 2, -D / 2, D, D); g.restore(); g.globalAlpha = 1 }
    g.beginPath(); g.arc(x, y, r * 1.02, 0, TAU); g.save(); g.clip(); if (s.moon) { disc(r * 1.1, '#ffd96c'); disc(r * .84, '#fff0b0') } disc(r * 1.06, '#050507', -s.moon * r); g.restore(); g.restore()
  }
  /** Where the two beams begin and where they meet. */
  ends() { const f = this.fire, p = this.pose(), l = this.look(p), a = [mix(l.hand[0], l.tip[0], .5) + 4, mix(l.hand[1], l.tip[1], .5)], b = [this.B.x - 84, GY - 97], m = [mix(a[0], b[0], clamp(f.at + Math.sin(f.t * 21) * .012)), mix(a[1], b[1], f.at)]; return { a, b, m } }
  beams() {
    const g = this.g, f = this.fire, { a, b, m } = this.ends(), ray = (p, q, w, cols, seed) => { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy), n = 12; g.save(); g.translate(...p); g.rotate(Math.atan2(dy, dx)); for (const [i, k] of [[0, 1.3], [1, 1], [2, .66], [3, .3]]) { const top = [], low = []; for (let j = 0; j <= n; j++) { const u = j / n, h = w * k * (.5 + .5 * clamp(u * 3) + .28 * u) * (.84 + .32 * hash(seed + i * 9 + j + Math.floor(f.t * 26) * 3)); top.push([u * d, -h]); low.unshift([u * d, h]) } g.fillStyle = cols[i]; g.fill(poly([...top, [d + w * k * .9, 0], ...low], 2)) } g.restore() }
    ray(b, m, 17 * f.w, DARK, 5); ray(a, m, 13 * f.w ** .3 * f.me * clamp(f.w * 3), TEAL, 9)
  }
  bit(p) {
    const g = this.g, u = p.t / p.life; if (p.wait > 0) return
    if (p.k === 'gear') { const c = painting(p.id), t = T[p.id]; if (!c) return; for (const [back, al] of [[.09, .25], [.045, .45], [0, 1]]) { const e = EASE.i(clamp((p.t - back) / p.life * 1.05)), [mx, my] = this.maw(), x = mix(p.x0, mx, e) - Math.sin(e * Math.PI) * 34, y = mix(p.y0, my, e) - Math.sin(e * Math.PI) * 46; if (p.t < back) continue; const i = back ? wash(c, 'source-over', '#3cf0c8') : c, z = (1 - e * .75) * 1.05; g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(p.rot - back * p.vr); g.drawImage(i, -t.w / 2 * z, -t.h / 2 * z, t.w * z, t.h * z); g.restore() } return }
    if (p.k === 'piece') { const c = painting(p.id); if (!c) return; const k = c.width / 500, [u0, u1, i] = p.cut; g.save(); g.globalAlpha = clamp((1 - u) * 5); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(p.sc, p.sc); const mid = (i + .5) / 6 * p.L; g.beginPath(); g.moveTo(u0 * p.L - mid, -120); g.lineTo(u1 * p.L - mid + (i % 2 ? 26 : -18), -120); g.lineTo(u1 * p.L - mid + (i % 2 ? -20 : 24), 120); g.lineTo(u0 * p.L - mid, 120); g.clip(); g.translate(-mid, 0); g.rotate(-p.r); g.translate(-p.a[0], -p.a[1]); g.drawImage(c, 0, 0, c.width / k, c.height / k); g.restore(); return }
    if (p.k === 'link') { g.save(); g.globalAlpha = clamp((1 - u) * 4); g.translate(p.x, p.y); g.rotate(p.rot); for (const [w, c] of [[5.5, INK], [2.8, '#18bfae']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.roundRect(-5.5, -3.4, 11, 6.8, 3.2); g.stroke() } g.restore(); return }
    if (p.k === 'smoke2') { g.save(); g.globalAlpha = clamp((1 - u) * 2); g.translate(p.x, p.y); const s = p.s * (1 - u * .5); g.fillStyle = '#12081f'; for (const [a, b, r] of [[0, 0, 1], [.7, .2, .6], [-.7, .3, .66]]) { g.beginPath(); g.arc(a * s, b * s, r * s, 0, TAU); g.fill() } g.restore(); return }
    super.bit(p)
  }
  /** What took his shape: him in everything he had, black, with eyes of gold. */
  double(z) {
    const g = this.g, w = this.twin; if (!this.twinPic) { const f = new Poser(), gear = { ...KITS.melee.gear }; Object.assign(f, { hero: this.hero, gear, tier: 1, realm: 6, hx: 0, pace: 0, run: 0, low: 1, t: 2, blink: 1, fierce: 1 }); f.c = stand(f); f.hang(); for (let i = 0; i < 50; i++) f.swing(0); const s = this.hero2(Math.max(z, 6), f), p = f.pose(); this.twinPic = { ...s, black: wash(s.c, 'source-over', '#0a0614'), rim: wash(s.c, 'source-over', '#ffb02e'), eye: f.spot(p, p.hd) } }
    const s = this.twinPic, al = clamp(w.in * 1.4 - .4), k = 1.25, n = w.x; g.globalAlpha = al * .9; this.stamp('glow', '#8a4be0', n, GY - 70, 400); this.stamp('glow', '#ffb02e', n + 6, GY - 76, 230); g.globalAlpha = 1; g.save(); g.translate(n, GY); g.scale(-k, k); g.translate(0, -GY); g.globalAlpha = al; g.drawImage(s.rim, s.x - 1.3, s.y - .8, s.w, s.h); g.drawImage(s.black, s.x, s.y, s.w, s.h); g.restore()
  }
  /** Two half moons under a brow that leans in. They are the last thing to go. */
  eyes() {
    const w = this.twin, s = this.twinPic; if (!w || !s) return; const g = this.g, k = 1.25, al = clamp(w.in * 2 - 1); g.save(); g.globalAlpha = al * (w.out ? 1 - this.black : 1); g.translate(w.x, GY); g.scale(-k, k); g.translate(0, -GY); const [x, y] = s.eye
    for (const [dx, q] of [[1.5, 1], [13.5, -1]]) { g.save(); g.translate(x + dx, y + 6.5); g.scale(q, 1); for (const [c, r] of [['#ffb02e', 5], ['#fff6c8', 3.2]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-r, -r * .7); g.lineTo(r, r * .2); g.quadraticCurveTo(0, r * 1.05, -r, -r * .7); g.fill() } g.restore() } g.restore()
  }
  scene() {
    const g = this.g, B = this.B, k = this.lensK, stark = this.stark, big = f => { g.fillStyle = f; g.fillRect(-700, -900, 1700, 1900) }, s = this.shot0 = this.hero2(Math.min(9, k)), hx = this.hx + this.c.ox
    if (stark) { big(stark === 1 ? INK : TEAL[2]); const [x, y] = this.mark2; this.bit({ k: 'lines', x, y, s: 60, t: this.frame0, life: 9, seed: 3, cols: stark === 1 ? [...TEAL].reverse() : [INK, INK, INK, INK] }); this.boss(); const c = wash(s.c, 'source-over', stark === 1 ? '#ffffff' : INK); g.drawImage(c, s.x + hx, s.y, s.w, s.h); this.bit({ k: 'star', x, y, s: 74, n: 9, t: .1, life: .5, seed: 5, rot: .4, cols: stark === 1 ? ['#ffffff', ...TEAL.slice(1)] : ['#ffffff', '#ffffff', INK, INK] }); return }
    this.world(); const dark = clamp((this.realm ? .14 : 0) + Math.max(this.dim, this.gloom) + this.B.lit * 2); if (dark) big(`rgba(6,3,14,${Math.min(.86, dark)})`); if (this.night > 0) big(`rgba(46,22,66,${this.night * .5})`)
    const P = this.P, back = ['smoke', 'crest', 'glow'], under = ['amb', 'crack', 'lines', 'circle', ...back]; for (const q of P) if (q.k === 'crack' || q.k === 'circle') this.bit(q)
    if (!B.gone) this.shadow(B.x + 4, 58 * 1.6 * clamp(1 - B.z / 700, .25)); this.shadow(hx - this.lie * 26, 27 * (1 + this.c.jy / 170) * (1 + this.lie * .7)); if (this.twin) this.shadow(this.twin.x, 36 * this.twin.in); this.motes(); for (const q of P) if (q.k === 'lines') this.bit(q)
    if (!B.gone && !(this.twin?.in >= 1)) { const t = this.twin?.in || 0; g.save(); if (t) { g.globalAlpha = 1; g.translate(mix(B.x, this.twin.x, t), GY); g.scale(1 - t * .45, 1 - t * .45); g.translate(-B.x, -GY) } this.fade3 = 1 - clamp(t * 1.6 - .6); this.boss(t); g.restore() }
    if (this.twin) this.double(k)
    for (const o of this.ghosts) { g.globalAlpha = .5 * (1 - o.t / .2); g.drawImage(o.c, o.x, o.y, o.w, o.h) } g.globalAlpha = 1; for (const a of this.arcs) if (a.f < 1) this.arc(a); if (!this.bare && !this.lie && this.realm) this.glory(3, this.c.jy)
    g.save(); g.translate(0, -this.hz); if (this.lie > 0) { const u = this.lie; g.translate(hx - 8 * u, GY - 20 * u); g.rotate(-Math.PI / 2 * u); g.translate(-hx, -GY) } g.drawImage(s.c, s.x + hx, s.y, s.w, s.h); if (this.sil2) { const b = wash(s.c, 'source-over', '#0b1420'); g.globalAlpha = this.sil2; g.drawImage(b, s.x + hx, s.y, s.w, s.h); b.width = 0 } g.restore()
    if (['chop', 'rise', 'slam', 'wave'].includes(this.atk?.n)) this.ribbon(); for (const a of this.arcs) if (a.f === 1) this.arc(a); if (this.fire) this.beams(); for (const l of [back, null]) for (const q of P) if (l ? l.includes(q.k) : !under.includes(q.k)) this.bit(q)
    if (this.shade > 0) big(`rgba(4,2,10,${this.shade})`); this.eyes()
  }
  /** The same as in a duel, and in one flat black while it turns into him. */
  boss(turning) { if (!turning) return super.boss(); const l = this.sized(), n = `boss6-${this.B.pose}`, t = T[n], s = this.bulk, g = this.g; if (!l) return; const c = l[n], w = this.flatly(n, '#0a0614'); g.save(); g.translate(this.B.x, GY + 3); g.globalAlpha = this.fade3; g.drawImage(c, t.x * s, t.y * s, t.w * s, t.h * s); g.globalAlpha = this.fade3 * clamp(turning * 3); g.drawImage(w, t.x * s, t.y * s, t.w * s, t.h * s); g.restore() }
  draw() {
    const g = this.g = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, q = W / 390; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; this.lensK = this.lens2(g); this.scene()
    this.lens2(g); { const right = this.eyeAt.x + VIEW / 2 / this.eyeAt.z; for (const o of this.F) o.x = Math.min(o.x, right - 34 - o.n.length * (o.crit ? 11 : 8)) } this.numbers(g, (s, x, y, z, col) => this.word2(g, s, x, y, z, col), 1.25); g.setTransform(q, 0, 0, q, 0, 0); g.globalAlpha = 1; this.glass(g, 390, H / q)
  }
  word2(g, s, x, y, z, col, line = '#150d1a') { g.font = `400 ${z}px "Lilita One",Figtree,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = line; g.lineWidth = z * .26; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y) }
  /** Everything that lies on the glass: bars, words, the finger. In points of a phone 390 wide. */
  glass(g, W, H) {
    const cover = (c, a) => { if (a > 0) { g.globalAlpha = clamp(a); g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } }, blade = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - h * .6, y + h); g.lineTo(x + h * .6, y + h); g.fill() }, h = this.hp
    cover('#fff', this.flash2 * .8); cover('#04020a', this.black)
    if (h.on > 0) { g.save(); g.globalAlpha = h.on; g.translate(0, (1 - h.on) * -40); this.word2(g, 'Your Shadow', W / 2, 62, 21, '#fff'); const bar = (y, hh, u, late, a, b, w) => { const x = (W - w) / 2; blade(x - 5, y - 4, w + 10, hh + 8, INK); blade(x, y, w, hh, '#2a1d38'); if (late > .002) blade(x, y, w * late, hh, '#fff'); if (u > .002) { blade(x, y, w * u, hh, a); blade(x + 2, y, Math.max(0, w * u - 5), hh * .4, b) } }; bar(74, 15, h.boss, h.late, '#d8283c', '#ff7d86', 300); bar(101, 8, h.me, h.mine, '#18bfae', '#8ff7e6', 200); g.restore() }
    if (this.plate2) { const t = this.plate2.t, a = clamp(t * 6) * clamp((this.stays - t) * 4), z = mix(1.8, 1, EASE.s(clamp(t / .2))); g.save(); g.globalAlpha = a; g.translate(W / 2, H * .83); blade(-190, -44, 380, 80, 'rgba(11,8,16,.82)'); g.fillStyle = GOLD; g.fillRect(-172, -44, 344, 2); g.fillRect(-142, 34, 284, 2); g.scale(z, z); this.word2(g, 'YOUR SHADOW', 0, 4, 38, GOLD); this.word2(g, 'The last boss', 0, 26, 15, '#fff'); g.restore() }
    if (this.button > 0) { g.save(); g.globalAlpha = this.button; const y = H * .88; g.beginPath(); const cut = (x, yy, w, hh, c) => { g.moveTo(x + c, yy); g.lineTo(x + w - c, yy); g.lineTo(x + w, yy + c); g.lineTo(x + w, yy + hh - c); g.lineTo(x + w - c, yy + hh); g.lineTo(x + c, yy + hh); g.lineTo(x, yy + hh - c); g.lineTo(x, yy + c); g.closePath() }; cut(51, y - 31, 288, 62, 12); g.fillStyle = INK; g.fill(); g.beginPath(); cut(55, y - 27, 280, 54, 10); g.fillStyle = '#d8921f'; g.fill(); g.beginPath(); cut(55, y - 27, 280, 47, 10); g.fillStyle = GOLD; g.fill(); g.font = '400 23px "Lilita One"'; g.textAlign = 'center'; g.fillStyle = '#2a1605'; g.fillText('Create your hero', W / 2, y + 5); g.restore() }
    if (this.says) { const s = this.says, a = clamp(s.t * 4) * clamp((s.secs - s.t) * 3), z = 29, words = s.text.split(' '), lines = [s.text]; g.font = `400 ${z}px "Lilita One"`; const long = l => g.measureText(l).width; if (long(s.text) > W - 64) { const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).sort((p, q) => Math.max(...p.map(long)) - Math.max(...q.map(long))); lines.splice(0, 1, ...cuts[0]) } const y = s.mid ? H * .48 : H * this.line; g.globalAlpha = a; lines.forEach((l, i) => this.word2(g, l, W / 2, y + (i - (lines.length - 1) / 2) * z * 1.2 + (1 - EASE.s(clamp(s.t * 3))) * 14, z, s.gold ? GOLD : '#fff')); g.globalAlpha = 1 }
    if (this.asks) { const a = this.asks, b = clamp(a.t * 9), pulse = (a.t * (a.many ? 4 : 1.7)) % 1, y = H * .865; g.save(); g.translate(W / 2, y); g.globalAlpha = b; for (const [r, w, c] of [[44, 9, INK], [44, 5, GOLD]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke() } g.globalAlpha = b * (1 - pulse); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 44 + pulse * 34, 0, TAU); g.stroke(); g.globalAlpha = b; this.word2(g, a.many ? 'TAP!' : 'TAP', 0, 9, 27, '#fff'); g.restore() }
    for (const t of this.taps) { const u = t.t / .5; g.save(); g.translate(t.x * W, t.y * H); g.globalAlpha = .55 * (1 - u); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 24 + u * 16, 0, TAU); g.fill(); g.globalAlpha = 1 - u; g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore() }
    if (this.real > 1 && !this.over && !this.white) { g.globalAlpha = .7; g.font = '600 15px "Figtree Variable",sans-serif'; g.textAlign = 'right'; g.lineWidth = 3; g.strokeStyle = INK; g.strokeText('Skip', W - 20, 32); g.fillStyle = '#fff'; g.fillText('Skip', W - 20, 32); g.globalAlpha = 1 }
    cover('#fffbe0', this.white || 0)
  }
}
export const heroOf = race => figure(race, KITS.melee.gear)
