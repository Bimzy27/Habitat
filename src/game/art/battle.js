/* Shows a battle between two clans: the camera, both armies with their banners, and what flies between them. The fight itself is ../rules/battle.ts, which this only follows.
   Every fighter is a member in their own gear. muster.js draws the poses of each once, before it begins, and from then on they are only shown. */
import { figure } from './heroes.js'
import { backdrop } from './index.js'
import { bannerSheet } from './banner.js'
import { GY, HZ } from './util.js'
import { seeded, setup, step, STEP } from '../rules/battle'
import { held } from '../rules/stances'

const BITS = import.meta.glob('../../assets/scenery/*-bits.webp', { eager: true, query: '?url', import: 'default' }), LAND = import.meta.glob('../../assets/battle/ground-*.webp', { eager: true, query: '?url', import: 'default' })
/** The two places clans meet: the red sands and the frozen north. */
export const PLACES = [2, 4]
const REALM = { 2: { soil: ['#8a3430', '#6e2630', '#54202c'], turf: '#a8433a', dust: '#d98a5a', hz: 342 }, 4: { soil: ['#3a62a8', '#284a8c', '#1c3670'], turf: '#5b86c8', dust: '#cfe6ff', hz: 342 } }
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), INTRO = 3.2
export class Field {
  /** art: what gather() below brought. sides: whose army stands left and right. */
  constructor(cv, art, armies, seed) {
    this.cv = cv; this.g = cv.getContext('2d'); this.art = art; this.realm = art.realm; this.sheets = art.banners; this.sides = ['dawn', 'maw']; this.tufts = []; const r = seeded(9); for (let i = 0; i < 46; i++) this.tufts.push([(r() - .5) * 1700, r() * 1.25 - .1, Math.floor(r() * 3), .6 + r() * .6])
    this.size(); this.w = setup(armies, seed); this.t = -INTRO; this.fx = []; this.stuck = []; this.cam = { x: -360, v: 560 }; this.shake = 0; this.acc = 0; this.met = false; this.heard = []
    // One banner for about eight fighters. When a bearer falls, whoever is nearest takes it up.
    this.flags = []; for (const s of [0, 1]) { const own = this.w.all.filter(u => u.side === s && !u.bench), melee = own.filter(u => u.st === 'melee'), n = Math.max(1, Math.round(own.length / 9)), from = melee.length >= n ? melee : own; for (let i = 0; i < n; i++) this.flags.push({ s, by: from[Math.floor((i + .5) / n * from.length)], big: !i }) }
    for (const u of this.w.all) { u.dir = u.side ? -1 : 1; u.px = u.x; u.py = u.y; u.step = Math.abs(u.id * .37 % 1); u.dir = u.side ? -1 : 1 }
  }
  size() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; const w = Math.round(r.width * d), h = Math.round(r.height * d); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h } this.d = d }
  /** Goes on by dt seconds, at most a few steps of the fight. */
  go(dt) {
    const w = this.w; this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.5); if (this.t > 0) this.acc += dt
    while (this.acc >= STEP) {
      this.acc -= STEP; for (const u of w.all) { u.px = u.x; u.py = u.y } step(w)
      for (const e of w.events) {
        if (!this.met && e.st === 'melee') { this.met = true; this.shake = 1; this.heard.push('clash') }
        if (e.k === 'hit') { this.heard.push(e.crit ? 'crit' : e.st); this.fx.push({ k: 'spark', x: e.x, y: e.y, t: this.t, st: e.st, crit: e.crit }); if (e.crit) this.fx.push({ k: 'num', x: e.x, y: e.y, t: this.t, d: e.d }); if (e.st === 'ranged' && e.on % 3 === 0 && this.stuck.length < 26) this.stuck.push([e.x + (e.by % 9 - 4) * 5, e.y, e.by % 5]) }
        else { this.fx.push({ k: 'puff', x: e.x, y: e.y, t: this.t }); for (const f of this.flags) if (f.by.id === e.on) { let near = null, d = 1e9; for (const u of w.all) if (u.side === f.s && u.hp > 0 && !u.bench && !this.flags.some(o => o !== f && o.by === u)) { const q = Math.hypot(u.x - e.x, (u.y - e.y) * 170); if (q < d) { d = q; near = u } } if (near) { f.by = near; f.up = this.t } else f.lost = f.lost ?? this.t } }
      }
    }
    this.fx = this.fx.filter(f => this.t - f.t < 1.1); this.look(dt)
  }
  look(dt) {
    const c = this.cam, live = this.w.all.filter(u => u.hp > 0 && !u.bench), wide = this.W / this.H, most = clampTo(640 * wide, 980, 1300); let x, v
    if (this.t < -1.5) { x = -390; v = clampTo(most * .62, 480, 700) } else if (this.t < 0) { x = 390; v = clampTo(most * .62, 480, 700) }
    else { let a = 1e9, b = -1e9, m = 0; for (const u of live) { a = Math.min(a, u.x); b = Math.max(b, u.x); m += u.x } m /= live.length || 1; x = this.t < 3 ? 0 : (a + b) / 4 + m / 2; v = clampTo((b - a) + 210, 600, most) }
    const k = this.t < 0 ? 3.4 : 2.2; c.x = ease(c.x, x, k, dt); c.v = ease(c.v, v, k, dt)
  }
  draw(names) {
    this.size(); const { g, W, H, w, cam, d } = this, R = REALM[this.realm], hz = H * .4, z = W / cam.v, mix = this.t > 0 ? clampTo(this.acc / STEP, 0, 1) : 1
    const jolt = this.shake * 5, sx = Math.sin(this.t * 70) * jolt, sy = Math.cos(this.t * 83) * jolt; g.setTransform(d, 0, 0, d, sx * d, sy * d); g.imageSmoothingQuality = 'medium'
    const room = H * .5, X = (x, y) => W / 2 + (x - cam.x) * z * (.86 + y * .2), Y = y => hz + H * .09 + y * room, fs = clampTo(room / (z * 330), .58, 1), S = y => z * fs * (.86 + y * .2)
    // the far world
    const back = this.art.far, bh = hz + 12, bk = Math.max(bh / R.hz, W / 1300), bw = 1440 * bk, off = ((-cam.x * z * .22 - 400) % bw + bw) % bw; for (let x = off - bw; x < W + 20; x += bw) g.drawImage(back, 0, 0, 1440, R.hz, x - 10, bh - R.hz * bk, bw + 1, R.hz * bk)
    // the painted ground, in thin strips: each one slides and widens as the fighters standing on it do
    const land = this.art.land, lw = land.width, lh = land.height, deep = H - hz + 8, wide = 1000
    g.fillStyle = R.soil[2]; g.fillRect(-20, hz, W + 40, H - hz + 20)
    for (let y = 0; y < deep; y += 3) { const k = z * (.86 + (y - H * .09) / room * .2), tw = wide * k, left = W / 2 - cam.x * k, from = left - Math.ceil((left + 12) / tw) * tw; for (let x = from; x < W + 12; x += tw) g.drawImage(land, 0, y / deep * lh, lw, 3 / deep * lh, x, hz + y, tw + .6, 3.4) }
    const bits = this.art.bits; for (const [x, y, n, k] of this.tufts) { const s = 34 * k * S(y), px = X(x, y); if (px > -60 && px < W + 60) { g.globalAlpha = .8; g.drawImage(bits, n * 128, 0, 128, 128, px - s / 2, Y(y) - s, s, s) } } g.globalAlpha = 1
    g.strokeStyle = '#1a1420'; for (const [x, y, n] of this.stuck) { const s = S(y), px = X(x, y), py = Y(y); g.lineWidth = 2.2 * s; g.beginPath(); g.moveTo(px, py); g.lineTo(px - (8 + n) * s, py - 20 * s); g.stroke() }
    // the two standards that stay behind their army
    for (const s of [0, 1]) this.flag(s, X((s ? 1 : -1) * 560, .06), Y(.06), S(.06) * 1.45, this.t + s)
    const list = w.all.filter(u => !u.bench).sort((a, b) => a.y - b.y), bearer = new Map(this.flags.filter(f => f.by.hp > 0).map(f => [f.by, f]))
    g.fillStyle = 'rgba(6,6,16,.8)'; for (const u of list) if (u.hp > 0) { const x = X(u.px + (u.x - u.px) * mix, u.y), s = S(u.y); g.beginPath(); g.ellipse(x, Y(u.y), 22 * s, 6.5 * s, 0, 0, 7); g.fill() }
    for (const s of [0, 1]) { g.strokeStyle = this.sides[s] === 'dawn' ? '#58a8ff' : '#ff4a3a'; for (const u of list) if (u.side === s && u.hp > 0) { const k = S(u.y); g.lineWidth = 2 * k; g.beginPath(); g.ellipse(X(u.px + (u.x - u.px) * mix, u.y), Y(u.y), 23 * k, 7 * k, 0, 0, 7); g.stroke() } }
    for (const u of list) this.fighter(u, X(u.px + (u.x - u.px) * mix, u.y), Y(u.py + (u.y - u.py) * mix), S(u.y), bearer.get(u))
    // what flies
    for (const s of w.shots) if (s.u.st !== 'melee' && w.t > s.from) {
      const q = clampTo((w.t - s.from) / (s.at - s.from || 1), 0, 1), y = s.u.y + (s.v.y - s.u.y) * q, x = s.u.x + (s.v.x - s.u.x) * q, k = S(y), arc = s.u.st === 'ranged' ? Math.sin(q * Math.PI) * Math.min(70, Math.abs(s.v.x - s.u.x) * .22) : 6, px = X(x, y), py = Y(y) - (30 + arc) * k, dir = s.v.x > s.u.x ? 1 : -1
      if (s.u.st === 'ranged') { const a = -Math.cos(q * Math.PI) * .6; g.save(); g.translate(px, py); g.scale(dir, 1); g.rotate(a); g.strokeStyle = '#fff4d0'; g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(-20 * k, 0); g.lineTo(6 * k, 0); g.stroke(); g.restore() }
      else { const c = this.sides[s.u.side] === 'dawn' ? ['#2f7fff', '#a8e4ff'] : ['#ff5a1a', '#ffe08a']; g.fillStyle = c[0]; g.beginPath(); g.ellipse(px - dir * 7 * k, py, 17 * k, 7 * k, 0, 0, 7); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.arc(px, py, 5.5 * k, 0, 7); g.fill() }
    }
    for (const f of this.fx) this.effect(f, X(f.x, f.y), Y(f.y), S(f.y), R)
    if (names) { g.textAlign = 'center'; g.font = "700 13px 'Gabarito Variable', sans-serif"; g.lineJoin = 'round'; for (const u of list) if (u.hp > 0 && (u.f.me || cam.v < 620)) { const x = X(u.x, u.y), y = Y(u.y) - 86 * S(u.y); g.lineWidth = 4; g.strokeStyle = '#0b0d18'; g.fillStyle = u.f.me ? '#ffd45c' : '#fff'; if (u.f.n && (u.f.me || u.id % 3 === 0)) { g.strokeText(u.f.n, x, y); g.fillText(u.f.n, x, y) } if (u.f.me) { const p = new Path2D(`M${x - 7} ${y + 4}h14l-7 9z`); g.stroke(p); g.fill(p) } } }
  }
  fighter(u, x, y, s, flag) {
    const { g } = this, w = this.w, L = this.art.looks.get(u.f), since = w.t - u.since; let n = 6, dir = u.dir, lift = 0, turn = 0, al = 1
    if (u.on && u.hp > 0 && Math.abs(u.on.x - u.x) > 4) dir = u.dir = u.on.x > u.x ? 1 : -1
    if (u.act === 'down') { n = 12; al = clampTo(2.2 - since, 0, 1); turn = -Math.min(1, since / .35) * 1.35; if (al <= 0) return }
    else if (u.act === 'run') { n = Math.floor((w.t * 13 * u.pace + u.step * 6) % 6); lift = Math.abs(Math.sin((w.t * 6.5 * u.pace + u.step * 3) * 2)) * 3 }
    else if (u.act === 'hit') n = since < .12 ? 7 : since < .19 ? 8 : since < .33 ? 9 : 10
    else if (u.act === 'cheer') { n = since * 1.4 % 1 < .5 ? 13 : 6; lift = Math.abs(Math.sin(since * 5 + u.id)) * 9 }
    if (u.hurt > 0 && w.t - u.hurt < .13 && u.act !== 'hit' && u.hp > 0) n = 11
    if (w.t <= 0) lift = Math.max(0, Math.sin(this.t * 5 + u.id * 1.7)) * 2
    if (flag) this.flag(u.side, x - dir * 13 * s, y - lift * s, s * (flag.big ? .98 : .76), this.t + u.id, dir)
    if (!L) return; const [ax, ay, aw, ah, ox, oy] = L.at[n], k = s * .759 / L.z; g.save(); g.globalAlpha = al; g.translate(x, y - lift * s); if (dir < 0) g.scale(-1, 1); if (turn) { g.translate(0, -6 * s); g.rotate(turn) } g.drawImage(L.c, ax, ay, aw, ah, ox * k, oy * k, aw * k, ah * k); g.restore()
    if (u.hp > 0 && u.hp < u.max && w.over === null) { const W = 34 * s; g.fillStyle = '#0b0d18'; g.fillRect(x - W / 2 - 1.5, y - 80 * s, W + 3, 5 * s + 2); g.fillStyle = this.sides[u.side] === 'dawn' ? '#58a8ff' : '#ff4a3a'; g.fillRect(x - W / 2, y - 80 * s + 1.5, W * u.hp / u.max, 5 * s - 1) }
  }
  /** A banner on its pole. The cloth is shown in narrow strips, so it moves in the wind. */
  flag(side, x, y, s, t, dir = side ? -1 : 1) {
    const { g } = this, c = this.sheets[side], k = c.width / 140, w = 62 * s, h = w * 180 / 140, top = y - 146 * s; g.strokeStyle = '#0b0d18'; g.lineCap = 'round'; g.lineWidth = 6.5 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, top - 6 * s); g.stroke(); g.strokeStyle = '#7a4a2a'; g.lineWidth = 3.4 * s; g.stroke()
    const n = 9, first = 26 / 180; g.drawImage(c, 0, 0, c.width, first * c.height, x - w / 2, top, w, h * first + .6)
    for (let i = 0; i < n; i++) { const a = first + (1 - first) * i / n, q = (i + 1) / n, sway = Math.sin(t * 4.4 - i * .62) * 4.6 * s * q - dir * q * q * 13 * s; g.drawImage(c, 0, a * c.height, c.width, (1 - first) / n * c.height + 1, x - w / 2 + sway, top + a * h, w, (1 - first) / n * h + .8) }
  }
  effect(f, x, y, s, R) {
    const { g } = this, a = this.t - f.t
    if (f.k === 'spark' && a < .22) { const q = a / .22, r = (f.crit ? 34 : 20) * s * (.5 + q * .7), n = 4, c = f.st === 'magic' ? ['#ff9a3a', '#fff0b0'] : f.crit ? ['#e8242a', '#ffe08a'] : ['#ffd45c', '#ffffff']; for (let j = 0; j < 2; j++) { const p = new Path2D(), rr = r * (j ? .55 : 1) * (1 - q * .3); for (let i = 0; i < n * 2; i++) { const t = i / n / 2 * 6.283 + f.x, d = i % 2 ? rr * .3 : rr; p.lineTo(x + Math.cos(t) * d, y - 34 * s + Math.sin(t) * d) } p.closePath(); g.fillStyle = c[j]; g.fill(p) } }
    if (f.k === 'puff' && a < .6) { const q = a / .6; g.globalAlpha = .75 * (1 - q); g.fillStyle = R.dust; for (let i = 0; i < 5; i++) { const t = i * 1.26 + f.x; g.beginPath(); g.arc(x + Math.cos(t) * 26 * s * q, y - 6 * s - Math.abs(Math.sin(t)) * 18 * s * q, 8 * s * (1 - q * .5), 0, 7); g.fill() } g.globalAlpha = 1 }
    if (f.k === 'num') { const y1 = y - (62 + a * 34) * s; g.globalAlpha = clampTo(2.2 - a * 2.2, 0, 1); g.textAlign = 'center'; g.font = `${Math.round(clampTo(24 * s, 14, 26))}px "Lilita One", sans-serif`; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0b0d18'; g.strokeText(f.d, x, y1); g.fillStyle = '#ffd45c'; g.fillText(f.d, x, y1); g.globalAlpha = 1 }
  }
}

const load = url => fetch(url).then(r => r.blob()).then(createImageBitmap)
/** What common soldiers wear, by side and stance. */
const COMMON = { dawn: { melee: { head: 'visor', body: 'squire', weapon: 'knight', off: 'of-kite' }, ranged: { head: 'hood', body: 'squire', weapon: 'bo-short' }, magic: { body: 'squire', weapon: 'st-oak' } }, maw: { melee: { head: 'viking', body: 'wolf', weapon: 'cleaver', off: 'of-round' }, ranged: { head: 'hood', body: 'wolf', weapon: 'bo-short' }, magic: { body: 'wolf', weapon: 'st-oak' } } }
/** Whose picture a fighter needs: the same people in the same gear share one. */
const lookOf = (f, side) => ({ hero: figure(f.r, f.w), st: f.s, gear: f.n || Object.keys(f.w).length ? held(f.w, f.s) : COMMON[side][f.s] })
/**
 * Brings everything one battle needs. banners: [flag, side, trim] of both clans. z: how large the fighters are drawn, far() tells how much is there, from 0 to 1. over() says that nobody waits any more.
 * Two threads draw, so the page goes on. Where they cannot, it is done here.
 */
export async function gather({ armies, realm, banners, z }, far = () => {}, over = () => false) {
  const jobs = new Map(), looks = armies.map((a, s) => a.map(f => { const l = lookOf(f, s ? 'maw' : 'dawn'), key = JSON.stringify(l); if (!jobs.has(key)) jobs.set(key, { ...l, z }); return key })), line = [...jobs.entries()], drawn = new Map(), all = line.length + 3; let n = 0, here = null
  const one = () => { far(++n / all) }, onPage = async job => { here ??= await import('./muster.js'); await new Promise(ok => setTimeout(ok)); return here.muster(job) }
  const work = async () => {
    let w = null; try { w = new Worker(new URL('./muster-worker.js', import.meta.url), { type: 'module' }) } catch { /* then on the page */ }
    const ask = job => new Promise((ok, no) => { w.onmessage = ({ data }) => data.error ? no(new Error(data.error)) : ok(data); w.onerror = e => no(new Error(e.message || 'No thread')); w.postMessage(job) })
    for (let j; (j = line.shift()) && !over();) { let got = null; if (w) try { got = await ask(j[1]) } catch (e) { console.warn('A fighter is drawn on the page', e); w.terminate(); w = null } drawn.set(j[0], got ?? await onPage(j[1])); one() }
    w?.terminate()
  }
  const far_ = async () => { const c = document.createElement('canvas'), s = 1.5; c.width = 960 * s; c.height = 330 * s; await backdrop(c, realm, { s, feet: GY * s }); one(); return c }, tell = p => p.then(x => { one(); return x })
  const [back, land, bits, sheets] = await Promise.all([far_(), tell(load(LAND[`../../assets/battle/ground-${realm}.webp`])), tell(load(BITS[`../../assets/scenery/${realm}-bits.webp`])), Promise.all(banners.map(([b, side, trim]) => bannerSheet(b, side, trim, 2))), work(), work()])
  return { realm, far: back, land, bits, banners: sheets, looks: new Map(armies.flatMap((a, s) => a.map((f, i) => [f, drawn.get(looks[s][i])]))), drop() { for (const l of drawn.values()) { if (l.c.close) l.c.close(); else l.c.width = 0 } back.width = back.height = 0; for (const c of sheets) c.width = 0; land.close(); bits.close() } }
}
