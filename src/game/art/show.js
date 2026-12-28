import { Fight } from './fight.js'
import { heroPieces, lairPieces, need, sideOf } from './painted.js'
import { FIGURE } from './heroes.js'
import { sight } from './scenes.js'
import { REEL } from './reel.js'
/** What a fight needs before it can show itself: him, the place, and the monsters of this realm. Soldiers come a moment later. */
const stock = ({ race, hero = FIGURE[race] || 'wanderer', gear, realm }) => Promise.all([sight(realm), need([...heroPieces(hero, gear), ...lairPieces(sideOf(hero), realm, true).filter(n => /^boss|@/.test(n))])])
/* Runs one live fight on a canvas: the clock, what waits its turn, and how fine it is drawn on this phone. It is told things in plain
   messages and never asked anything back, so it works the same in a thread of its own (show-worker.js) as on the page. */
export class Show {
  /** look: who fights and where, in the words of Fight. size: { w, h, d } in screen units and pixels per unit. */
  constructor(cv, { look, size, wave, still, started }) {
    this.still = still; this.size = size; this.queue = []; this.seen = true
    const f = this.f = new Fight(cv, { app: true, calm: still, ...look, room: size }); f.sheet = look.sheet; f.on(...wave); this.next = f.realm
    this.stocked = stock(look).then(() => { if (this.over) return; for (let i = 0; i < 30; i++) f.step(1 / 60); f.draw(); started?.(); if (!still) this.run() })
  }
  /** He changed: other gear, more power, another realm. Shown once the pictures for it are there. The last word counts. */
  look(l) { const mine = this.newest = l; stock({ hero: this.f.hero, ...l }).then(() => { if (this.over || this.newest !== mine) return; const { realm, race, ...o } = l, now = { ...o, ...(race ? { race, hero: FIGURE[race] || 'wanderer' } : {}) }; this.next = realm; if (this.still) { Object.assign(this.f, now, { realm }); this.f.draw() } else this.fit = { now, till: performance.now() + 3000 } }, e => console.warn(e)) }
  wave(...w) { this.f.on(...w); if (this.still) this.f.draw() }
  /** A big moment: cast, shout, surge, fell or levelup. They play one after another. */
  moment(name, ...a) { this.queue.push([name, a]) }
  resize(size) { this.size = this.f.room = size; if (this.f.resize()) this.f.draw() }
  see(on) { this.seen = on }
  stop() { this.over = true; cancelAnimationFrame(this.id); this.f.dispose() }
  run() {
    const f = this.f; let last = performance.now(), wait = 0, busy = 0, seen = [], calm = 0, second = false; const rest = 30, from0 = last; let since = last
    const tick = t => {
      this.id = requestAnimationFrame(tick); if (!this.seen) { last = t; return }
      if (wait <= 0 && this.queue.length && !f.wipe) { const [name, a] = this.queue.shift(); f[name](...a); wait = 1.25; busy = 3 }
      // Other gear is put on once he can run in it, or he would stand frozen until the first pictures of it are there.
      if (this.fit && (f.fits(this.fit.now) || t > this.fit.till)) { Object.assign(f, this.fit.now); this.fit = null }
      // A boss gets to fall before the scenery changes.
      if (this.next !== f.realm && !f.wipe && !(f.won > .2)) f.go(this.next)
      // Half speed drawing while nothing special happens saves battery.
      const gap = t - last; if (busy <= 0 && gap < rest || gap < rest - 30) return
      REEL.gaps.push(gap); if (REEL.gaps.length > 5000) { REEL.gaps = []; REEL.held = [] } // for the speed walk
      last = t; wait -= gap / 1000; busy -= gap / 1000; const from = performance.now(); f.step(Math.min(1 / 20, gap / 1000)); f.draw()
      // Judged by many frames at once, so one slow moment changes nothing. The first seconds do not count, because everything is still being made.
      if (t - from0 < 1500) { since = t; return } seen.push(performance.now() - from > 20 || gap > 55); if (t - since < 2500 || seen.length < 5) return
      const late = seen.filter(Boolean).length / seen.length; seen = []; since = t
      // Too slow: first drop the glow, then a little sharpness. Never the frame rate, and never so coarse that edges look blocky.
      if (late > .4) { calm = 0; if (!f.lite) f.lite = true; else if ((f.maxDpr ?? 2) > 1.5 && this.size.d > 1.5) { f.maxDpr = 1.5; f.resize() } }
      // The glow comes back once after a good while, in case the phone was only busy with something else.
      else if (f.lite && !second && late < .04 && ++calm > 12) { second = true; f.lite = false }
    }
    this.id = requestAnimationFrame(tick)
  }
}
