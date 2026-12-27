import { Fight } from './fight.js'
/* Runs one live fight on a canvas: the clock, what waits its turn, and how fine it is drawn on this phone. It is told things in plain
   messages and never asked anything back, so it works the same in a thread of its own (show-worker.js) as on the page. */
export class Show {
  /** look: who fights and where, in the words of Fight. size: { w, h, d } in screen units and pixels per unit. */
  constructor(cv, { look, size, wave, still, started }) {
    this.still = still; this.size = size; this.queue = []; this.seen = true
    const f = this.f = new Fight(cv, { app: true, ...look, room: size }); f.sheet = look.sheet; f.on(...wave); this.next = f.realm
    for (let i = 0; i < 30; i++) f.step(1 / 60); f.draw(); started?.(); if (!still) this.run()
  }
  /** He changed: other gear, more power, another realm. */
  look({ realm, ...o }) { Object.assign(this.f, o); this.next = realm; if (this.still) { this.f.realm = realm; this.f.draw() } }
  wave(...w) { this.f.on(...w); if (this.still) this.f.draw() }
  /** A big moment: cast, shout, surge, fell or levelup. They play one after another. */
  moment(name, ...a) { this.queue.push([name, a]) }
  resize(size) { this.size = this.f.room = size; if (this.f.resize()) this.f.draw() }
  see(on) { this.seen = on }
  stop() { cancelAnimationFrame(this.id); this.f.dispose() }
  run() {
    const f = this.f; let last = performance.now(), slow = 12, eased = last, wait = 0, busy = 0, rest = 30
    const tick = t => {
      this.id = requestAnimationFrame(tick); if (!this.seen) { last = t; return }
      if (wait <= 0 && this.queue.length && !f.wipe) { const [name, a] = this.queue.shift(); f[name](...a); wait = 1.25; busy = 3 }
      // A boss gets to fall before the scenery changes.
      if (this.next !== f.realm && !f.wipe && !(f.won > .2)) f.go(this.next)
      // Half speed drawing while nothing special happens saves battery.
      const gap = t - last; if (busy <= 0 && gap < rest || gap < rest - 30) return
      last = t; wait -= gap / 1000; busy -= gap / 1000; const from = performance.now(); f.step(Math.min(1 / 20, gap / 1000)); f.draw(); slow = slow * .95 + (performance.now() - from) * .05
      // Too slow: first drop the glow, then a little sharpness, then the frame rate. Never so coarse that edges look blocky.
      if (slow > 18 && t - eased > 2500) { if (!f.lite) f.lite = true; else if ((f.maxDpr ?? 2) > 1.5 && this.size.d > 1.5) { f.maxDpr = 1.5; f.resize() } else if (slow > 24) rest = 62; eased = t; slow = 12 }
    }
    this.id = requestAnimationFrame(tick)
  }
}
