/* The place a pet steps into when it is found or takes on a greater form: a world with a near and a far side, on three canvases with the pet between them.
   Far: the realm it belongs to, in the one colour it stands out from, painted once. Behind: shafts of light, a circle on the ground and the back of a turning column of light.
   In front: the near half of that column and of everything that circles it. So the light goes round the pet, where flat rays only stood behind it.
   Shapes have hard edges like the rest of the art. Big pictures are made once and then reused. Pets.tsx decides what happens when, this only shows it. */
import { fine } from '../../lib/desk'
const TAU = Math.PI * 2, r = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number) => Math.max(0, Math.min(1, v)), out = (t: number) => 1 - (1 - clamp(t)) ** 3
/** How flat a circle on the ground looks from where we stand. */
const FLAT = .27
/** How long the light gathers before the pet is there, in milliseconds. */
export const GATHER = 1150
/** own: the colour of the place, deep: its shade, light: the colour of the magic, hues: what flies about. */
export interface Hues { own: string; deep: string; light: string; hues: string[] }
/** Something in the air, in room around the pet: a is the way round, q how far out, y how high. Of everything, only sin(a) says whether it is in front. */
interface Mote { a: number; va: number; q: number; vq: number; y: number; vy: number; g: number; s: number; t: number; life: number; c: string; k: 'star' | 'shard' | 'puff' | 'streak' }
interface Wave { t: number; life: number; size: number; line: number; c: string }
const MOST = 110

export class Summon {
  private b: CanvasRenderingContext2D; private f: CanvasRenderingContext2D; private w = 0; private h = 0; private d = 1; private x = 0; private y = 0; private u = 200; private id = 0; private last = 0; private t = 0
  private since = 0; private phase: 'gather' | 'there' = 'gather'; private motes: Mote[] = []; private waves: Wave[] = []; private pics = new Map<string, HTMLCanvasElement>(); private due = 0; private gone = false; private scene: HTMLImageElement | HTMLCanvasElement | null = null
  /** rank: 0 for a pet that was found, 1 and 2 for its greater forms, which bring more light. */
  constructor(private far: HTMLCanvasElement, private back: HTMLCanvasElement, private front: HTMLCanvasElement, private is: Hues, private rank: number, still: string, private calm: boolean, wide?: Promise<HTMLCanvasElement>) {
    this.b = back.getContext('2d')!; this.f = front.getContext('2d')!; if (calm) this.phase = 'there'
    const i = new Image(), take = (x: HTMLImageElement | HTMLCanvasElement) => { if (this.gone) return; this.scene = x; this.paint() }; i.onload = () => { if (!(this.scene instanceof HTMLCanvasElement)) take(i) }; i.src = still; wide?.then(take, () => {}) // on a computer the small still is there first and the sharp one follows
    if (!calm) this.id = requestAnimationFrame(this.tick)
  }
  stop() { this.gone = true; cancelAnimationFrame(this.id); for (const c of [this.far, this.back, this.front, ...this.pics.values()]) c.width = c.height = 0; this.pics.clear() }
  /** The size of the screen, the spot on the ground where the pet stands, and how wide the pet is. */
  place(w: number, h: number, x: number, y: number, size: number) {
    const d = Math.min(1.5, fine()); if (w === this.w && h === this.h && x === this.x && y === this.y && size === this.u) return
    Object.assign(this, { w, h, x, y, d, u: size }); for (const c of [this.far, this.back, this.front]) { c.width = Math.round(w * d); c.height = Math.round(h * d) } this.paint(); this.draw()
  }
  /** It is there: the ground shakes off a wave of light, and everything that was drawn in flies out again, some of it past us. */
  arrive() {
    this.phase = 'there'; this.since = 0; if (this.calm) { this.draw(); return } const { is, rank } = this, n = 1 + rank * .3
    this.motes = this.motes.filter(m => m.vq >= 0); for (let i = 0; i < 3 + rank; i++) this.waves.push({ t: -i * .13, life: .8, size: 1.5 + i * .4 + rank * .2, line: 15 - i * 3, c: i % 2 ? '#ffffff' : is.light })
    this.spray(26 * n, 'shard', { q: .1, vq: [1.1, 2.9], vy: [.5, 2.6], g: 3.4, s: [.05, .11], life: 1.1 }); this.spray(20 * n, 'star', { q: .15, vq: [.5, 1.8], vy: [.3, 2], g: 1.2, s: [.05, .12], life: 1.5 }); this.spray(18, 'puff', { q: .5, vq: [.7, 1.5], vy: [0, .12], g: 0, s: [.03, .075], life: .65 })
    for (let i = 0; i < 4 + rank; i++) this.motes.push({ a: i * 1.7, va: r(4.6, 6.2), q: r(.5, .74), vq: .04, y: i * .05, vy: r(.55, .95), g: 0, s: .05, t: -i * .09, life: 1.5, c: is.hues[i % is.hues.length], k: 'streak' })
  }
  private spray(n: number, k: Mote['k'], o: { q: number; vq: [number, number]; vy: [number, number]; g: number; s: [number, number]; life: number }) { const { is } = this; n = Math.round(n); for (let i = 0; i < n && this.motes.length < MOST; i++) this.motes.push({ k, a: (i + r(-.4, .4)) / n * TAU, va: r(-.3, .3), q: o.q, vq: r(...o.vq), y: k === 'puff' ? .03 : r(.1, .5), vy: r(...o.vy), g: o.g, s: r(...o.s), t: 0, life: o.life * r(.7, 1.1), c: k === 'puff' ? is.light : i % 4 === 3 ? '#ffffff' : is.hues[i % is.hues.length] }) }
  private tick = (now: number) => {
    if (this.gone) return; this.id = requestAnimationFrame(this.tick); const dt = (now - this.last) / 1000
    // Once it only stands in its light, half the pictures are enough.
    if (document.hidden || !this.w || this.phase === 'there' && this.since > 2.5 && dt < .03) return
    this.last = now; this.move(Math.min(.05, dt)); this.draw()
  }
  private move(dt: number) {
    this.t += dt; this.since += dt; this.due -= dt; const { is } = this
    if (this.phase === 'gather') { if (this.due < 0) { this.due = .035; this.motes.push({ k: Math.random() < .3 ? 'streak' : 'star', a: r(0, TAU), va: r(3.4, 5), q: r(.95, 1.4), vq: -r(1.1, 1.5), y: r(.05, 1), vy: 0, g: 0, s: r(.03, .06), t: 0, life: .85, c: is.hues[Math.floor(r(0, is.hues.length))] }) } }
    else if (this.due < 0) { this.due = .16 - this.rank * .03; this.motes.push({ k: 'star', a: r(0, TAU), va: r(.5, 1), q: r(.42, .95), vq: 0, y: 0, vy: r(.22, .45), g: 0, s: r(.03, .07), t: 0, life: r(2.2, 3.4), c: Math.random() < .3 ? '#ffffff' : is.hues[Math.floor(r(0, is.hues.length))] }) }
    for (const m of this.motes) { m.t += dt; if (m.t < 0) continue; m.a += m.va * dt; if (m.g || m.k === 'puff') m.vq *= Math.exp(-dt * 1.6); m.q = Math.max(.06, m.q + m.vq * dt); m.vy -= m.g * dt; m.y += m.vy * dt; if (m.y < 0) { m.y = 0; m.vy *= -.35; m.vq *= .5 } }
    this.motes = this.motes.filter(m => m.t < m.life); for (const q of this.waves) q.t += dt; this.waves = this.waves.filter(q => q.t < q.life)
  }

  private pic(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) { let c = this.pics.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); this.pics.set(key, c) } return c }
  /** Shafts of light, no two alike: long and short, broad and thin, each with a bright heart. They lose themselves in the distance. */
  private shafts() {
    return this.pic('shafts', 640, 640, g => {
      g.translate(320, 320); let a = 0; const ray = (a: number, half: number, far: number, c: string) => { const f = g.createRadialGradient(0, 0, 30, 0, 0, far); f.addColorStop(0, c + 'e0'); f.addColorStop(.5, c + '70'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - half) * far, Math.sin(a - half) * far); g.lineTo(Math.cos(a + half) * far, Math.sin(a + half) * far); g.fill() }
      for (const [gap, half, far] of [[.34, .15, 320], [.5, .06, 210], [.33, .1, 280], [.52, .19, 300], [.44, .05, 190], [.36, .12, 320], [.55, .08, 230], [.42, .17, 290], [.5, .05, 200], [.4, .11, 310], [.5, .07, 220], [.42, .15, 300], [.5, .06, 200]]) { a += gap * 1.085; ray(a, half, far, this.is.light); ray(a + half * .25, half * .4, far * .8, '#ffffff') }
    })
  }
  private glow() { return this.pic('glow', 128, 128, g => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, this.is.light); f.addColorStop(.4, this.is.light + '80'); f.addColorStop(1, this.is.light + '00'); g.fillStyle = f; g.fillRect(0, 0, 128, 128) }) }
  /** The circle on the ground, seen from straight above: two bands with cut stones between them, as on the chain of a streak. */
  private circle() {
    return this.pic('circle', 512, 512, g => {
      g.translate(256, 256); const c = this.is.light, band = (R: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke() }, stone = (R: number, l: number, w: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(R - w, 0); g.lineTo(R, -l); g.lineTo(R + w, 0); g.lineTo(R, l); g.fill() }
      g.fillStyle = c + '30'; g.beginPath(); g.arc(0, 0, 246, 0, TAU); g.fill(); band(238, 14, c); band(238, 4, '#ffffff'); band(166, 8, c)
      for (let i = 0; i < 14; i++) { g.save(); g.rotate(i / 14 * TAU); if (i % 2) stone(202, 12, 12, c); else { stone(202, 34, 23, c); stone(202, 19, 11, '#ffffff') } g.restore() }
      for (let i = 0; i < 28; i++) { g.save(); g.rotate((i + .5) / 28 * TAU); g.fillStyle = c; g.beginPath(); g.moveTo(150, -6); g.lineTo(i % 2 ? 118 : 96, 0); g.lineTo(150, 6); g.fill(); g.restore() }
    })
  }
  /** One pane of the column of light: bright at the ground, gone at the top. */
  private pane() { return this.pic('pane', 32, 256, g => { const f = g.createLinearGradient(0, 256, 0, 0); f.addColorStop(0, this.is.light + 'd0'); f.addColorStop(.4, this.is.light + '60'); f.addColorStop(1, this.is.light + '00'); g.fillStyle = f; g.fillRect(0, 0, 32, 256) }) }

  /** The world behind, once: the realm in one colour, lit around the pet and dark towards the edges and under the words. */
  private paint() {
    const { far: cv, scene, w, h, d, x, y, u, is } = this, g = cv.getContext('2d')!; if (!w) return
    g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = is.deep; g.fillRect(0, 0, w, h)
    let foot = h; if (scene) { const k = Math.max(y / .8 / scene.height, w / scene.width, (h - y) / .2 / scene.height * .55), W = scene.width * k, H = scene.height * k; foot = y + H * .2; g.imageSmoothingQuality = 'high'; g.drawImage(scene, x - W * .5, y - H * .8, W, H); g.globalCompositeOperation = 'color'; g.fillStyle = is.own; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over' }
    const R = Math.max(w * .5, u * 1.9), l = g.createRadialGradient(x, y - u * .5, u * .2, x, y - u * .5, R); l.addColorStop(0, is.own + 'b0'); l.addColorStop(.5, is.own + '30'); l.addColorStop(1, is.own + '00'); g.fillStyle = l; g.fillRect(0, 0, w, h)
    const v = g.createRadialGradient(x, y - u * .4, u * .8, x, y - u * .4, Math.max(w, h) * .72); v.addColorStop(0, '#07081600'); v.addColorStop(1, '#070816e6'); g.fillStyle = v; g.fillRect(0, 0, w, h)
    const s = g.createLinearGradient(0, y + u * .08, 0, Math.min(foot - 4, y + u * .7)); s.addColorStop(0, '#07081600'); s.addColorStop(1, '#070816'); g.fillStyle = s; g.fillRect(0, y, w, h - y)
  }
  private draw() {
    const { b, f, w, h, d, x, y, u, t } = this; if (!w || this.gone) return; for (const g of [b, f]) { g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, w, h) }
    const there = this.phase === 'there', k = there ? 1 : clamp(this.since * 1000 / GATHER), boom = there && !this.calm ? 1 - out(this.since / .7) : 0, mid = y - u * .46, wide = u * (.62 + boom * .12) * (there ? 1 : out(k * 1.6)), tall = u * (there ? 1.35 + boom * .9 : k * 1.1)
    // shafts, in two depths that turn against each other
    const S = this.shafts(), rays = there ? 1 : k * k * .6; for (const [n, size, a] of [[.05, 2.25 + this.rank * .15, .5], [-.085, 1.5, .62]]) { const R = u * size * (there ? out(this.since / .35 + (this.calm ? 1 : 0)) : .6 + k * .2); b.save(); b.translate(x, mid); b.rotate(t * n); b.globalAlpha = a * rays; b.drawImage(S, -R, -R, R * 2, R * 2); b.restore() }
    const q = u * (.95 + boom * .5); b.globalAlpha = (there ? .62 : k * .7); b.drawImage(this.glow(), x - q, mid - q, q * 2, q * 2)
    // the shafts stand on the ground behind the pet, they do not go through it. What they throw on it lies flat.
    const cut = b.createLinearGradient(0, y - u * .34, 0, y); cut.addColorStop(0, '#0000'); cut.addColorStop(1, '#000'); b.globalAlpha = 1; b.globalCompositeOperation = 'destination-out'; b.fillStyle = cut; b.fillRect(0, y - u * .34, w, h); b.globalCompositeOperation = 'source-over'
    b.save(); b.translate(x, y); b.scale(1, FLAT); b.globalAlpha = .75 * k; b.drawImage(this.glow(), -wide * 2, -wide * 2, wide * 4, wide * 4); b.restore()
    // the circle on the ground, and a smaller one that turns the other way
    for (const [n, size, a] of [[.16, 1.42, .95], [-.3, .74, .6]]) { const R = wide * size; b.save(); b.translate(x, y); b.scale(1, FLAT); b.rotate(t * n + (1 - k) * 2); b.globalAlpha = a * Math.min(1, k * 2); b.drawImage(this.circle(), -R, -R, R * 2, R * 2); b.restore() }
    for (const p of this.waves) if (p.t > 0) { const e = out(p.t / p.life); b.globalAlpha = 1 - p.t / p.life; b.strokeStyle = p.c; b.lineWidth = p.line * (1 - e * .7); b.beginPath(); b.ellipse(x, y, u * p.size * e, u * p.size * e * FLAT, 0, 0, TAU); b.stroke() }
    // the column: panes on a drum that turns, so they are thin at its sides, broad in the middle, and half of them pass in front of the pet
    const P = this.pane(), N = 11; for (let i = 0; i < N; i++) { const a = i / N * TAU + t * .42, z = Math.sin(a), px = x + Math.cos(a) * wide, py = y + z * wide * FLAT, pw = Math.abs(Math.sin(a)) * wide * (i % 3 ? .2 : .34) + 2, ph = tall * (.6 + (i * 37 % 10) / 22), g = z > 0 ? f : b; g.globalAlpha = (z > 0 ? .15 : .75) * k + boom * .25; g.drawImage(P, px - pw / 2, py - ph, pw, ph) }
    for (const m of this.motes) if (m.t >= 0) this.mote(m)
    if (boom > .02) { f.globalAlpha = Math.min(.8, boom * boom); const q = u * 1.5; f.drawImage(this.glow(), x - q, mid - q, q * 2, q * 2) }
  }
  private mote(m: Mote) {
    const { x, y, u } = this, at = (a: number, q: number, h: number) => { const z = Math.sin(a) * q, near = 1 + z * .34; return [x + Math.cos(a) * q * u * near, y + z * u * FLAT - h * u * near, near, z] as const }, [px, py, near, z] = at(m.a, m.q, m.y), g = z > 0 ? this.f : this.b, v = m.t / m.life, size = m.s * u * (m.k === 'streak' ? 1 : Math.max(.3, near)) * (v > .6 ? (1 - v) / .4 : Math.min(1, m.t * 9))
    g.fillStyle = m.c; g.globalAlpha = z > 0 ? 1 : .8
    if (m.k === 'streak') { // a ribbon that winds round the pet: each piece belongs in front or behind by itself
      const n = 18, step = .075, go = (i: number) => { const a = i * step; return at(m.a - a, Math.max(.05, m.q - a * m.vq / m.va), Math.max(0, m.y - a * m.vy / m.va)) }, half = (i: number) => size * .42 * Math.min(1, i / 3.5) * (1 - i / n)
      for (let i = 0; i < n; i++) { const A = go(i), B = go(i + 1.12), c = A[3] > 0 ? this.f : this.b, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = (A[1] - B[1]) / L, ny = (B[0] - A[0]) / L, p = half(i) * A[2], q = half(i + 1) * A[2]; for (const [w, hue] of [[1, m.c], [.45, '#ffffff']] as const) { if (w < 1 && i > 9) continue; c.fillStyle = hue; c.globalAlpha = 1; c.beginPath(); c.moveTo(A[0] + nx * p * w, A[1] + ny * p * w); c.lineTo(B[0] + nx * q * w, B[1] + ny * q * w); c.lineTo(B[0] - nx * q * w, B[1] - ny * q * w); c.lineTo(A[0] - nx * p * w, A[1] - ny * p * w); c.fill() } }
      return
    }
    g.save(); g.translate(px, py); if (m.k === 'puff') { g.globalAlpha = .6; g.beginPath(); g.ellipse(0, 0, size * (1 + v), size * (.6 + v * .3), 0, 0, TAU); g.fill() }
    else if (m.k === 'shard') { g.rotate(m.a + m.t * 7); g.beginPath(); g.moveTo(0, -size); g.lineTo(size * .42, 0); g.lineTo(0, size); g.lineTo(-size * .42, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -size); g.lineTo(size * .42, 0); g.lineTo(0, 0); g.fill() }
    else { g.rotate(m.t * 1.4); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, l = i % 2 ? size * .26 : size; g.lineTo(Math.cos(a) * l, Math.sin(a) * l) } g.fill() }
    g.restore()
  }
}
