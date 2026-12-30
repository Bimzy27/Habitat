/* Pictures of figures, drawn once and shown many times. Working out a hero takes hundreds of curves, showing his picture takes one stamp.
   A whole fight is far too many pictures to hold, so it works like a film. Every picture is cut out tightly and also kept packed, which takes
   a twentieth of the room and loses nothing. Whoever shows a figure says which poses come next, so those are unpacked in time.
   New pictures are drawn by a painter in a thread of its own (painter.js) where there is one, so the fight never waits for a drawing.
   All fights on screen share this, so coming back to the stage costs nothing. */
const ROOM = 14e6, SHELF = 36e6 // bytes for pictures ready to show, and for packed ones. All drawing surfaces together should stay under about 40 MB, or phones run into trouble.
const PAD = 5, LIGHT = .25 // room round a cut-out for curves that swing out a little, and how coarse its light is

export class Reel {
  constructor(room = ROOM, shelf = SHELF) { this.room = room; this.shelf = shelf; this.bytes = this.packed = 0; this.all = new Map(); this.film = new Map(); this.coming = new Map(); this.free = []; this.made = this.here = this.shown = this.late = 0; this.painter = null; this.asked = new Map(); this.busy = new Map(); this.held = []; this.gaps = []; this.quiet = false }
  /** The picture for this pose if it is ready. false: it is being unpacked, so show the one before for a moment. undefined: it has to be drawn. soon: the poses that follow. */
  get(key, soon = []) {
    const s = this.all.get(key), f = this.film.get(key); if (f) { this.film.delete(key); this.film.set(key, f) } for (const k of [key, ...soon]) this.ready(k)
    if (s) { this.all.delete(key); this.all.set(key, s); this.shown++; return s } if (f) { this.late++; return false }
  }
  ready(key) { const s = this.all.get(key), f = this.film.get(key); if (s) { this.all.delete(key); this.all.set(key, s) } else if (f) this.unpack(key, f) }
  has(key) { return this.all.has(key) || this.film.has(key) }

  // ---- the painter
  /** Someone in another thread who draws from now on. Whatever goes wrong there, drawing simply happens here again. */
  hire(port) {
    const quit = () => { if (this.painter === port) this.painter = null; this.asked.clear(); this.busy.clear() }
    port.onmessage = ({ data: { on, key, ms, s, film, error } }) => {
      if (on) { this.painter = port; return } if (error) { console.warn('The fight draws for itself', error); return quit() }
      if (film) { this.shelve(key, film); return } const job = this.busy.get(key); this.busy.delete(key); this.made++
      if (job && !job.rank) { this.rest = true; setTimeout(() => { this.rest = false; this.next() }, ms * (job.job.later ? 3 : 1)) }
      // Drawn in advance: it goes on the shelf until its turn comes, or it would push out pictures that are needed now.
      if (!job || job.rank && this.users > 0) this.keep(key, s); else { s.c.close(); s.l?.close() } this.next()
    }
  }
  /** Orders a picture. rank 2: the hero is waiting for it, 1: a monster is, 0: it will be needed later. */
  ask(job, rank) { const { key } = job, b = this.busy.get(key); if (b) { b.rank = Math.max(b.rank, rank); return } const o = this.asked.get(key); if (o) { if (o.rank >= rank && !rank) return; this.asked.delete(key) } this.asked.set(key, { job, rank: Math.max(rank, o?.rank || 0) }); this.next() }
  /** Takes back everything that was only ordered in advance, because he or the realm changed. */
  forget() { for (const [k, o] of this.asked) if (!o.rank) this.asked.delete(k) }
  /** Nobody looks at a fight (another page, or the app is in the background), so the painter rests too. What was ordered waits. */
  hush(on) { this.quiet = on; if (!on) this.next() }
  // The most urgent goes first. Among urgent ones the newest, because the older poses are already over. Two at a time, so an urgent one never waits long.
  // Drawing in advance takes it easy: one at a time, with a rest as long as the work, and three times as long for what is not needed soon (later), so it never uses up a small phone.
  next() { while (this.painter && !this.quiet && this.busy.size < 2 && this.asked.size) { let best = null; for (const [k, o] of this.asked) if (!best || o.rank > best[1].rank || o.rank && o.rank === best[1].rank) best = [k, o]; const [k, o] = best; if (!o.rank && (this.rest || this.busy.size)) return; this.asked.delete(k); if (this.has(k)) continue; this.busy.set(k, o); this.painter.postMessage(o.job) } }
  unpack(key, f) {
    if (this.coming.has(key)) return; const mine = {}; this.coming.set(key, mine)
    Promise.all([createImageBitmap(f.c), f.l && createImageBitmap(f.l)]).then(([c, l]) => { if (this.coming.get(key) !== mine) { c.close(); l?.close(); return } this.coming.delete(key); this.keep(key, { ...f.at, c, l }) }, () => { if (this.coming.get(key) === mine) { this.coming.delete(key); this.film.delete(key) } })
  }
  keep(key, s) { const old = this.all.get(key); if (old) this.drop(key, old); this.all.set(key, s); this.bytes += s.bytes; for (const [k, o] of this.all) { if (this.bytes <= this.room || this.all.size <= 12) break; this.drop(k, o) } }
  /** Puts a copy on the shelf. Lossless, so it looks the same when it comes back. */
  pack(key, s) { this.press(s).then(f => f && this.shelve(key, f), () => {}) }
  press({ c, l, ...at }) { const blob = c => c.convertToBlob ? c.convertToBlob({ type: 'image/webp', quality: 1 }) : new Promise(r => c.toBlob(r, 'image/webp', 1)); return Promise.all([blob(c), l && blob(l)]).then(([a, b]) => a && (b || !l) ? { c: a, l: b, at, size: a.size + (b?.size || 0) } : null) }
  shelve(key, f) { if (this.film.has(key)) return; this.film.set(key, f); this.packed += f.size; for (const [k, o] of this.film) { if (this.packed <= this.shelf) break; this.film.delete(k); this.packed -= o.size } }
  /** An empty surface of this size, used again when there is one. */
  surface(w, h) { const c = this.free.pop() || document.createElement('canvas'); c.width = w; c.height = h; return c }
  /** Takes in a picture that was drawn here. */
  add(key, s) { this.made++; this.here++; this.keep(key, s); this.pack(key, s); return s }
  /**
   * Draws a new pose. box is the most room it can take [left, up, width, height], paint draws it in colour, glow draws only what gives off light.
   * f.mark collects how far the outline reaches, so nobody has to read pixels back (slow on phones).
   */
  draw(f, k, [x, y, w, h], paint, glow, facts) {
    const W = Math.ceil(w * k), H = Math.ceil(h * k), t = this.table ||= document.createElement('canvas'), q = this.pen ||= t.getContext('2d', this.soft), was = f.g; if (t.width < W || t.height < H) { t.width = Math.max(t.width, W); t.height = Math.max(t.height, H) } else { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, t.width, t.height) }
    q.setTransform(k, 0, 0, k, -x * k, -y * k); q.imageSmoothingQuality = 'high' /* the pieces are painted large */; f.mark = [1e9, 1e9, -1e9, -1e9]; f.g = q; paint(); const m = f.mark; f.mark = null
    const l = Math.max(0, Math.floor(m[0] - PAD * k)), u = Math.max(0, Math.floor(m[1] - PAD * k)), r = Math.min(W, Math.ceil(m[2] + PAD * k)), b = Math.min(H, Math.ceil(m[3] + PAD * k)), cw = Math.max(1, r - l), ch = Math.max(1, b - u)
    const s = { c: this.surface(cw, ch), x: x + l / k, y: y + u / k, w: cw / k, h: ch / k, l: null, bytes: cw * ch * 4, ...facts }; s.c.getContext('2d', this.soft).drawImage(t, l, u, cw, ch, 0, 0, cw, ch)
    if (glow) { const z = k * LIGHT, lw = Math.ceil(s.w * z), lh = Math.ceil(s.h * z), c = s.l = this.surface(lw, lh), g = f.g = c.getContext('2d', this.soft); g.setTransform(z, 0, 0, z, -s.x * z, -s.y * z); f.emit = 1; glow(); f.emit = 0; s.lw = lw / z; s.lh = lh / z; s.bytes += lw * lh * 4 }
    f.g = was; return s
  }
  drop(key, s) { s.gone = true; this.all.delete(key); this.bytes -= s.bytes; for (const c of [s.c, s.l]) if (c?.close) c.close(); else if (c) { c.width = c.height = 0; if (this.free.length < 24) this.free.push(c) } }
  clear() { for (const [k, s] of this.all) this.drop(k, s); this.coming.clear(); this.asked.clear(); this.free = []; if (this.table) this.table.width = this.table.height = 0; this.table = this.pen = null }
  // A stage that leaves gives its surfaces back, unless another one opens soon: people hop between Today and Game. The packed film stays.
  open() { this.users = (this.users || 0) + 1; clearTimeout(this.wait) }
  close() { if (--this.users <= 0) { this.users = 0; clearTimeout(this.wait); this.wait = setTimeout(() => this.clear(), 20_000) } }
}
export const REEL = new Reel()
