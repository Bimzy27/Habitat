/* A draft of the opening, second version, not in the game yet: painted scenes that move (clips made with Layer from our own hero and our own last boss), and over them the game: bars, numbers, taps and words, each in time with the narrator. The morning at the end is still the fight's own stage. */
import { Prologue, RAGS } from './prologue.js'
import { GY } from './util.js'
/** What the narrator says: when, from where to where in the recording, and the words on the screen. `gold` for the few that matter most. */
export const FAST = 1.08
export const TALK = [
  [.2, .12, 1.66, 'The sun is going out.'], [1.8, 2.21, 4.4, 'And no, nobody can find the switch.'],
  [3.95, 4.87, 6.52, 'One hero remains.'], [5.6, 6.95, 7.84, 'Terrible odds.'], [6.5, 8.16, 9.33, 'Fantastic armor!'],
  [7.75, 9.88, 10.25, 'Ah.'], [8.15, 10.69, 11.9, 'It\'s bigger than the poster.'],
  [11.05, 12.38, 13.13, 'Well, go on.'], [11.8, 13.37, 13.78, 'Hit it!'], [15.2, 14.14, 14.86, 'You\'re winning!'], [15.95, 15.0, 16.5, 'What could possibly go wrong?'],
  [20.05, 16.97, 17.4, 'That.'], [20.75, 17.75, 18.6, 'That could go wrong.'],
  [21.95, 19.22, 20.2, 'It took your sword.'], [23.05, 20.58, 21.2, 'Your armor.'], [24.05, 21.64, 22.85, 'Even the good boots.'],
  [26.2, 23.33, 24.87, 'Then it took your face.'], [27.85, 25.32, 26.43, 'Which is just rude.'],
  [29.25, 26.95, 28.42, 'But it fears one thing.', { mid: true }], [30.85, 28.94, 30.16, 'You keep coming back.', { mid: true, gold: true }],
  [32.6, 30.73, 31.1, 'So.'], [33.1, 31.42, 32.22, 'Back to the beginning.'], [34.35, 32.66, 33.3, 'Here\'s a stick.'],
  [35.6, 33.81, 34.27, 'Now then.'], [36.3, 34.65, 35.46, 'Who were you, again?', { gold: true, secs: 9 }],
]
/** The painted scenes: name, when it begins, and [moment here, moment in the clip] from there on. */
export const SHOTS = [
  ['sun', 0, [0, 0], [3.85, 3.85]], ['hero', 3.85, [3.85, .9], [7.6, 4.65]], ['roar', 7.6, [7.6, 0], [9.3, 1.3], [11, 3]],
  ['blows', 11, [11, 0], [12.2, .1], [15, 2.9]], ['beam', 15, [15, .4], [19.6, 5]], ['strip', 19.6, [19.6, 0], [21.6, .85], [25.5, 4.75]], ['shadow', 25.5, [25.5, .1], [27.3, 2.7], [29.1, 4.4]],
]
const DAWN = 31.95
export class Opening extends Prologue {
  constructor(cv, o) { super(cv, o); Object.assign(this, { clips: o.clips, shot: null, shake: 0, push: 1, nums: [], black: 1 }) }
  get stays() { return 1.5 }
  get line() { return this.button ? .795 : this.asks ? .745 : this.shot ? .875 : .83 }
  *script() {
    const at = (t, f) => this.cue(t, f), hp = this.hp, hit = (left, n, x, y, big) => { hp.boss = left; this.nums = []; this.nums.push({ n, x, y, big, t: 0 }); this.shake = big ? 15 : 9; this.ring(big ? 'crit' : 'hit'); this.ring('slam') }
    for (const [t, a, b, text, o] of TALK) at(t, () => this.tell2(text, { secs: (b - a) / FAST + .22, ...o }))
    for (const [name, t] of SHOTS) at(t, () => { this.shot = name; this.push = 1; this.marks.push([this.real, name]) })
    this.to(this, { black: 0 }, .5); at(2, () => { this.shake = 7; this.ring('gate') })
    at(4.85, () => { this.shake = 13; this.ring('surge'); this.ring('slam') })
    at(9.5, () => { this.shake = 26; this.ring('roar-6'); this.plate2 = { t: 0 } }); at(9.8, () => { this.shake = 24 }); at(10.2, () => { this.shake = 18 })
    at(11, () => { hp.on = .001; this.to(hp, { on: 1 }, .35, 'o') }); at(11.35, () => { this.asks = { label: 'TAP', t: 0, wait: 9 } }); at(12.15, () => { this.tap() })
    at(12.45, () => hit(.78, '48.2M', .6, .4)); at(13.35, () => { this.asks = { t: .3, wait: 9 } }); at(13.75, () => this.tap()); at(14.02, () => hit(.52, '91.7M', .62, .46, true)); at(14.42, () => { this.tap(); hit(.31, '128M', .5, .34, true) })
    at(15.05, () => { this.asks = { many: true, t: 0, wait: 99 }; this.to(hp, { boss: .07 }, 2.2, 'w', .1); this.ring('spell-fire') }); for (let i = 0; i < 15; i++) at(15.25 + i * .145, () => { this.tap(true); this.shake = 6 })
    at(17.5, () => { this.asks = null; this.ring('surge') }); at(17.95, () => { this.shake = 28; this.ring('boom'); this.ring('spell-fire'); this.to(hp, { me: 0 }, .7, 'i') }); at(18.5, () => { this.shake = 24; this.ring('crumble') }); at(19.3, () => this.to(this, { flash2: 1.25 }, .28, 'i'))
    at(19.6, () => { this.to(this, { flash2: 0 }, .7, 'o', .08); hp.on = 0; this.ring('land') }); at(21.75, () => { this.shake = 9; this.ring('roar-6') }); for (const t of [22.1, 23.2, 23.7, 24.3]) at(t, () => { this.shake = 6; this.ring('equip') }); at(24.75, () => { this.shake = 14; this.ring('thump') })
    at(26, () => this.ring('spell-arcane')); at(27.2, () => { this.shake = 9 }); at(28.85, () => this.to(this, { black: 1 }, .25))
    at(DAWN, () => { this.shot = null; this.run2(this.dawn()) }); yield 1e9
  }
  *dawn() {
    Object.assign(this, { realm: 0, fog: null, art: null, twin: null, P: [], gear: RAGS, tier: 1, kits: null, shade: 0, gloom: 0, bare: true, lie: 1, hx: 150, night: 1, sil2: 1, sun: { moon: 9, ring: 1, glow: 1, low: 150 } }); this.B.gone = true
    this.hold3({ sw: 1, lean: .2, re: 12, cr: 4, sy: 1, ox: 0 }); Object.assign(this.eyeAt, { x: 132, y: GY - 62, z: 1.7 }); this.marks.push([this.real, 'dawn']); this.to(this, { black: 0 }, .6); this.to(this.sun, { low: 0 }, 2.6, 'o'); this.to(this, { night: 0 }, 2.2, 'w', .1); this.look2(165, GY - 70, 1.28, 3.4); yield 1.1
    this.hold3({ sw: 1, lean: .74, re: 12, cr: 20, sy: .86, ox: 0 }); this.to(this, { lie: 0 }, .7, 'w'); this.ring('land'); yield .8
    this.hold3(null); this.puffs(this.hx, 4); yield .5; this.bare = false; this.ring('equip'); yield 1.75
    this.to(this, { button: 1 }, .35, 'o'); yield 1.55; this.taps.push({ t: 0, x: .5, y: .88 }); this.ring('press'); yield .2; this.ring('surge'); this.to(this, { white: 1 }, .35, 'i'); yield .4; this.over = true
  }
  step(raw) { super.step(raw); this.shake *= Math.exp(-raw * 5); for (const n of this.nums) n.t += raw; this.nums = this.nums.filter(n => n.t < .95) }
  /** The picture of the open scene for this very moment. */
  frame() { const k = SHOTS.find(s => s[0] === this.shot).slice(2), t = this.real; let i = k.findIndex(p => p[0] > t); i = i < 0 ? k.length - 1 : Math.max(1, i); const [a, b] = [k[i - 1], k[i]], c = a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]), l = this.clips[this.shot]; return l[Math.max(0, Math.min(l.length - 1, Math.round(c * 24)))] }
  scene() {
    if (!this.shot) return super.scene()
    const g = this.g, W = this.cv.width, H = this.cv.height, f = this.frame(), q = W / 390, t = this.real, s = Math.max(W / f.width, H / f.height) * (1.035 + .018 * Math.sin(t * .9)), a = this.shake * q; g.save(); g.setTransform(1, 0, 0, 1, W / 2 + Math.sin(t * 71) * a, H / 2 + Math.cos(t * 83) * a * .8); const z = s * (1 + this.shake * .0022); g.scale(z, z); g.drawImage(f, -f.width / 2, -f.height / 2); g.restore()
  }
  glass(g, W, H) {
    if (this.shot) { const d = g.createLinearGradient(0, H * .7, 0, H); d.addColorStop(0, 'rgba(8,4,16,0)'); d.addColorStop(.45, 'rgba(8,4,16,.72)'); d.addColorStop(1, 'rgba(8,4,16,.9)'); g.fillStyle = d; g.fillRect(0, H * .7, W, H * .3) }
    super.glass(g, W, H)
    for (const n of this.nums) { const u = n.t / .95, k = n.t < .1 ? 2.1 - n.t * 11 : 1; g.save(); g.globalAlpha = Math.min(1, (1 - u) * 4); g.translate(n.x * W, n.y * H - u * 46); g.rotate(-.07); g.scale(k, k); this.word2(g, n.n, 0, 0, n.big ? 62 : 46, n.big ? '#ffd45c' : '#fff'); g.restore() }
  }
}
