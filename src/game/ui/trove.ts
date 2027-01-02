/* Everything that moves when a chest opens, on one canvas over the whole screen: the chest drops in, strains against its lock, bursts, and stands open in its own light.
   Rewards.tsx decides what happens when, this only shows it. Shapes are flat and hard-edged like the rest of the art. Big soft pictures are made once and then reused,
   and nothing waits for a drawing while it plays. */
import { BOX, type Grade, type Layers, layers } from './chest'
import { fine, isDesk } from '../../lib/desk'

const TAU = Math.PI * 2, INK = '#0b0814', r = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number) => Math.max(0, Math.min(1, v)), out = (t: number) => 1 - (1 - clamp(t)) ** 3
const noise = (n: number) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s) }
type Kind = 'coin' | 'star' | 'shard' | 'puff' | 'mote' | 'pull'
interface Bit { k: Kind; x: number; y: number; vx: number; vy: number; s: number; a: number; va: number; t: number; life: number; c: string; floor: number }
interface Ring { t: number; life: number; c: string; size: number; flat: number; line: number; x?: number; y?: number }
/** How long the chest falls before it lands, and how long each colour of the build-up lasts, in milliseconds. */
export const DROP = 430, STEP = 340
const MOST = 170

/** How many dots the light of a chest may have: in a large window every one of them is filled again for each picture. */
let most = 32e5; const MODEST = 15e5

export class Trove {
  private g: CanvasRenderingContext2D; private w = 0; private h = 0; private d = 1; private id = 0; private last = 0; private t = 0; private gone = false
  private at = { x: 0, y: 0, w: 200, a: 1 }; private to = { x: 0, y: 0, w: 200, a: 1 }; private set = false
  private art: Layers | null = null; private bits: Bit[] = []; private rings: Ring[] = []; private pics = new Map<string, HTMLCanvasElement>()
  private gems = false; private phase: 'none' | 'drop' | 'wait' | 'charge' | 'open' = 'none'; private since = 0; private colors = ['#ffffff']; private step = -1; private rank = 0
  private sq = 0; private vs = 0; private lid = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, on: true }; private flash = 0; private hold = 0; private due = 0; private ran = 0; private late = 0

  constructor(private cv: HTMLCanvasElement, private still: boolean) { this.g = cv.getContext('2d')!; if (!still) this.id = requestAnimationFrame(this.tick) }
  stop() { this.gone = true; cancelAnimationFrame(this.id); for (const c of [this.cv, ...this.pics.values()]) c.width = c.height = 0; this.pics.clear() }
  /** The size of the screen, and where the chest stands: the middle of its foot and its width. It glides there. */
  place(w: number, h: number, x: number, y: number, size: number) {
    const d = Math.min(1.75, fine(), Math.sqrt(most / (w * h || 1))), W = Math.round(w * d), H = Math.round(h * d); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H }
    this.w = w; this.h = h; this.d = d; this.to = { x, y, w: Math.max(60, size), a: size < 70 ? 0 : 1 }; if (!this.set || this.still) { this.at = { ...this.to }; this.set = true } if (this.still) this.draw()
  }
  /** Where the light comes out, in pixels of the screen. */
  mouth() { return { x: this.to.x, y: this.to.y - (BOX.floor - BOX.seam) * this.to.w / BOX.w } }
  /** A closed chest falls in. */
  drop(grade: Grade) { this.gems = grade === 'daily'; layers(grade).then(a => { this.art = a; if (this.still) this.draw() }, () => {}); this.go('drop'); this.lid = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, on: true }; this.step = -1; this.sq = this.vs = 0 }
  /** It shakes harder and harder while light climbs from the plainest colour to that of the best thing inside. */
  charge(colors: string[]) { this.colors = colors; this.step = -1; this.go('charge') }
  /** The lid flies off. rank: 0 for plain things to 4 for legends. */
  burst(color: string, rank: number) {
    this.colors = [color]; this.rank = rank; this.go('open'); if (this.still) { this.lid.on = false; this.draw(); return }
    const u = this.at.w, m = this.mouth(); this.hold = .07; this.sq = .34; this.vs = -9; this.flash = 1; Object.assign(this.lid, { vx: r(-.5, .5) * u, vy: -(6.5 + rank * .3) * u, va: r(5, 8) * (Math.random() < .5 ? -1 : 1) })
    this.bits = this.bits.filter(b => b.k !== 'pull'); for (let i = 0; i < 2 + (rank > 1 ? 1 : 0) + (rank > 3 ? 1 : 0); i++) this.rings.push({ t: -i * .11, life: .62, c: i % 2 ? '#ffffff' : color, size: u * (1.5 + i * .35 + rank * .12), flat: i === 1 ? .95 : .3, line: 12 - i * 2 })
    this.spray('coin', [16, 20, 26, 34, 42][rank], m.x, m.y, { up: 1, speed: u * 3.5, size: u * .1, colors: ['#f0ae2e'], life: 2.3 }); this.spray('star', [12, 16, 22, 30, 40][rank], m.x, m.y, { speed: u * 3, size: u * .085, colors: [color, '#ffffff', '#ffe07a'], life: 1.2 }); this.spray('shard', [8, 12, 16, 22, 28][rank], m.x, m.y, { speed: u * 3.8, size: u * .07, colors: [color, '#ffffff'], life: .8 }); this.spray('puff', 12, this.at.x, this.at.y, { flat: 1, speed: u * 1.8, size: u * .11, colors: ['#98a4c8'], life: .6 }); this.quake(5 + rank * 2.5, 420 + rank * 60)
  }
  /** A find appears: a second, smaller burst around it. */
  pop(x: number, y: number, color: string, rank: number) {
    if (this.still) return; const u = Math.min(300, this.w * .7); this.colors = [color]; this.rings.push({ t: 0, life: .5, c: color, size: u * (.75 + rank * .12), flat: 1, line: 9, x, y }); this.due = r(.1, .3)
    this.spray('star', 8 + rank * 6, x, y, { speed: u * (1.4 + rank * .3), size: u * .075, colors: [color, '#ffffff', '#ffe07a'], life: .9 }); this.spray('shard', 6 + rank * 4, x, y, { speed: u * (1.8 + rank * .3), size: u * .06, colors: [color, '#ffffff'], life: .6 }); if (rank > 2) this.quake(4 + rank, 320)
    if (!this.sq) this.vs = 3
  }

  private go(p: Trove['phase']) { this.phase = p; this.since = 0 }
  /** Shakes the chest and its light, never the words and buttons on top. It comes a little closer meanwhile, so no edge shows. */
  private quake(px: number, ms: number) { const n = 9; this.cv.animate(Array.from({ length: n + 1 }, (_, i) => { const k = i === n ? 0 : px * (1 - i / n), a = noise(i + px) * TAU; return { transform: `translate(${Math.cos(a) * k}px, ${Math.sin(a) * k}px) scale(${1 + k * 2.2 / this.w})` } }), { duration: ms }) }
  private spray(k: Kind, n: number, x: number, y: number, o: { up?: 1; flat?: 1; speed: number; size: number; colors: string[]; life: number }) {
    for (let i = 0; i < n && this.bits.length < MOST; i++) { const a = o.up ? r(-Math.PI * .78, -Math.PI * .22) : o.flat ? (i % 2 ? 0 : Math.PI) + r(-.22, .1) * (i % 2 ? 1 : -1) : (i + r(-.4, .4)) / n * TAU, v = o.speed * r(.45, 1.05); this.bits.push({ k, x: x + (o.up ? r(-.2, .2) * this.at.w : 0), y, vx: Math.cos(a) * v * (o.up ? .8 : 1), vy: Math.sin(a) * v, s: o.size * r(.65, 1.2), a: r(0, TAU), va: r(-9, 9), t: 0, life: o.life * r(.7, 1.1), c: o.colors[i % o.colors.length], floor: this.at.y + r(-.03, .16) * this.at.w }) }
  }
  private tick = (now: number) => {
    if (this.gone) return; this.id = requestAnimationFrame(this.tick); const dt = Math.min(.05, (now - this.last) / 1000)
    // Once it only stands there glowing, half the pictures are enough.
    if (document.hidden || !this.w || this.phase === 'open' && this.since > 4 && !this.rings.length && dt < .03) return
    // A computer that does not keep up gets a coarser light, and keeps it until the app is opened again.
    if (most > MODEST && !(this.phase === 'open' && this.since > 4) && ++this.ran > 8) { if (now - this.last > 30) this.late++; if (this.ran >= 38) { if (this.late > 15) { most = MODEST; if (this.w * this.h * this.d ** 2 > MODEST) this.place(this.w, this.h, this.to.x, this.to.y, this.to.w) } this.ran = 8; this.late = 0 } }
    this.last = now; this.move(dt); this.draw()
  }
  private move(dt: number) {
    this.t += dt; if (this.hold > 0) { this.hold -= dt; return } this.since += dt; const A = this.at, T = this.to, k = 1 - Math.exp(-dt * 9), u = A.w; A.x += (T.x - A.x) * k; A.y += (T.y - A.y) * k; A.w += (T.w - A.w) * k; A.a += (T.a - A.a) * k
    if (this.phase === 'drop' && this.since > DROP / 1000) { this.go('wait'); this.vs = 7.5; this.spray('puff', 14, A.x, A.y, { flat: 1, speed: u * 1.7, size: u * .12, colors: ['#98a4c8'], life: .6 }); this.spray('shard', 6, A.x, A.y, { up: 1, speed: u * 1.6, size: u * .05, colors: ['#8d98c8'], life: .6 }); this.rings.push({ t: 0, life: .4, c: '#ffffff', size: u * 1.2, flat: .22, line: 5 }); this.quake(6, 260) }
    // Waiting, it gives a kick now and then, as if something wants out.
    if (this.phase === 'wait' && this.since > 1.1) { this.since = 0; this.vs = 3.4; this.spray('mote', 3, A.x, A.y - u * .35, { up: 1, speed: u * .5, size: u * .05, colors: ['#ffe07a'], life: 1 }) }
    if (this.phase === 'charge') {
      const s = Math.min(this.colors.length - 1, Math.floor(this.since * 1000 / STEP)); if (s !== this.step) { this.step = s; this.vs = 5 + s * 1.3; this.rings.push({ t: 0, life: .42, c: this.colors[s], size: u * (1 + s * .14), flat: .9, line: 6 + s }); this.spray('star', 5 + s * 3, A.x, A.y - u * .36, { speed: u * (1.5 + s * .3), size: u * .07, colors: [this.colors[s], '#ffffff'], life: .6 }); this.quake(2 + s * 1.2, 200) }
      if (this.bits.length < MOST && Math.random() < dt * 48) { const a = r(0, TAU), q = u * r(.8, 1.2), m = this.mouth(); this.bits.push({ k: 'pull', x: m.x + Math.cos(a) * q, y: m.y + Math.sin(a) * q, vx: m.x, vy: m.y, s: u * r(.03, .06), a, va: q, t: 0, life: r(.3, .45), c: this.colors[s], floor: 0 }) }
    }
    if (this.phase === 'open') {
      const L = this.lid; if (L.on) { L.x += L.vx * dt; L.y += L.vy * dt; L.vy += u * 9 * dt; L.a += L.va * dt; if (this.since > .9 || L.y < -this.h - u) L.on = false }
      this.due -= dt; if (this.due < 0 && A.a > .5) { this.due = r(.12, .3) / (1 + this.rank * .3); this.spray('mote', 1, A.x, A.y - u * .38, { up: 1, speed: u * .75, size: u * .055, colors: [this.colors[0]], life: 1.6 }) }
    }
    this.flash = Math.max(0, this.flash - dt * 3.6); this.vs += (-this.sq * 420 - this.vs * 13) * dt; this.sq += this.vs * dt; if (Math.abs(this.sq) < .001 && Math.abs(this.vs) < .02) this.sq = this.vs = 0
    for (const b of this.bits) {
      b.t += dt; if (b.k === 'pull') continue; const drag = b.k === 'coin' ? .4 : b.k === 'mote' ? .6 : 3.4, f = Math.exp(-drag * dt); b.vx *= f; b.vy *= f; b.vy += u * (b.k === 'coin' ? 7.5 : b.k === 'star' ? 1.2 : b.k === 'shard' ? 2 : b.k === 'puff' ? -.3 : -.12) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt
      if (b.k === 'coin' && b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -.42; b.vx *= .6; b.va *= .6; if (b.vy > -40) b.vy = b.vx = b.va = 0 }
    }
    this.bits = this.bits.filter(b => b.t < b.life && b.y < this.h + 60); for (const q of this.rings) q.t += dt; this.rings = this.rings.filter(q => q.t < q.life)
  }

  /** A picture that is made once. */
  private pic(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) { let c = this.pics.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); this.pics.set(key, c) } return c }
  /** Rays with hard sides that lose themselves in the distance. */
  private fan(c: string) { const n = isDesk() ? 1200 : 480; return this.pic('fan' + c, n, n, g => { g.scale(n / 480, n / 480); g.translate(240, 240); const f = g.createRadialGradient(0, 0, 20, 0, 0, 240); f.addColorStop(0, c); f.addColorStop(.45, c + 'b0'); f.addColorStop(1, c + '00'); g.fillStyle = f; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = i % 2 ? .07 : .13; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - s) * 240, Math.sin(a - s) * 240); g.lineTo(Math.cos(a + s) * 240, Math.sin(a + s) * 240); g.fill() } }) }
  private glow(c: string) { const n = isDesk() ? 384 : 128; return this.pic('glow' + c, n, n, g => { g.scale(n / 128, n / 128); const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, c); f.addColorStop(.4, c + '80'); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(0, 0, 128, 128) }) }
  private gem(i: number) { return this.pic('gem' + i, 64, 64, g => { const k = [1, .78, .42, .2][i], f = (l: number[][], c: string) => { g.fillStyle = c; g.beginPath(); for (const [x, y] of l) g.lineTo(32 + x * k, 32 + y); g.fill() }; f([[-17, -27], [17, -27], [32, -6], [0, 30], [-32, -6]], INK); f([[-14, -22], [14, -22], [26, -5], [0, 24], [-26, -5]], '#d61f56'); f([[-26, -5], [-11, -5], [0, 24]], '#8a0f3e'); f([[-14, -22], [14, -22], [11, -5], [-11, -5]], '#ff5c86'); f([[14, -22], [26, -5], [11, -5]], '#ffb3c6') }) }
  private coin(i: number) { if (this.gems) return this.gem(i); return this.pic('coin' + i, 64, 64, g => { const k = [1, .78, .42, .16][i], e = (rx: number, ry: number, c: string, x = 32) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, 32, rx, ry, 0, 0, TAU); g.fill() }; e(30 * k + 2, 31, INK); e(26 * k, 26, '#a4611a'); e(25 * k, 25, '#f0ae2e', 32 + 1.5 * k); if (i < 3) { e(17 * k, 17, '#ffe07a', 32 + 1.5 * k); e(11 * k, 11, '#f0ae2e', 32 + 1.5 * k) } }) }

  private draw() {
    const { g, w, h, d, at: A } = this, u = A.w, z = u / BOX.w, my = A.y - (BOX.floor - BOX.seam) * z, c = this.phase === 'charge' ? this.colors[Math.max(0, this.step)] : this.colors[0], open = this.phase === 'open', k = this.phase === 'charge' ? clamp(this.since * 1000 / (this.colors.length * STEP)) : 0; if (!w) return
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = A.a
    const fall = this.phase === 'drop' ? (1 - clamp(this.since / (DROP / 1000)) ** 2) : 0, y = A.y - fall * (A.y + u * .3), near = 1 - fall
    // the light behind it
    const big = open ? out(this.since / .25) : k * .75, soft = open ? Math.max(.42, 1 - this.since * .5) : k
    if (big > 0) { const F = this.fan(c), R = (isDesk() ? Math.max(u * 1.5, Math.min(w * .5, h * 1.05)) * (.8 + this.rank * .09) : u * (1.5 + this.rank * .12)) * big; for (const [n, m] of [[1, 1], [-.6, .72]]) { g.save(); g.translate(A.x, my); g.rotate(this.t * .22 * n); g.globalAlpha = A.a * soft * m; g.drawImage(F, -R, -R, R * 2, R * 2); g.restore() } g.globalAlpha = A.a * soft * .8; const q = u * 1.1 * big; g.drawImage(this.glow(c), A.x - q, my - q, q * 2, q * 2) }
    // the shadow under it
    g.globalAlpha = A.a * (.25 + near * .5); g.fillStyle = '#05040c'; g.beginPath(); g.ellipse(A.x, A.y - 2, u * .47 * (.5 + near * .5), u * .075 * (.5 + near * .5), 0, 0, TAU); g.fill()
    for (const q of this.rings) if (q.t > 0) this.ring(q, A.y - u * .04)
    // the chest: squashed by blows, trembling under pressure
    const wild = k * k, sx = 1 + this.sq * .55, sy = 1 - this.sq, jx = (noise(Math.floor(this.t * 40)) - .5) * 12 * wild * z, tilt = Math.sin(this.t * 47) * .055 * wild, stretch = this.phase === 'drop' ? .08 : 0
    g.save(); g.globalAlpha = A.a; g.translate(A.x + jx, y); g.rotate(tilt); g.scale(sx * (1 - stretch), sy * (1 + stretch)); const X = -BOX.w / 2 * z, Y = -BOX.floor * z, W = BOX.w * z, H = BOX.h * z, gap = (k * 9 + (k > 0 ? Math.max(0, Math.sin(this.t * 30)) * 4 * k : 0)) * z
    if (this.art) g.drawImage(this.art.body, X, Y, W, H)
    if (open) this.pillar(c, z)
    if (this.art && !open) {
      if (k > 0) this.leak(c, k, z, gap); g.save(); g.translate(0, -gap); g.rotate(Math.sin(this.t * 39) * .035 * wild); g.drawImage(this.art.lid, X, Y, W, H); g.restore()
      // the lock holds on while the lid pulls, and its eyes light up
      g.drawImage(this.art.lock, X, Y, W, H)
      if (k > 0) { g.globalAlpha = A.a * clamp(k * 3); for (const [ex, ey] of BOX.eyes) { const px = (ex - 100) * z, py = (ey - BOX.floor) * z, q = 14 * z, f = ex < 100 ? 1 : -1; g.drawImage(this.glow(c), px - q, py - q, q * 2, q * 2); g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[-1.8, -4.3], [4.5, .3], [2.5, 3.5], [-2, 3.5], [-4, 0]]) g.lineTo(px + x * z * f, py + y * z); g.fill() } }
    }
    g.restore()
    if (open && this.lid.on && this.art) { const L = this.lid, cy = (70 - BOX.floor) * z; g.save(); g.globalAlpha = 1; g.translate(A.x + L.x, A.y + cy + L.y); g.rotate(L.a); g.drawImage(this.art.lid, X, Y - cy, W, H); g.restore() }
    for (const b of this.bits) this.bit(b)
    if (this.flash > 0) { const f = this.flash, R = Math.max(w, h) * (1.1 - f * .3); g.globalAlpha = f * f * .85; g.drawImage(this.glow('#ffffff'), A.x - R, my - R, R * 2, R * 2); g.globalAlpha = f * f * .35; g.fillStyle = c; g.fillRect(0, 0, w, h) } g.globalAlpha = 1
  }
  /** Spikes of light out of the gap under the lid. */
  private leak(c: string, k: number, z: number, gap: number) {
    const g = this.g, y = (BOX.lip - BOX.floor) * z, half = 80 * z, n = 13, f = Math.floor(this.t * 18)
    for (const [col, q] of [[c, 1], ['#ffffff', .5]] as const) { g.fillStyle = col; g.fillRect(-half, y - gap, half * 2, gap + 4 * z); for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = Math.PI / 2 - u * 1.45, l = (30 + noise(i * 7 + f) * 75) * k * z * q * (.55 + Math.abs(u) * .75), x = u * half, s = 6 * z * q; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + s, y); g.fill() } }
  }
  /** The column of light that stands in the open chest: three flat tones, wide at first and then calm. */
  private pillar(c: string, z: number) {
    const g = this.g, t = this.since, grow = out(t / .16), calm = .5 + .5 * Math.exp(-t * 1.6), y = (BOX.seam - 5 - BOX.floor) * z, top = y - (this.at.y + 40) * grow, a = this.at.a, fade = g.createLinearGradient(0, y, 0, top); fade.addColorStop(0, c); fade.addColorStop(.5, c + '99'); fade.addColorStop(1, c + '00'); const white = g.createLinearGradient(0, y, 0, top); white.addColorStop(0, '#ffffff'); white.addColorStop(.6, '#ffffff55'); white.addColorStop(1, '#ffffff00')
    for (const [q, al, col, n] of [[1, .4, fade, 5], [.68, .5, fade, 7], [.34, .75, white, 9]] as const) { const b = 66 * z * q, s = (66 + 95 * calm) * z * q * (1 + Math.sin(this.t * n) * .05); g.globalAlpha = a * al * (.35 + calm * .65); g.fillStyle = col; g.beginPath(); g.moveTo(-b, y); g.lineTo(-s, top); g.lineTo(s, top); g.lineTo(b, y); g.fill() } g.globalAlpha = a
  }
  private ring(q: Ring, y: number) { const g = this.g, k = out(q.t / q.life), R = q.size * (.15 + k * .85); g.globalAlpha = 1 - (q.t / q.life) ** 2; g.strokeStyle = q.c; g.lineWidth = Math.max(.5, q.line * (1 - k * .85)); g.beginPath(); g.ellipse(q.x ?? this.at.x, q.y ?? (q.flat > .5 ? y - this.at.w * .32 : y), R, R * q.flat, 0, 0, TAU); g.stroke() }
  private bit(b: Bit) {
    const g = this.g, p = b.t / b.life, end = clamp((1 - p) * 4); g.globalAlpha = 1
    if (b.k === 'pull') { const q = b.va * (1 - p * p), x = b.vx + Math.cos(b.a) * q, y = b.vy + Math.sin(b.a) * q, l = b.s * 5 * p + 2; g.strokeStyle = b.c; g.lineWidth = b.s * .45; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b.a) * l, y + Math.sin(b.a) * l); g.stroke(); return }
    if (b.k === 'coin') { const s = b.s * 1.15 * end, i = Math.min(3, Math.floor((1 - Math.abs(Math.cos(b.a))) * 4)); g.save(); g.translate(b.x, b.y - s * .6); g.rotate(b.vx * .0012); g.drawImage(this.coin(i), -s, -s, s * 2, s * 2); g.restore(); return }
    g.fillStyle = b.c; g.beginPath(); if (b.k === 'puff') { const q = b.s * Math.sin(Math.PI * clamp(.25 + p * .75)); g.ellipse(b.x, b.y - q * .5, q, q * .8, 0, 0, TAU); g.fill(); g.fillStyle = '#eef2ff'; g.beginPath(); g.ellipse(b.x + q * .16, b.y - q * .68, q * .7, q * .5, 0, 0, TAU); g.fill(); return }
    const s = b.s * (b.k === 'mote' ? Math.sin(Math.PI * clamp(p)) : end), n = b.k === 'shard' ? 3 : 8, turn = b.k === 'mote' ? 0 : b.a
    for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, q = n === 3 ? s * [1.5, .5, .5][i] : i % 2 ? s * .3 : s; g.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q) } g.fill()
  }
}
