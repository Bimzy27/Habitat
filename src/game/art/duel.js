import { TAU, H, GY, $r, mix, clamp, damp, hash, EASE, blend } from './util.js'
import { poly } from './brush.js'
import { MOVES } from './moves.js'
import { Fight } from './fight.js'
import { duelPieces, painting, wash } from './painted.js'
import { settle, stand } from './poses.js'
import { champion } from './champion.js'
import { REEL } from './reel.js'
import T from './pieces.json'
/* The fight at the end of a dungeon, seen up close: the hero and the boss of the week swing at each other and their weapons meet in the middle.
   What a run is worth was decided by the rules before this begins (rules/dungeon.ts). Here it is only told, one act for each blow, and say()
   passes on the moment a blow lands, so the page counts along. Everything runs on one clock (now) that a hard hit stops for a moment,
   with two lists beside it: cues, what happens when, and tweens, what moves where. */
const POSES = 24, READY = 4, STRIKE = 5, WIND = 6, SWING = 7, THROUGH = 8, HIT = 9, BEATEN = 10, ROAR = 11
const LAUNCH = 900 // how fast things fall
/** When a move does its harm, in seconds. */
const lands = n => (MOVES[n].ev.filter(e => ['hit', 'quake'].includes(e[1])).pop()?.[0] ?? .5) * MOVES[n].dur
/** What each stance does. The first is the chain that always works, because its pictures come first. */
const ACTS = ['clash', 'rise', 'leap', 'lock', 'arrows', 'spin', 'clash2', 'dash', 'comet', 'lock']
const NEEDS = { clash: 'chop', clash2: 'sweep', rise: 'rise', leap: 'slam', lock: 'back', spin: 'spin', dash: 'dash', finale: 'wave', arrows: 'volley', comet: 'comet' }
const ARM = { arrows: 'ranged', comet: 'magic' }
const BACK = new Set(['smoke', 'crest', 'glow']), UNDER = new Set(['amb', 'crack', 'lines', 'circle', ...BACK]) // what is drawn behind the sparks, and what comes before those
const EV = new Set(['arc', 'flat', 'scrape', 'charge']) // what moves may still do on their own

export class Duel extends Fight {
  constructor(cv, o) {
    super(cv, { ...o, app: true }); this.E = []; this.P = []; this.word = null; this.card = 0; this.now = 0; this.cues = []; this.tweens = []; this.kick = { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 }; this.eye = { z: 1, x: .5 }; this.dim = 0
    this.B = { x: 0, z: 0, vz: 0, pose: READY, q: 0, vq: 0, r: 0, lit: 0, tremble: 0, was: null, mix: 0, up: true }; this.arm = 'melee'; if (this.kits) Object.assign(this, this.suit(this.kits)); this.c = stand(this); this.places(); this.B.x = this.right; this.hx = this.left
  }
  /** How large the boss is beside the hero. */
  get bulk() { return 1.3 }
  spawn() { /* nobody but the boss comes here */ }
  /** Closer than on the stage: both of them fill the picture, on any phone. */
  get close() { return clamp((this.V || 360) / 372, .8, 1.16) }
  resize() { const on = super.resize(); this.k = this.u * this.close; this.W = this.V / this.close; if (this.B) this.places(); if (on) this.art = null; return on }
  near() { this.g.translate(0, GY * (1 - this.close)); this.g.scale(this.close, this.close) }
  /** Where they stand, and where they meet. */
  places() { const mid = this.W / 2, half = Math.min(110, this.W / 2 - 80); this.left = mid - half - 6 + (half < 110 ? 12 : 0); this.right = mid + half - 6; this.mid = mid - 14 }
  dispose() { super.dispose(); this.cues = []; this.tweens = []; for (const l of [this.art, this.pale]) if (l) for (const c of Object.values(l)) c.width = c.height = 0; this.art = this.pale = null }

  // ---- the clock
  cue(wait, fn) { this.cues.push({ at: this.now + wait, fn }) }
  to(o, what, secs, ease = 'o', wait = 0) { this.tweens.push({ o, what, secs, ease, t: -wait }) }
  advance(dt) {
    this.now += dt; const due = this.cues.filter(c => c.at <= this.now).sort((a, b) => a.at - b.at); if (due.length) { this.cues = this.cues.filter(c => c.at > this.now); for (const c of due) c.fn() }
    for (const w of this.tweens) { const was = w.t; w.t += dt; if (w.t < 0) continue; if (was < 0 || !w.from) { w.from = {}; for (const k in w.what) w.from[k] = w.o[k]; for (const v of this.tweens) if (v !== w && v.from && v.o === w.o) for (const k in w.what) delete v.what[k] } const u = EASE[w.ease](clamp(w.t / w.secs)); for (const k in w.what) w.o[k] = mix(w.from[k], w.what[k], u) } this.tweens = this.tweens.filter(w => w.t < w.secs)
  }

  // ---- the two of them
  /** The boss takes another pose, with a little spring in it. */
  strikePose(pose, push = 0) { const b = this.B; if (b.pose === pose) return; b.was = b.pose; b.mix = 1; b.pose = pose; b.vq += push }
  swing(n, rate = 1) { this.atk = { n, m: MOVES[n], t: 0, from: { ...stand(this), rot: 0 }, ei: new Set(), after: 'idle', rate } ; this.pace = 0; this.was = false }
  /** How far in front of him his weapon is when this move lands, and how high. */
  tipOf(n) { const keep = [this.c, this.atk, this.pace, this.hx], m = MOVES[n], t = lands(n) / m.dur; this.atk = { n, m, t, from: { ...stand(this), rot: 0 } }; this.pace = 0; this.hx = 0; this.c = this.keys(this.atk, t); const s = this.look(this.pose()), at = [...s.tip]; [this.c, this.atk, this.pace, this.hx] = keep; return at }
  /** How far the boss reaches to his left in this pose. */
  span(pose) { return -(this.shape(pose)?.x ?? -50) * this.bulk }
  /** Where a pose of the other one belongs. A rival (o.champ: { race, gear }) has no paintings of his own, champion.js puts them together. */
  shape(pose) { return this.champ ? this.sized() && this.geo[pose] : T[`boss${this.realm}-${pose}`] }
  wear(stance) { if (!this.kits?.[stance] || stance === this.arm) return; this.arm = stance; Object.assign(this, this.suit(this.kits)); const x = this.hx, y = GY - 54, c = this.fx[2]; this.ring('equip'); this.p({ k: 'crest', x, y, s: 62, life: .3, cols: this.fx }); this.many(10, () => this.dart(x, y, $r(TAU), $r(160, 420), c)) }

  // ---- acts: each returns how long it takes. The blow lands inside.
  /** Both wind up, both swing, and the weapons meet. */
  clash(blow, n = 'chop', o = {}) {
    const B = this.B, hit = lands(n), T0 = Math.max(.36, hit + .06), [dx, dy] = this.tipOf(n), x = this.mid + $r(-8, 8), y = clamp(dy, GY - 92, GY - 48), to = x - clamp(dx, 34, 82) * .86, bx = Math.min(this.W - 46, x + this.span(STRIKE) * .84)
    this.strikePose(WIND, 1.6); this.to(B, { x: this.right + 6 }, .2); this.to(this, { hx: this.left - 8 }, .14); this.cue(T0 - hit, () => this.swing(n))
    this.cue(T0 - .15, () => { this.strikePose(SWING, 1.4); this.to(this, { hx: to }, .15, 'i'); this.rushing = .16; this.puffs(this.hx - 8, 4, -1) }); this.to(B, { x: bx }, .17, 'i', T0 - .17); this.cue(T0 - .05, () => { this.strikePose(STRIKE, -2); this.sweepOf(bx) })
    if (o.lock) { // neither gives way for a moment
      this.cue(T0, () => { this.meet(x, y, .7); this.hold = o.lock; B.tremble = 1; this.ring('parry'); for (let i = 0; i < o.lock / .045; i++) this.cue(i * .045, () => { this.grind(x, y); this.jolt(-$r(10, 30), $r(-26, 26)) }); this.to(this.eye, { z: 1.13 }, o.lock) }); this.cue(T0 + o.lock, () => { B.tremble = 0; this.land(blow, x, y); this.throwBack(blow.top ? 1.4 : 1.1) }); return T0 + o.lock + .5
    }
    this.cue(T0, () => { this.land(blow, x, y); this.throwBack(blow.top ? 1.3 : 1, o.up) }); return T0 + (o.up ? .62 : .46)
  }
  rise(b) { return this.clash(b, 'rise', { up: 1 }) }
  clash2(b) { return this.clash(b, 'sweep') }
  lock(b) { return this.clash(b, 'back', { lock: .36 }) }
  /** The boss smashes the ground where he stood. He is already in the air, and comes down on its head. */
  leap(blow) {
    const B = this.B, m = MOVES.slam, rate = .92, start = .12, T0 = start + m.ev[1][0] * m.dur / rate, bx = this.mid + 58, [dx] = this.tipOf('slam')
    this.strikePose(WIND, 1.6); this.to(B, { x: this.right + 8 }, .16); this.cue(start, () => { this.swing('slam', rate); this.puffs(this.hx, 6) }); this.cue(.2, () => this.strikePose(SWING, 1.2)); this.to(B, { x: bx }, .12, 'i', .2)
    this.cue(.3, () => { this.strikePose(THROUGH, -2.6); const x = bx - this.span(THROUGH) * .86; this.sweepOf(B.x); this.ring('slam'); this.stop = .03; this.crash(x, this.R.blade, .8); this.jolt(0, 210) })
    this.to(this, { hx: bx - 26 - dx * .72 }, T0 - .22, 'w', .2); this.cue(T0, () => { this.land(blow, B.x - 24, GY - 66, { down: 1 }); this.crash(B.x - 26, this.fx, 1); this.cue(.12, () => { this.strikePose(HIT, 2.4); this.throwBack(.8) }) }); return T0 + .56
  }
  /** Round and round: two blows it can parry, and one it cannot. */
  spin(blow) {
    const B = this.B, m = MOVES.spin, ev = [.24, .42, .6].map(t => t * m.dur), T0 = .22, y = GY - 52, x = this.mid + 6, bx = Math.min(this.W - 46, x + this.span(STRIKE) * .8)
    this.strikePose(WIND, 1.4); this.to(this, { hx: x - 58 }, T0 + ev[0] - .1, 'w', .1); this.cue(T0, () => { this.swing('spin'); this.rushing = .3 }); this.to(B, { x: bx }, .16, 'i', T0 + ev[0] - .16); this.cue(T0 + ev[0] - .06, () => this.strikePose(STRIKE, -1.6))
    for (const i of [0, 1]) this.cue(T0 + ev[i], () => { this.meet(x + $r(-4, 6), y - i * 16, .62); this.ring('parry'); this.stop = .035; this.jolt(60, i ? -30 : 30); this.to(B, { x: B.x + 9 }, .1); this.to(this, { hx: this.hx + 9 }, .1) })
    this.cue(T0 + ev[2], () => { this.land(blow, B.x - 34, y); this.throwBack(1.15) }); return T0 + ev[2] + .48
  }
  /** Straight through it, faster than the eye. The cuts show a moment later. */
  dash(blow) {
    const B = this.B, m = MOVES.dash, T0 = .16 + .56 * m.dur, y = GY - 62
    this.strikePose(WIND, 1.2); this.cue(.1, () => { this.swing('dash'); this.puffs(this.hx, 5, -1) }); this.to(this, { hx: B.x - 112 }, .1, 'i', .1 + .24 * m.dur); this.cue(.1 + .28 * m.dur, () => { this.rushing = .22; this.ring('swing'); this.p({ k: 'slash', x: this.mid + 26, y: y + 6, rot: 0, s: 330, w: 15, life: .22, cols: this.fx }); this.dim = .45; this.to(this, { dim: 0 }, .4, 'l', .14) })
    this.cue(T0 - .06, () => { for (let i = 0; i < 6; i++) this.p({ k: 'slash', x: B.x - 6 + $r(-22, 22), y: y + $r(-34, 26), rot: [-.7, .6, -.2, .95, -1.1, .15][i] + $r(-.1, .1), s: $r(130, 210), w: $r(6, 11), life: .24, wait: i * .022, cols: this.fx }); B.tremble = .7 })
    this.cue(T0 + .06, () => { B.tremble = 0; this.land(blow, B.x - 12, y); this.throwBack(1.1) }); return T0 + .58
  }
  /** Three arrows. It bats two of them away. */
  arrows(blow) {
    const m = MOVES.volley, B = this.B, T0 = .14, fly = .16; this.wear('ranged'); this.strikePose(READY, 1); this.to(this, { hx: this.left - 16 }, .16); this.to(B, { x: this.right }, .2); this.cue(T0, () => this.swing('volley')); const y = GY - 58
    for (const [i, t] of [.21, .45, .69].entries()) this.cue(T0 + t * m.dur, () => { const [x, y0] = this.tipAt(), goal = B.x - (i < 2 ? this.span(STRIKE) * .7 : 20); this.ring('bow'); this.p({ k: 'crest', x: x + 6, y: y0, s: 26, life: .18, cols: this.fx }); this.p({ k: 'bolt', x, y: y0, vx: (goal - x) / fly, vy: (y - y0) / fly, life: fly, s: i < 2 ? 1 : 1.7, cols: this.fx }) })
    for (const i of [0, 1]) { const at = T0 + [.21, .45][i] * m.dur + fly; this.cue(at - .07, () => this.strikePose(i ? STRIKE : SWING, 1.5)); this.cue(at, () => { this.meet(B.x - this.span(STRIKE) * .7, y - i * 14, .5); this.ring('block'); this.jolt(50, 0) }) }
    this.cue(T0 + .69 * m.dur + fly, () => { this.land(blow, B.x - 22, y); this.throwBack(.9) }); return T0 + .69 * m.dur + fly + .5
  }
  /** A star falls on it. */
  comet(blow) {
    const m = MOVES.comet, B = this.B, T0 = .08, at = T0 + .56 * m.dur, fly = .2; this.wear('magic'); this.strikePose(READY, 1); this.to(this, { hx: this.left - 12 }, .16); this.to(B, { x: this.right }, .2); this.cue(T0, () => { this.swing('comet'); this.ring('cast') }); this.to(this, { dim: .4 }, .3)
    this.cue(at - .26, () => this.strikePose(WIND, 1)); this.cue(at, () => { this.ring('bolt'); const x = B.x - 14; this.p({ k: 'bolt', x: x - 150, y: GY - 330, vx: 150 / fly, vy: 270 / fly, life: fly, s: 4.4, star: 1, cols: this.fx }) })
    this.cue(at + fly, () => { this.dim = 0; this.land(blow, B.x - 14, GY - 60, { down: 1 }); this.crash(B.x - 14, this.fx, 1.25); this.throwBack(1.1) }); return at + fly + .56
  }
  /** The last blow. It gets dark, they both gather everything they have, and only one is left standing. */
  finale(blow) {
    const B = this.B, n = 'wave', rate = .62, m = MOVES[n], hit = lands(n) / rate, T0 = .5 + hit, [dx, dy] = this.tipOf(n), x = this.mid, y = clamp(dy, GY - 90, GY - 48), bx = Math.min(this.W - 46, x + this.span(STRIKE) * .84)
    this.wear('melee'); this.to(this, { hx: this.left - 4, dim: .72 }, .35); this.to(B, { x: this.right + 12 }, .3); this.strikePose(ROAR, 1.6); this.roar(.7); this.to(this.eye, { z: 1.12 }, T0 - .1, 'w')
    for (let i = 0; i < 16; i++) this.cue(.12 + i * .045, () => { this.gather(this.hx + 6, GY - 60, this.fx); this.gather(B.x - 10, GY - 74, this.R.blade) }); this.cue(.5, () => this.swing(n, rate)); this.cue(T0 - .4, () => this.strikePose(WIND, 1.6))
    this.cue(T0 - .17, () => { this.strikePose(SWING, 1.6); this.rushing = .2; this.puffs(this.hx, 8, -1); this.ring('swing') }); this.to(this, { hx: x - clamp(dx, 34, 82) * .86 }, .17, 'i', T0 - .17); this.to(B, { x: bx }, .17, 'i', T0 - .17); this.cue(T0 - .05, () => this.strikePose(STRIKE, -2))
    this.cue(T0, () => {
      this.frame0 = .15; this.stop = .2; this.ring('crit'); this.ring('slam'); this.slowly = .34; this.slow = .62; this.mark2 = [x, y]
      this.cue(.004, () => { this.dim = 0; this.land(blow, x, y, { last: 1 }); this.strikePose(HIT, 3); B.vz = 330; this.to(B, { x: this.right + 4, r: .16 }, .62); this.to(this.eye, { z: 1 }, .5)
        for (const [r, s, w] of [[-.72, 420, 26], [.72, 420, 26], [0, 520, 12]]) this.p({ k: 'slash', x, y, rot: r, s, w, life: .42, cols: r ? this.fx : this.R.blade }) })
      this.thud = () => { B.r = 0; this.strikePose(BEATEN, -3.4); this.ring('fell'); this.ring('land'); this.crash(B.x - 6, this.R.blade, 1.1); this.jolt(0, 260); this.to(this, { hx: this.left + 14 }, .5, 'o', .1); this.cue(.55, () => { this.cheer(); this.many(26, () => ({ k: 'twinkle', x: B.x + $r(-60, 60), y: GY - $r(5, 90), c: this.R.blade[2], vy: -$r(20, 90), s: $r(6, 15), life: $r(.6, 1.3), rot: $r(-.4, .4) })) }); this.cue(.95, () => { this.over = true; this.tell('over') }) }
    }); return 9
  }

  // ---- what a blow does
  /** It landed: the light, the number, and a word to the page. */
  land(blow, x, y, o = {}) {
    const B = this.B, big = blow.top || o.last, R = o.last ? 178 : big ? 132 : 96; this.meet(x, y, R / 96, 1); B.lit = big ? .13 : .09; if (!o.last) { this.strikePose(o.down ? THROUGH : HIT, o.down ? -4 : 2.6); this.stop = big ? .13 : .085; this.ring(big ? 'crit' : 'thump'); this.ring(o.down ? 'slam' : 'hit') } this.jolt(big ? 330 : 190, o.down ? 170 : -60, big ? 1.6 : .8)
    this.eye.z = Math.max(this.eye.z, big ? 1.1 : 1.05); this.to(this.eye, { z: 1 }, .34); const num = { x: x + 26, y: y - 34, vx: $r(16, 44), vy: big ? -165 : -130, a: $r(-.1, .1), t: 0, n: blow.text, crit: big, tag: big, slow: o.last ? .55 : 1 }; this.F = this.F.filter(f => f.t < .3); this.F.push(num); this.tell('blow ' + blow.i)
  }
  /** It flies back, he slides back, and both are ready for more. */
  throwBack(f = 1, up) {
    const B = this.B; if (up) B.vz = 300; this.to(B, { x: Math.min(this.W - 50, this.right + 14 * f) }, .3); B.r = .05 * f; this.to(B, { r: 0 }, .3, 'w', .06); this.puffs(B.x + 10, 5, 1); this.to(this, { hx: this.left }, .32, 'o', .06); this.cue(.1, () => this.puffs(this.hx, 4, 1)); this.cue(up ? .5 : .3, () => { if (this.B.pose === HIT) this.strikePose(READY, 1.2) })
  }
  /** Two weapons meet: a star with knife-sharp points, rings, darts of light and pieces of whatever the boss is made of. f: how hard. */
  meet(x, y, f = 1, full) {
    const A = this.fx, C = this.R.blade; this.p({ k: 'glow', x, y, c: A[2], s: 260 * f, life: .3 }); this.p({ k: 'star', x, y, s: 82 * f, n: full ? 11 : 7, life: full ? .34 : .2, seed: $r(99), rot: $r(TAU), cols: A }); this.p({ k: 'crest', x, y, s: 104 * f, life: .32, cols: C })
    this.many(Math.round((full ? 20 : 9) * Math.min(1.5, f)), () => { const a = $r(TAU); return this.dart(x, y, a, $r(260, 760) * Math.sqrt(f), Math.random() < .5 ? A : C) }); if (!full) return
    this.p({ k: 'lines', x, y, s: 74 * f, life: .16 + .05 * f, seed: $r(99), cols: A }); if (f > 1.2) this.p({ k: 'crest', x, y, s: 150 * f, life: .36, cols: A, wait: .04 }); this.many(Math.round(9 * f), () => ({ k: 'chunk', wait: .05, x: x + $r(-12, 12), y: y + $r(-14, 14), cols: C, vx: $r(-260, 380) * f, vy: $r(-460, -90), g: LAUNCH, s: $r(4, 9), rot: $r(TAU), vr: $r(-13, 13), life: $r(.5, .95) }))
    this.many(Math.round(10 * f), () => ({ k: 'twinkle', x: x + $r(-24, 24) * f, y: y + $r(-24, 24) * f, c: Math.random() < .6 ? A[2] : '#ffffff', vx: $r(-320, 420), vy: $r(-380, 160), d: 4.6, s: $r(8, 20), life: $r(.35, .8), rot: $r(-.4, .4) })); this.many(5, i => ({ k: 'smoke', x: x + $r(-30, 30), y: y + $r(-20, 24), vx: $r(-120, 120), vy: $r(-90, 20), d: 3, s: $r(12, 22) * f, life: $r(.3, .5), rot: $r(TAU) }))
  }
  dart(x, y, a, v, c) { return { k: 'dart', x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, d: 2.6, s: $r(2.2, 4.6), life: $r(.22, .5), cols: Array.isArray(c) ? c : [c, c, c, c] } }
  /** Sparks while they push against each other. */
  grind(x, y) { this.p({ k: 'star', x: x + $r(-3, 3), y: y + $r(-3, 3), s: $r(26, 44), n: 6, life: .09, seed: $r(99), rot: $r(TAU), cols: this.fx }); this.many(5, () => this.dart(x, y, $r(-2.9, -.2), $r(240, 620), Math.random() < .5 ? this.fx : this.R.blade)); this.ring('hit') }
  /** Something heavy hits the ground. */
  crash(x, cols, f = 1) {
    this.p({ k: 'crack', x, y: GY + 3, s: 70 * f, life: 1.1, seed: $r(99), cols }); this.p({ k: 'crest', x, y: GY, s: 170 * f, flat: .2, life: .42, cols }); this.p({ k: 'glow', x, y: GY - 8, c: cols[2], s: 200 * f, life: .35 }); this.many(Math.round(9 * f), i => ({ k: 'smoke', x: x + $r(-26, 26), y: GY - $r(0, 8), vx: (i % 2 ? 1 : -1) * $r(70, 300) * f, vy: -$r(8, 80), d: 3.4, s: $r(11, 21) * f, life: $r(.4, .75), rot: $r(TAU) }))
    this.many(Math.round(10 * f), () => ({ k: 'chunk', x: x + $r(-24, 24), y: GY - 3, cols: Math.random() < .65 ? [this.R.face, this.R.face, this.R.turf, this.R.body] : cols, vx: $r(-240, 240), vy: -$r(190, 520) * f, g: LAUNCH + 200, s: $r(4, 10) * f, rot: $r(TAU), vr: $r(-12, 12), life: $r(.55, 1) }))
  }
  puffs(x, n, way = 0) { this.many(n, () => ({ k: 'smoke', x: x + $r(-10, 10), y: GY - $r(0, 5), vx: way ? way * -$r(-20, 60) + way * $r(30, 130) : $r(-110, 110), vy: -$r(5, 46), d: 3, s: $r(6, 12), life: $r(.25, .5), rot: $r(TAU) })) }
  /** Light is drawn in from all around. */
  gather(x, y, cols) { for (let i = 0; i < 2; i++) { const a = $r(TAU), d = $r(70, 130), v = d / .26; this.p({ k: 'dart', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * v, vy: -Math.sin(a) * v, g: 0, s: $r(2.4, 4.2), life: .24, cols }) } if (Math.random() < .3) this.p({ k: 'glow', x, y, c: cols[2], s: $r(110, 190), life: .25 }) }
  /** The path of its weapon, from over its head down to his side. */
  sweepOf(x) { const r = this.span(STRIKE) * .9 + 38; this.arcs.push({ x: x + 14, y: GY - 62, a0: -1.15, a1: -3.75, r, f: 1, t: 0, life: .26, cols: this.R.blade })  }
  roar(f = 1) { this.ring(this.champ ? 'equip' : 'roar-' + this.realm); const t = this.shape(ROAR) || { y: -100 }, x = this.B.x - 26, y = GY + t.y * this.bulk * .72; for (let i = 0; i < 6; i++) this.cue(i * .075, () => { this.p({ k: 'howl', x, y, s: 210, life: .42, cols: this.R.blade }); this.jolt(-$r(40, 90) * f, $r(-70, 70) * f); if (i % 2) this.puffs(this.B.x + $r(-50, 50), 3) }) }
  /** The picture is knocked aside and swings back. */
  jolt(x, y, turn = 0) { const k = this.kick; k.vx += x * 1.5; k.vy += y * 1.5; k.vr += turn * (Math.random() < .5 ? -1 : 1) * .32 }

  // ---- the whole fight
  /** list: a text and whether it is the hardest, for each blow. They follow each other without a pause. */
  begin(list) {
    if (this.going) return; this.going = true; this.list = list.map((b, i) => ({ ...b, i })); const B = this.B; this.now = 0; this.cues = []; this.tweens = []; B.x = this.right; this.hx = -60; this.eye.z = 1.1; this.to(this.eye, { z: 1 }, .9, 'w')
    this.pace = 1; this.was = true; this.to(this, { hx: this.left }, .5, 'o'); this.cue(.4, () => { this.was = false; this.puffs(this.hx + 8, 7, 1) }); this.cue(.3, () => { this.strikePose(ROAR, 2); this.roar() }); this.cue(.98, () => this.strikePose(READY, 1.2)); this.cue(1.02, () => this.follow()); this.turn = 0; this.tempo = clamp(list.length / 6, 1, 1.25) // a long fight goes a little quicker
  }
  /** What comes next. An act whose pictures are not painted yet waits for a later blow. */
  follow() {
    const b = this.list.shift(); if (!b) return; this.eye.x = .5; if (!this.list.length) { this.finale(b); return } let act = ACTS[this.turn % ACTS.length]; if (ARM[act] && (this.list.length < 2 || !this.kits?.[ARM[act]])) act = 'clash'
    if (!this.can(act)) act = ['clash', 'rise', 'clash2', 'leap'].find(a => a !== this.before && this.can(a)) || 'clash'; if (!ARM[act]) this.wear('melee'); this.before = act; this.turn++; this.cue(this[act](b), () => this.follow())
  }
  can(act) { if (!REEL.painter || this.calm) return true; const a = ARM[act] || 'melee', was = this.gear; if (this.kits?.[a]) this.gear = this.kits[a].gear; const me = this.self(), l = this.reel1(NEEDS[act]), have = l.filter(([w]) => REEL.has(me + w)).length; this.gear = was; return have > l.length * .7 }
  /** Every picture a move needs: from his stance through to standing again. */
  reel1(n) { const m = MOVES[n], a = { n, m, after: 'idle', from: { ...stand(this), rot: 0 } }, out = []; for (let i = 0; i < m.dur * POSES; i++) { const [w, t] = this.frame(a, i); out.push([w, { pose: 'move', n, t, from: t < m.k[0][0] ? a.from : undefined }]) } const end = { ...this.keys(a, 1), rot: 0 }; for (let i = 0; i < .3 * POSES; i++) out.push([n + '>' + i, this.leave(end, i, '')]); return out }
  plan() {
    if (!REEL.painter || this.calm) return; const key = this.self() + this.realm; if (this.planned) return; this.planned = key; REEL.forget(); const early = l => [0, 1].flatMap(n => l.filter((_, i) => i % 2 === n)), ask = l => { const me = this.self(); for (const [w, job] of l) if (!REEL.has(me + w)) REEL.ask({ key: me + w, ...this.who(), ...job }, 0) }
    const idle = Array.from({ length: 24 }, (_, i) => ['idle' + i, { pose: 'breath', u: (i + .5) / 24, shut: false }]), gear = this.gear; ask(this.steps()); ask(early(this.reel1('chop'))); ask(idle.filter((_, i) => i % 3 === 0)); for (const a of ['finale', 'rise', 'leap', 'lock', 'arrows', 'spin', 'clash2', 'dash', 'comet']) { const kit = this.kits?.[ARM[a] || 'melee']; if (ARM[a] && !kit) continue; if (kit) this.gear = kit.gear; ask(early(this.reel1(NEEDS[a]))); this.gear = gear } ask(idle)
  }
  /** Straight to the end: he stands, it does not. */
  skip() { this.cues = []; this.tweens = []; this.P = []; this.F = []; this.arcs = []; this.atk = null; this.stop = this.slow = this.dim = this.hold = this.frame0 = 0; this.thud = null; this.wear('melee'); this.c = stand(this); this.pace = 0; this.was = false; this.eye.z = 1; this.hx = this.left + 14; Object.assign(this.B, { x: this.right + 14, z: 0, vz: 0, r: 0, pose: BEATEN, was: null, mix: 0, lit: 0, tremble: 0, q: 0, vq: 0 }); this.going = this.over = true }

  step(dt) {
    const raw = dt; this.t += raw; if (this.stop > 0) { this.stop -= raw; dt *= .03 } else if (this.slow > 0) { this.slow -= raw; dt *= this.slowly || .35 } if (this.frame0 > 0) this.frame0 -= raw
    else if (this.list?.length > 0) dt *= this.tempo
    this.advance(dt); const B = this.B, k = this.kick
    // The camera hangs on springs.
    for (let i = 0; i < 4; i++) { const h = raw / 4; for (const [p, v] of [['x', 'vx'], ['y', 'vy'], ['r', 'vr']]) { k[v] += (-k[p] * 900 - k[v] * 22) * h; k[p] += k[v] * h } B.vq += (-B.q * 620 - B.vq * 19) * h; B.q += B.vq * h }
    B.lit = Math.max(0, B.lit - raw); B.mix = Math.max(0, B.mix - dt / .07); if (B.z > 0 || B.vz > 0) { B.vz -= LAUNCH * dt; B.z += B.vz * dt; if (B.z <= 0) { B.z = B.vz = 0; if (this.thud) { this.thud(); this.thud = null } else { B.vq -= 3; this.ring('land'); this.puffs(B.x, 9); this.jolt(0, 110) } } }
    // Him
    const run = this.was; this.pace = damp(this.pace, run ? 1 : 0, 16, dt); if (!run && this.pace < .012) this.pace = 0; this.run += 215 * this.pace * dt * .62 / 34
    if (this.atk) { const a = this.atk; if (this.hold > 0) { this.hold -= dt } else { const n = 7, d = dt * (a.rate || 1) / a.m.dur / n; for (let i = 0; i < n; i++) { a.t += d; this.c = this.keys(a, Math.min(1, a.t)); this.ink(raw * (i + 1 - n) / n) } for (const e of a.m.ev) if (a.t >= e[0] && !a.ei.has(e)) { a.ei.add(e); this.event(a, e) } if (a.t >= 1) { this.atk = null; this.last = a.n; this.since = 0; this.c.rot = 0; this.ended = { ...this.c } } } } else { this.since += dt; settle(this.c, this, this.pace, dt) }
    if (this.rushing > 0) { this.rushing -= dt; this.gt = (this.gt || 0) + dt; if (this.gt > .028) { this.gt = 0; this.echo() } }
    this.low = damp(this.low, this.atk ? 0 : 1, 18, dt); this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4); for (const p of this.trail) p.t += dt; this.trail = this.trail.filter(p => p.t < .17); for (const w of this.arcs) w.t += dt; this.arcs = this.arcs.filter(a => a.t < a.life); for (const o of this.ghosts) o.t += dt; for (const o of this.ghosts) if (o.t >= .2) this.echoes.push(o.c); this.ghosts = this.ghosts.filter(o => o.t < .2)
    for (const o of this.F) { const h = raw * (o.slow || 1); o.t += h; o.x += o.vx * h; o.y += o.vy * h; o.vy += 330 * h } this.F = this.F.filter(o => o.t < .8); this.drift(this.stop > 0 ? raw * .42 : dt); /* light goes on while the blow stands still */ this.shimmer(raw * .5, dt); this.air(dt); this.embers(this.grand(), dt); this.cloth(raw, 215 * this.pace)
  }
  tell(what) { this.onsay?.(what) }
  get fx() { return this.hue || super.fx }
  /** The moment above all others has two colours only. */
  get stark() { return this.frame0 > 0 ? this.frame0 > .075 ? 1 : 2 : 0 }

  // ---- drawing
  /** The paintings at the size they are shown in, so they are as sharp as they can be and cost one stamp each. */
  sized() {
    if (this.art) return this.art; const l = {}; if (this.champ) { const all = champion(this.champ, this.k * this.bulk); if (!all) return null; this.geo = all; for (const n in all) l[`boss${this.realm}-${n}`] = all[n].c; this.pale = {}; return this.art = l }
    for (const n of duelPieces(this.realm)) { const c = painting(n); if (!c) return null; const s = T[n], z = this.k * this.bulk, o = l[n] = document.createElement('canvas'); o.width = Math.ceil(s.w * z); o.height = Math.ceil(s.h * z); const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height) } this.pale = {}; return this.art = l
  }
  /** The boss in one flat colour, for the moment it is hit and for the starkest picture of all. */
  flatly(n, c) { const l = this.pale; if (!l || !this.art) return null; return l[n + c] ||= wash(this.art[n], 'source-over', c) }
  boss() {
    const l = this.sized(); if (!l) return; const g = this.g, B = this.B, s = this.bulk, rest = B.pose === READY || B.pose === BEATEN, breath = rest ? Math.sin(this.t * (B.pose === READY ? 5 : 2.4)) * .014 : 0, q = clamp(B.q * 1.1, -.24, .24) + breath, shake = B.tremble ? Math.sin(this.t * 95) * 2.2 * B.tremble : B.lit > 0 ? Math.sin(this.t * 120) * 3 : 0
    g.save(); g.translate(B.x + shake, GY + 3 - B.z); if (B.r) { g.translate(0, -50); g.rotate(B.r); g.translate(0, 50) } g.scale(1 - q, 1 + q); const one = (pose, al) => { const n = `boss${this.realm}-${pose}`, t = this.shape(pose), c = this.stark ? this.flatly(n, this.stark === 1 ? '#ffffff' : '#0b0810') : l[n]; if (!c || al <= 0) return; g.globalAlpha = al; g.drawImage(c, t.x * s, t.y * s, t.w * s, t.h * s); if (B.lit > 0 && !this.stark) { const w = this.flatly(n, '#ffffff'); g.globalAlpha = al * clamp(B.lit / .05); g.drawImage(w, t.x * s, t.y * s, t.w * s, t.h * s) } }
    if (B.mix > 0 && B.was !== null && !this.stark) one(B.was, B.mix * .5); one(B.pose, 1); g.restore()
  }
  event(a, e) { if (EV.has(e[1])) { super.event(a, e); const w = this.arcs[this.arcs.length - 1]; if (w && !w.cols && !w.cut) { w.cut = true; const [x, y] = this.tipOf(a.n), h = GY - 48; w.r = clamp(Math.hypot(x - this.c.ox, y - h) * .92, 66, 98) } } }
  arc(a) { this.hue = a.cols; super.arc(a); this.hue = null }
  bit(p) {
    if (p.wait > 0) return; const g = this.g, u = p.t / p.life, f = 1 - u, C = p.cols; if (!C && !['smoke', 'lines'].includes(p.k)) return super.bit(p); g.save(); g.translate(p.x, p.y)
    switch (p.k) {
      // A star of blades: it is there at once, then opens in the middle and thins out to slivers, so nothing ever fades to grey.
      case 'star': { g.rotate(p.rot); const grow = p.s * (.8 + .2 * EASE.s(clamp(u * 6))) * (1 + u * .3), open = EASE.w(clamp((u - .42) / .58)), n = p.n; for (const [k, i] of [[1.16, 3], [1, 2], [.74, 1], [.5, 0]]) { const q = new Path2D(); for (let j = 0; j < n * 2; j++) { const a = j / n * Math.PI + (hash(p.seed + j) - .5) * .2, r = grow * k * (j % 2 ? .27 + open * .1 : .62 + .52 * hash(p.seed + j * 7)); j ? q.lineTo(Math.cos(a) * r, Math.sin(a) * r) : q.moveTo(Math.cos(a) * r, Math.sin(a) * r) } q.closePath(); if (open > .01) { const h = grow * k * open * .92; for (let j = n * 2; j > 0; j--) { const a = j / n * Math.PI, r = h * (j % 2 ? .34 : .8); j === n * 2 ? q.moveTo(Math.cos(a) * r, Math.sin(a) * r) : q.lineTo(Math.cos(a) * r, Math.sin(a) * r) } q.closePath() } g.fillStyle = C[i]; g.fill(q, 'evenodd') } break }
      // A ring that is thick on one side. flat: it runs along the ground.
      case 'crest': { const R = p.s * (.25 + .75 * EASE.s(clamp(u * 1.15))), w = R * .2 * f ** 1.2; g.scale(1, p.flat || 1); if (!p.flat) g.rotate(p.x * .7); for (const [i, k] of [[2, 1], [1, .62], [0, .3]]) { g.fillStyle = C[i]; const q = new Path2D(); q.arc(0, 0, R, 0, TAU); q.arc(w * k * .42, w * k * .2, Math.max(.1, R - w * k), 0, TAU, true); g.fill(q) } break }
      // One stroke of a blade, straight across.
      case 'slash': { g.rotate(p.rot); const grow = EASE.s(clamp(u * 3.4)), l = p.s * grow, w = p.w * (1 - EASE.i(clamp((u - .15) / .85))) * (1 - .3 * u), from = -p.s / 2; for (const [i, k] of [[3, 1.5], [2, 1], [1, .6], [0, .34]]) { g.fillStyle = C[i]; g.beginPath(); g.moveTo(from + (1 - k) * 8, 0); g.quadraticCurveTo(from + l * .62, -w * k, from + l - (1 - k) * 8, 0); g.quadraticCurveTo(from + l * .62, w * k * .55, from + (1 - k) * 8, 0); g.fill() } break }
      // Lines that rush toward the blow from the edge of the picture.
      case 'lines': { const n = 30, s = Math.floor(p.t * 30) * 31 + p.seed; g.fillStyle = C[1]; g.globalAlpha = .82 * f; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i + hash(s + i)) / n * TAU, w = .008 + .026 * hash(s + i * 3), r = p.s * (1.15 + 1.1 * hash(s + i * 5)) * (1 + u * .8); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a - w) * 640, Math.sin(a - w) * 640); g.lineTo(Math.cos(a + w) * 640, Math.sin(a + w) * 640) } g.fill(); break }
      case 'dart': { const v = Math.hypot(p.vx, p.vy) || 1, l = 8 + v * .062 * (.4 + f * .6), w = p.s * f ** .6; g.rotate(Math.atan2(p.vy, p.vx)); for (const [i, k] of [[3, 1.5], [2, 1], [0, .5]]) { g.fillStyle = C[i]; g.beginPath(); g.moveTo(w * 1.6 * k, 0); g.lineTo(0, -w * k); g.lineTo(-l * (.4 + k * .6), 0); g.lineTo(0, w * k); g.fill() } break }
      case 'chunk': { g.rotate(p.rot); const s = p.s * clamp(f * 4), P = [[-1, .5], [-.55, -.7], [.3, -1], [1, -.15], [.45, .85]].map(([x, y], i) => [x * s * (.8 + .4 * hash(p.s * 9 + i)), y * s]); g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = '#0b0810'; const q = poly(P, .5); g.stroke(q); g.fillStyle = C[2]; g.fill(q); g.fillStyle = C[1]; g.fill(poly([P[1], P[2], P[3], [0, 0]], .3)); break }
      // A flat cartoon cloud with one shadow side. It shrinks away instead of fading.
      case 'smoke': { const s = p.s * (u < .22 ? mix(.5, 1, u / .22) : 1 - EASE.i(clamp((u - .3) / .7))) * (1 + u * .35); if (s < .4) break; g.rotate(p.rot); const blob = (r, x, y) => { g.beginPath(); for (const [a, b, c] of [[0, 0, 1], [.78, .2, .62], [-.7, .32, .66], [.1, -.62, .6]]) { g.moveTo(x + a * r + c * r, y + b * r); g.arc(x + a * r, y + b * r, c * r, 0, TAU) } g.fill() }; g.fillStyle = this.mist(0); blob(s, 0, 0); g.rotate(-p.rot); g.translate(s * .16, -s * .2); g.rotate(p.rot); g.fillStyle = this.mist(1); blob(s * .74, 0, 0); break }
      // Cracks in the ground that glow for a moment.
      case 'crack': { g.scale(1, .3); const grow = EASE.s(clamp(u * 7)), w = 7 * (1 - clamp((u - .55) / .45)); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + hash(p.seed + i) * .5, L = p.s * (.7 + .8 * hash(p.seed + i * 3)) * grow, P = [0, .3, .62, 1].map((d, j) => [Math.cos(a + (j % 2 ? .22 : -.16) * hash(p.seed + i + j)) * L * d, Math.sin(a + (j % 2 ? .22 : -.16) * hash(p.seed + i + j)) * L * d]); for (const [c, k] of [['#0b0810', 1.7], [u < .4 ? C[1] : C[2], .8]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); P.forEach(([x, y], j) => g.lineTo(x - Math.sin(a) * w * k * (1 - j / 3), y + Math.cos(a) * w * k * (1 - j / 3))); [...P].reverse().forEach(([x, y], j) => g.lineTo(x + Math.sin(a) * w * k * (j / 3), y - Math.cos(a) * w * k * (j / 3))); g.fill() } } break }
      // Its voice, in arcs that run toward him.
      case 'howl': { const R = 26 + p.s * EASE.o(u), w = 11 * f; for (const [i, k] of [[2, 1], [0, .45]]) { g.fillStyle = C[i]; for (const m of [Math.PI]) { g.beginPath(); g.arc(0, 0, R, m - .62, m + .62); g.arc(w * k * .9 + 4, 0, Math.max(1, R - w * k * .1), m + .58, m - .58, true); g.fill() } } break }
      // An arrow, or a falling star when it is large.
      case 'bolt': { g.rotate(Math.atan2(p.vy, p.vx)); const s = p.s * 6; for (const [i, k] of [[3, 1.35], [2, 1], [1, .66], [0, .38]]) { g.fillStyle = C[i]; g.beginPath(); if (p.star) { g.arc(0, 0, s * k, -1.35, 1.35); g.lineTo(-s * 6.4 * (.3 + k * .6), 0) } else { g.moveTo(s * 2.1 * k, 0); g.lineTo(s * .2, -s * .7 * k); g.lineTo(-s * 7 * (.4 + k * .5), 0); g.lineTo(s * .2, s * .7 * k) } g.fill() } break }
      default: g.restore(); return super.bit(p)
    } g.restore()
  }
  mist(i) { const C = this.fog ||= [blend(this.R.turf, this.R.rim, .3), blend(this.R.turf, this.R.rim, .66)]; return C[i] }
  scene() {
    const g = this.g, p = this.pose(), stark = this.stark; this.emit = 0; g.save()
    if (stark) { g.fillStyle = stark === 1 ? '#0b0810' : this.fx[1]; g.fillRect(-60, -60, this.V + 120, H + 120); this.near(); const [x, y] = this.mark2; this.bit({ k: 'lines', x, y, s: 60, t: this.frame0, life: 9, seed: 3, cols: stark === 1 ? this.fx : ['#0b0810', '#0b0810', '#0b0810', '#0b0810'] }); this.boss(); const s = this.shot0; if (s && !s.gone) { const c = wash(s.c, 'source-over', stark === 1 ? '#ffffff' : '#0b0810'); g.drawImage(c, s.x + this.hx + this.c.ox - s.px, s.y + this.c.jy * 1.2 - s.J, s.w, s.h); c.width = c.height = 0 } this.bit({ k: 'star', x, y, s: 74, n: 9, t: .1, life: .5, seed: 5, rot: .4, cols: stark === 1 ? ['#ffffff', this.fx[1], this.fx[2], this.fx[2]] : ['#ffffff', '#ffffff', '#0b0810', '#0b0810'] }); g.restore(); return }
    this.back(); { const dark = Math.max(.2, this.dim, this.B.lit * 4.5); g.fillStyle = `rgba(6,3,14,${dark})`; g.fillRect(-60, -60, this.V + 120, H + 120) } this.near()
    for (const q of this.P) if (q.k === 'crack' || q.k === 'circle') this.bit(q); const B = this.B; this.shadow(this.hx + this.c.ox, 27 * (1 + this.c.jy / 170)); this.shadow(B.x + 4, (this.champ ? 42 : 58) * (1 - B.z / 260)); this.motes(); for (const q of this.P) if (q.k === 'lines') this.bit(q)
    this.boss(); for (const o of this.ghosts) { g.globalAlpha = .5 * (1 - o.t / .2); g.drawImage(o.c, o.x, o.y, o.w, o.h) } g.globalAlpha = 1; for (const a of this.arcs) if (a.f < 1) this.arc(a); this.glory(this.grand(), this.c.jy); this.figure(p); if (['chop', 'rise', 'slam', 'wave'].includes(this.atk?.n)) this.ribbon(); if (this.look(p).loose) this.outlined(() => this.blade(p)); for (const a of this.arcs) if (a.f === 1) this.arc(a); for (const l of [BACK, null]) for (const q of this.P) if (l ? l.has(q.k) : !UNDER.has(q.k)) this.bit(q)
    g.restore()
  }
  draw() {
    const m = this.g = this.cv.getContext('2d'), k = this.u; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.imageSmoothingEnabled = true; m.imageSmoothingQuality = 'medium'; this.budget = this.lite ? 1 : 2; this.plan(); if (!this.going && this.begun && !this.calm) return // unseen until it begins
    // The picture is always a little closer than it could be, so there is something beyond its edge when it is knocked about.
    const c = this.kick, z = 1.05 * this.eye.z, x = this.V * this.eye.x, y = GY - 74, lim = (v, r) => clamp(v, -r, r); m.setTransform(k, 0, 0, k, 0, 0); m.translate(x + lim(c.x, 11), y + lim(c.y, 9)); m.rotate(lim(c.r, .022)); m.scale(z, z); m.translate(-x, -y); this.scene()
    m.setTransform(k, 0, 0, k, 0, 0); m.save(); this.near(); this.numbers(m, (s, x, y, z, col) => { m.font = `400 ${z}px "Lilita One",Figtree,sans-serif`; m.textAlign = 'center'; m.lineJoin = 'round'; m.strokeStyle = '#150d1a'; m.lineWidth = z * .26; m.strokeText(s, x, y); m.fillStyle = col; m.fillText(s, x, y) }); m.restore(); m.setTransform(1, 0, 0, 1, 0, 0); this.begun = true
  }
}
