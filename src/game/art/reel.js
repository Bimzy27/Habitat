/* Pictures of figures, drawn once and shown many times. Working out a hero takes hundreds of curves, showing his picture takes one stamp.
   A whole fight is far too many pictures to hold, so it works like a film. Every picture is cut out tightly and also kept packed, which takes
   a twentieth of the room and loses nothing. Each remembers which one came next, so the next few are unpacked in time, away from the main thread.
   All fights on screen share this, so coming back to the stage costs nothing. */
const ROOM = 20e6, SHELF = 36e6 // bytes for pictures ready to show, and for packed ones. All drawing surfaces together should stay under about 40 MB, or phones run into trouble.
const AHEAD = 4 // how many pictures are unpacked in advance
const PAD = 5, LIGHT = .25 // room round a cut-out for curves that swing out a little, and how coarse its light is

export class Reel {
  constructor(room = ROOM, shelf = SHELF) { this.room = room; this.shelf = shelf; this.bytes = this.packed = 0; this.all = new Map(); this.film = new Map(); this.coming = new Map(); this.free = []; this.made = this.shown = this.late = 0 }
  /** The picture for this pose if it is ready. false: it is being unpacked, so show the one before for a moment. undefined: it has to be drawn. */
  get(key, before) {
    const s = this.all.get(key), f = this.film.get(key); if (f) { this.film.delete(key); this.film.set(key, f) } if (before && before !== key) { const b = this.film.get(before); if (b) b.next = key } this.ahead(key)
    if (s) { this.all.delete(key); this.all.set(key, s); this.shown++; return s } if (f) { this.late++; return false }
  }
  ahead(key) { for (let i = 0; i <= AHEAD && key; i++) { const f = this.film.get(key); if (!f) return; if (!this.all.has(key)) this.unpack(key, f); key = f.next } }
  unpack(key, f) {
    if (this.coming.has(key)) return; const mine = {}; this.coming.set(key, mine)
    Promise.all([createImageBitmap(f.c), f.l && createImageBitmap(f.l)]).then(([c, l]) => { if (this.coming.get(key) !== mine) { c.close(); l?.close(); return } this.coming.delete(key); this.keep(key, { ...f.at, c, l }) }, () => { if (this.coming.get(key) === mine) { this.coming.delete(key); this.film.delete(key) } })
  }
  keep(key, s) { const old = this.all.get(key); if (old) this.drop(key, old); this.all.set(key, s); this.bytes += s.bytes; for (const [k, o] of this.all) { if (this.bytes <= this.room || this.all.size <= 12) break; this.drop(k, o) } }
  /** Puts a copy on the shelf. Lossless, so it looks the same when it comes back. */
  pack(key, s) {
    const blob = c => c.convertToBlob ? c.convertToBlob({ type: 'image/webp', quality: 1 }) : new Promise(r => c.toBlob(r, 'image/webp', 1)), { c, l, ...at } = s
    Promise.all([blob(c), l && blob(l)]).then(([a, b]) => { if (!a || l && !b || this.film.has(key)) return; const size = a.size + (b?.size || 0); this.film.set(key, { c: a, l: b, at, size, next: null }); this.packed += size; for (const [k, f] of this.film) { if (this.packed <= this.shelf) break; this.film.delete(k); this.packed -= f.size } }, () => {})
  }
  /** An empty surface of this size, used again when there is one. */
  surface(w, h) { const c = this.free.pop() || document.createElement('canvas'); c.width = w; c.height = h; return c }
  /**
   * Draws a new pose. box is the most room it can take [left, up, width, height], paint draws it in colour, glow draws only what gives off light.
   * f.mark collects how far the outline reaches, so nobody has to read pixels back (slow on phones).
   */
  add(key, f, k, [x, y, w, h], paint, glow, facts) {
    const W = Math.ceil(w * k), H = Math.ceil(h * k), t = this.table ||= document.createElement('canvas'), q = this.pen ||= t.getContext('2d'), was = f.g; if (t.width < W || t.height < H) { t.width = Math.max(t.width, W); t.height = Math.max(t.height, H) } else { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, t.width, t.height) }
    q.setTransform(k, 0, 0, k, -x * k, -y * k); f.mark = [1e9, 1e9, -1e9, -1e9]; f.g = q; paint(); const m = f.mark; f.mark = null
    const l = Math.max(0, Math.floor(m[0] - PAD * k)), u = Math.max(0, Math.floor(m[1] - PAD * k)), r = Math.min(W, Math.ceil(m[2] + PAD * k)), b = Math.min(H, Math.ceil(m[3] + PAD * k)), cw = Math.max(1, r - l), ch = Math.max(1, b - u)
    const s = { c: this.surface(cw, ch), x: x + l / k, y: y + u / k, w: cw / k, h: ch / k, l: null, bytes: cw * ch * 4, ...facts }; s.c.getContext('2d').drawImage(t, l, u, cw, ch, 0, 0, cw, ch)
    if (glow) { const z = k * LIGHT, lw = Math.ceil(s.w * z), lh = Math.ceil(s.h * z), c = s.l = this.surface(lw, lh), g = f.g = c.getContext('2d'); g.setTransform(z, 0, 0, z, -s.x * z, -s.y * z); f.emit = 1; glow(); f.emit = 0; s.lw = lw / z; s.lh = lh / z; s.bytes += lw * lh * 4 }
    f.g = was; this.made++; this.keep(key, s); this.pack(key, s); return s
  }
  drop(key, s) { s.gone = true; this.all.delete(key); this.bytes -= s.bytes; for (const c of [s.c, s.l]) if (c?.close) c.close(); else if (c) { c.width = c.height = 0; if (this.free.length < 24) this.free.push(c) } }
  clear() { for (const [k, s] of this.all) this.drop(k, s); this.coming.clear(); this.free = []; if (this.table) this.table.width = this.table.height = 0; this.table = this.pen = null }
  // A stage that leaves gives its surfaces back, unless another one opens soon: people hop between Today and Game. The packed film stays.
  open() { this.users = (this.users || 0) + 1; clearTimeout(this.wait) }
  close() { if (--this.users <= 0) { this.users = 0; clearTimeout(this.wait); this.wait = setTimeout(() => this.clear(), 20_000) } }
}
export const REEL = new Reel()
