import { TAU, GY, near, damp } from './util.js'
import { MOVES } from './moves.js'
import { REST, RUN, STANCE } from './figure.js'
import { heroPieces, need, Painted, ready, rivalGear, sideOf } from './painted.js'
/* Draws one pose of a hero or a soldier from a plain description, so it does not matter which thread does it: the fight itself, or the
   painter beside it (painter.js). The same description always gives the same picture. A pose that comes round again needs a cape that does
   too, so the cape swings through everything that leads up to the pose first. */
const ROOM = [-290, GY - 340, 600, 360], LAIR_ROOM = [-215, -235, 430, 250] // the most room a hero and a monster can take, checked by `npm run art -- foes`
const RUNS = 1 / 2.8, BREATH = TAU / 2.1 // seconds for one round of steps, and for one breath
export const stand = way => ({ ...REST, sw: way === 'bow' ? .5 : way === 'staff' ? -1.32 : -2.45, re: way === 'bow' ? 14 : way === 'staff' ? 15 : 9 })
/** One step of the way back to his stance after a move. drag: the blade trails over the ground. */
export const settle = (c, way, drag, pace, dt) => { const to = { ...stand(way), ...(drag ? { sw: 2.74, re: 13 } : {}), lean: .2 * pace }; to.sw = near(c.sw, to.sw); for (const q in REST) c[q] = damp(c[q], to[q], q === 'sw' ? 13 : 16, dt) }

/** Gets the pieces for a job ready. */
const list = ({ hero, gear, e, realm }) => e ? heroPieces(...rivalGear(sideOf(hero), e.k, realm)) : heroPieces(hero, gear)
export const gather = job => need(list(job)), gathered = job => ready(list(job))

export class Poser extends Painted {
  constructor() { super(); this.hx = 0; this.W = 400 }
  above() { const g = this.g, q = new Path2D(); q.rect(-400, -200, 1200, GY + 203); g.clip(q) }
  swing(sc) { const p = this.pose(); this.sim(this.cloak, 7.6, 250, this.spot(p, p.neck), 1 / 60, sc) }
  hang() { const p = this.pose(), [x, y] = this.spot(p, p.neck); this.cloak = Array.from({ length: 10 }, (_, i) => ({ x: x - i, y: y + i * 7.6, px: x - i, py: y + i * 7.6 })) }
  round(secs, end, at) { const n = Math.round(secs * 60), sc = 215 * this.pace, turn = Math.round(end * n); at(end); this.hang(); for (let i = turn - 2 * n; i <= turn; i++) { const u = (i / n % 1 + 1) % 1; at(u); this.t = u * secs; this.swing(sc) } at(end) }
  /** The picture for this job, on surfaces of this reel. */
  picture(reel, job) {
    const { k, e, realm, tier, hero, gear } = job; Object.assign(this, { realm, tier, hero, gear, buff: { swift: 0, fuel: job.fuel ? 1 : 0 }, atk: null, fierce: 0, blink: 1 })
    if (e) { const go = () => this.rival(e, job.t, job.near); return reel.draw(this, k, LAIR_ROOM, () => this.outlined(go)) }
    this[job.pose](job); const q = this.pose()
    return reel.draw(this, k, [ROOM[0] + q.x, ...ROOM.slice(1)], () => { this.g.save(); this.above(); this.outlined(() => this.man(q)); this.g.restore() }, null, { px: q.x, J: this.c.jy * 1.2 })
  }
  steps({ u, drag }) { this.c = { ...stand(this.way), lean: .2, ...(drag ? { sw: 2.74, re: 13 } : {}) }; this.pace = this.low = 1; this.round(RUNS, u, u => { this.run = u }) }
  breath({ u, shut }) { this.c = stand(this.way); this.pace = 0; this.low = 1; this.blink = shut ? -1 : 1; this.round(BREATH, u, u => { this.t = u * BREATH }) }
  /** Part of a move. Without a pose to start from he comes out of his stance. */
  move({ n, t, from }) {
    const m = MOVES[n], a = this.atk = { n, m, t: 0, from: from || stand(this.way) }, secs = t * m.dur, count = Math.round(secs * 60), at = u => { a.t = u * t; this.c = this.keys(a, a.t); this.t = 2 + u * secs; this.low = Math.exp(-18 * u * secs) }
    this.pace = this.run = 0; at(0); this.hang(); for (let i = 0; i < 20; i++) this.swing(0); for (let i = 1; i <= count; i++) { at(i / count); this.swing(0) } at(1)
  }
  /** A moment after a move, on his way back to standing or off to the next one. */
  after({ from, secs, moving, drag }) {
    this.c = { ...from }; this.pace = this.run = this.low = 0; this.t = 2; this.hang(); for (let i = 0; i < 20; i++) this.swing(0)
    for (let i = 0, n = Math.round(secs * 60), dt = 1 / 60; i < n; i++) { this.t += dt; this.pace = damp(this.pace, moving ? 1 : 0, 14, dt); const sc = 215 * this.pace; this.run += sc * dt * STANCE / (2 * RUN); this.low = damp(this.low, 1, 18, dt); settle(this.c, this.way, drag && this.pace > .5, this.pace, dt); this.swing(sc) }
  }
}
