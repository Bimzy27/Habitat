import { TAU, GY } from './util.js'
import { MOVES } from './moves.js'
import { Figure, REST, RIVALS } from './figure.js'
/* Draws one pose of a hero or a monster from a plain description, so it does not matter which thread does it: the fight itself, or the
   painter beside it (painter.js). The same description always gives the same picture. A pose that comes round again needs a cape that does
   too, so the cape swings through everything that leads up to the pose first. */
const ROOM = [-290, GY - 340, 600, 360], LAIR_ROOM = [-215, -235, 430, 250] // the most room a hero and a monster can take, checked by `npm run art -- foes`
const RUNS = 1 / 2.8, BREATH = TAU / 2.1 // seconds for one round of steps, and for one breath
const stand = way => ({ ...REST, sw: way === 'bow' ? .5 : way === 'staff' ? -1.32 : -2.45, re: way === 'bow' ? 14 : way === 'staff' ? 15 : 9 })

export class Poser extends Figure {
  constructor() { super(); this.hx = 0; this.W = 400 }
  above() { const g = this.g, q = new Path2D(); q.rect(-400, -200, 1200, GY + 203); g.clip(q) }
  swing(sc) { const p = this.pose(); this.sim(this.cloak, 7.6, 250, this.spot(p, p.neck), 1 / 60, sc) }
  hang() { const p = this.pose(), [x, y] = this.spot(p, p.neck); this.cloak = Array.from({ length: 10 }, (_, i) => ({ x: x - i, y: y + i * 7.6, px: x - i, py: y + i * 7.6 })) }
  round(secs, end, at) { const n = Math.round(secs * 60), sc = 215 * this.pace, turn = Math.round(end * n); at(end); this.hang(); for (let i = turn - 2 * n; i <= turn; i++) { const u = (i / n % 1 + 1) % 1; at(u); this.t = u * secs; this.swing(sc) } at(end) }
  /** The picture for this job, on surfaces of this reel. */
  picture(reel, job) {
    const { k, e, realm, tier, hero, gear } = job; Object.assign(this, { realm, tier, hero, gear, buff: { swift: 0, fuel: job.fuel ? 1 : 0 }, atk: null, fierce: 0, blink: 1 })
    if (e) { const go = () => RIVALS[this.side][e.k] ? this.rival(e, job.t, job.near) : this.beastie(e, job.t, 0, job.near); return reel.draw(this, k, LAIR_ROOM, () => this.outlined(go), go) }
    this[job.pose](job); const q = this.pose(), loose = this.look(q).loose
    return reel.draw(this, k, [ROOM[0] + q.x, ...ROOM.slice(1)], () => { this.g.save(); this.above(); this.outlined(() => this.man(q)); this.g.restore() }, () => { const g = this.g; g.save(); this.above(); this.lights(q); if (q.rot) { g.translate(...q.mid); g.rotate(q.rot); g.translate(-q.mid[0], -q.mid[1]) } if (!loose) this.blade(q); this.hide(q); this.head(q); g.restore() }, { px: q.x, J: this.c.jy * 1.2 })
  }
  steps({ u, drag }) { this.c = { ...stand(this.way), lean: .2, ...(drag ? { sw: 2.74, re: 13 } : {}) }; this.pace = this.low = 1; this.round(RUNS, u, u => { this.run = u }) }
  breath({ u, shut }) { this.c = stand(this.way); this.pace = 0; this.low = 1; this.blink = shut ? -1 : 1; this.round(BREATH, u, u => { this.t = u * BREATH }) }
  /** Part of a move. Without a pose to start from he comes out of his stance. */
  move({ n, t, from }) {
    const m = MOVES[n], a = this.atk = { n, m, t: 0, from: from || stand(this.way) }, secs = t * m.dur, count = Math.round(secs * 60), at = u => { a.t = u * t; this.c = this.keys(a, a.t); this.t = 2 + u * secs; this.low = Math.exp(-18 * u * secs) }
    this.pace = this.run = 0; at(0); this.hang(); for (let i = 0; i < 20; i++) this.swing(0); for (let i = 1; i <= count; i++) { at(i / count); this.swing(0) } at(1)
  }
  /** On his way from one thing to the next, exactly as he is at this moment. */
  between({ now }) { Object.assign(this, now) }
}
