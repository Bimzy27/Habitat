import { TAU, H, GY, HZ, mix, band, blend } from '../game/art/util.js'
import { oval, poly } from '../game/art/brush.js'
import { REALMS } from '../game/art/realms.js'
import { drop, paintScene, sight, TW } from '../game/art/scenes.js'
import { MOVES } from '../game/art/moves.js'
import { FOE, LAIR, REST, RIVALS, WEAK } from '../game/art/figure.js'
import { foePieces, heroPieces, need, Painted, THRIFT } from '../game/art/painted.js'
/* The fight on the home screen. A widget gets a sliver of the phone's memory and has to be kind to the battery, so this is not a small
   copy of the live fight but a flip book made for the purpose: one still backdrop, and a handful of key poses cut out tightly around the
   fighters. Heroes and monsters are the same paintings as in the app (painted.js), everything else here is the widget's own.
   Making the game richer never makes this heavier. The limits are in budget.js. */
const TOP = GY - 146, TALL = 176 // the strip of the picture that is shown, in the game's own units
const WIDEST = 680, SHARPEST = 1.6 // the most pixels across, and the most pixels for one unit
const GAP = 80 // how long one picture stays, in milliseconds
const CELL = 320, FEET = 150 // room for one drawing, and where its feet stand in it

// One swing for each fight, the everyday one and the boss, in six poses: that moves far smoother than two swings of three, and costs the same.
const SWINGS = {
  blade: [['chop', .07, .2, .36, .42, .56, .85], ['rise', .07, .2, .37, .43, .56, .85]], shield: [['bash', .08, .24, .38, .44, .62, .85], ['chop', .07, .2, .36, .42, .56, .85]],
  bow: [['shot', .12, .42, .52, .6, .68, .85], ['shot', .12, .42, .52, .6, .68, .85]], staff: [['cast', .1, .34, .52, .58, .66, .85], ['cast', .1, .34, .52, .58, .66, .85]]
}
// What goes with each of the six. arc: how fresh the crescent is, fly: how far the arrow has come, hit: 1 a fresh blow, 2 what is left of it, back: how far it throws them, foe: which of their two pictures.
const NEAR = [{ foe: 1 }, { foe: 1 }, { arc: 1, hit: 1, back: 7 }, { arc: .55, hit: 2, back: 7 }, { arc: .2, back: 4 }, { foe: 1, back: 1 }]
const FAR = [{ foe: 1 }, { foe: 1 }, { fly: .3 }, { fly: .75 }, { hit: 1, back: 7 }, { hit: 2, back: 4 }]
const BREATHS = 2, PLAY = [0, 0, 0, 0, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7] // the order of a fight's eight pictures: he breathes in and out, then swings
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
// Everything here ends up in a file, so it is drawn without the graphics chip. Reading it back from there is slow, and the live fight needs it.
const SOFT = { willReadFrequently: true }
const pause = () => new Promise(r => setTimeout(r))
const up16 = v => Math.ceil(v / 16) * 16, even = v => Math.ceil(v / 2) * 2, SPARE = 4 // painted round every cut-out, because a JPEG smears a little across edges
const dark = realm => REALMS[realm].body

class Scene extends Painted {
  constructor(o) { super(o); this.hx = 0; this.trail = []; this.t = 4 }
  /** His key poses: two breaths, then the swing of each fight. What moves by itself, such as a cape, goes round twice first, so the end joins the beginning. */
  *poses() {
    const w = SWINGS[this.way] ? this.way : 'blade', rest = { ...REST, sw: w === 'bow' ? .35 : this.holdAt, re: w === 'bow' ? 16 : w === 'staff' ? 15 : 9 }
    const list = [-1, 1].map(v => ({ rest: v })).concat(SWINGS[w].flatMap(([n, ...at]) => at.map((u, i) => ({ n, u, ...(this.far ? FAR : NEAR)[i] }))))
    for (let round = 0; round < 3; round++) for (const [i, q] of list.entries()) {
      this.t = 4 + i * GAP / 1000
      if (q.n) { const m = MOVES[q.n]; this.atk = { n: q.n, m, t: q.u, from: rest }; this.c = this.keys(this.atk, q.u); this.low = 0 } else { this.atk = null; this.c = { ...rest, cr: q.rest * .8, lean: q.rest * .025, sy: 1 - q.rest * .012 }; this.low = 1 }
      const p = this.pose(); for (let s = 0; s < 5; s++) this.sim(this.cloak, 7.6, 250, this.spot(p, p.neck), 1 / 60, 20)
      if (round === 2) yield { ...q, p, c: this.c }
    }
  }
  swordsman(p) { const g = this.g, q = new Path2D(); q.rect(-400, -400, 800, GY + 403); g.save(); g.clip(q); this.outlined(() => this.man(p)); g.restore() }
  monster(e, i) { if (e.boss || !RIVALS[this.side][e.k]) return this.creature({ ...e, id: 0, age: i ? 1.06 : .4 }, 0, e.s, true); const g = this.g; g.save(); g.translate(0, GY); g.scale(e.s, e.s); this.rival(e, i ? .94 : .07, true); g.restore() }
  /** Who he meets here: two of the realm's monsters, or its boss. */
  foes(boss) {
    const l = LAIR[this.realm]; if (boss) return [{ k: l.boss, boss: true, s: 1.08, x: 88 }]
    let x = this.far ? 112 : 96; const weak = { bow: 'ranged', staff: 'magic' }[this.way] || 'melee' /* they are weak to what he holds */
    return l.waves.find(w => WEAK[w[0]] === weak && w.some(k => !FOE[k].fly)).filter(k => !FOE[k].fly).slice(0, 2).map(k => { const e = { k, s: k === 'wolf' ? 1.1 : 1, x }; x += FOE[k].r * 2.3; return e })
  }
  /** A swing leaves a wide crescent in the weapon's glow colour. */
  crescent(m, fade) {
    const e = m.ev.find(x => x[1] === 'arc' || x[1] === 'flat'); if (!e) return
    const g = this.g, B = this.fx, [, k, a0, a1] = e, r = (this.Q.L + 20) * this.Q.arc, f = k === 'flat' ? .3 : 1
    const C = (thick, from, out = 1) => { const o = [], i = []; for (let n = 0; n <= 24; n++) { const v = n / 24, t = mix(mix(a0, a1, from), a1, v), w = Math.sin(Math.PI * Math.min(1, v * .94 + .02)) ** .8 * (.2 + .8 * v) * thick * fade; o.push([Math.cos(t) * r * out, Math.sin(t) * r * out * f]); i.unshift([Math.cos(t) * r * out * (1 - w), Math.sin(t) * r * out * f * (1 - w)]) } return band(o, i) }
    g.save(); const q = new Path2D(); q.rect(-400, -400, 900, GY + 403); g.clip(q); g.translate(this.c.ox + 6, GY - 48 + this.c.jy * 1.2)
    for (const [th, c, from, al] of [[.5, B[3], 0, .4], [.4, B[2], .06, .75], [.24, B[1], .16, .9], [.12, B[0], .28, 1]]) { g.globalAlpha = al * fade; g.fillStyle = c; g.fill(C(th, from + (1 - fade) * .4)) }
    g.restore()
  }
  arrow(x, y) { const g = this.g, B = this.fx; g.save(); g.translate(x, y); g.globalAlpha = .75; g.fillStyle = B[2]; g.fill(poly([[-46, 0], [-4, -2.6], [-4, 2.6]])); g.globalAlpha = 1; g.fillStyle = '#c99a62'; g.fillRect(-20, -1.2, 26, 2.4); g.fillStyle = '#e8edf6'; g.fill(poly([[4, -4.4], [16, 0], [4, 4.4]])); g.fillStyle = '#d8412c'; g.fill(poly([[-24, -4.4], [-14, 0], [-24, 4.4], [-20, 0]])); g.restore() }
  bolt(x, y) { const g = this.g, B = this.fx; for (const [r, c, a] of [[19, B[2], .32], [12, B[2], .9], [8.5, B[1], 1], [5, B[0], 1]]) { g.globalAlpha = a; g.fillStyle = c; g.fill(poly([[x - r * 2.4, y], [x - r * .3, y - r * .8], [x + r * .7, y - r * .6], [x + r, y], [x + r * .7, y + r * .6], [x - r * .3, y + r * .8]], r * .4)) } g.globalAlpha = 1 }
  /** Where it lands: a burst with a few four-pointed sparkles. */
  hit(x, y, r, late) {
    const g = this.g, B = this.fx, star = (a, b, R, w, c, turn = 0) => { g.fillStyle = c; g.fill(poly(Array.from({ length: 8 }, (_, i) => { const u = i / 8 * TAU + turn, d = i % 2 ? R * w : R; return [a + Math.cos(u) * d, b + Math.sin(u) * d] }), .4)) }
    if (!late) { g.globalAlpha = .8; star(x, y, r * 1.5, .34, B[2], .3); g.globalAlpha = 1; star(x, y, r, .36, B[0], .3) } else { g.globalAlpha = .7; g.strokeStyle = B[1]; g.lineWidth = 2.4; g.stroke(oval(x, y, r * 1.35)); g.globalAlpha = 1 }
    for (const [i, s] of [9, 6, 11, 7, 5].entries()) { const a = -2.5 + i * .62, d = r * (late ? 2 : 1.45); star(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (late ? .7 : 1), .3, i % 2 ? '#ffffff' : B[2]) }
  }
}

/** Draws both fights for a scene of this size (in real pixels): one JPEG with everything, and where each part of it belongs. */
async function drawScene(w, h, o) {
  const fit = Math.min(1, WIDEST / w, SHARPEST * TALL / h), W = Math.round(w * fit / 2) * 2, h2 = Math.round(h * fit / 2) * 2, k = h2 / TALL, wide = W / k
  const s = new Scene({ realm: o.realm, tier: o.tier, gear: o.worn, race: o.race }), sets = { normal: s.foes(false), boss: s.foes(true) }, kinds = [...sets.normal, ...sets.boss], poses = [...s.poses()], made = [], swing = (poses.length - BREATHS) / 2
  // Which poses each fight needs. A still one shows the blow.
  const uses = [0, 1].map(b => { const from = BREATHS + b * swing; return o.still ? [from + (s.far ? 3 : 2)] : [...poses.keys()].filter(i => i < BREATHS || i >= from && i < from + swing) }), used = [...new Set(uses.flat())]
  // He stands left of the middle, so a widget cut down to a square still shows him and the monster.
  const at = boss => wide / 2 - (boss ? 62 : 52), cw = Math.ceil(CELL * k), rows = [], place = () => { const n = rows.length; rows.push(n); return n }
  const COLS = 5, count = used.length + kinds.length * (o.still ? 1 : 2), sheet = canvas(cw * COLS, h2 * Math.ceil(count / COLS)), g = s.g = sheet.getContext('2d', SOFT)
  const draw = fn => { const n = place(), x = n % COLS * cw, y = (n / COLS | 0) * h2; g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.rect(x, y, cw, h2); g.clip(); g.setTransform(k, 0, 0, k, x + FEET * k, y - TOP * k); fn(); g.restore(); return n }
  THRIFT.soft = true
  try {
    await sight(s.realm); await need([...heroPieces(s.hero, s.gear), ...kinds.flatMap(e => foePieces(s.side, e.k, e.boss, s.realm))])
    // ---- every figure once, side by side
    const hero = {}; for (const i of used) { const q = poses[i], m = q.n && MOVES[q.n]; hero[i] = draw(() => { s.t = 4 + i * GAP / 1000; s.atk = q.n ? { n: q.n, m, t: q.u } : null; s.low = q.n ? 0 : 1; s.blink = 1; s.swordsman(q.p) }); if (i % 3 === 2) await pause() }
    for (const [i, e] of kinds.entries()) { e.pics = (o.still ? [0] : [0, 1]).map(t => draw(() => s.monster(e, t))); await pause() }
    // ---- how much room each of them really takes, read from a small copy
    const Q = 8, tiny = canvas(Math.ceil(sheet.width / Q), Math.ceil(sheet.height / Q)), tg = tiny.getContext('2d', { willReadFrequently: true }); made.push(tiny); tg.imageSmoothingQuality = 'medium'; tg.drawImage(sheet, 0, 0, sheet.width / Q, sheet.height / Q)
    const px = tg.getImageData(0, 0, tiny.width, tiny.height).data, box = rows.map(() => [1e9, 1e9, -1e9, -1e9])
    for (let y = 0; y < tiny.height; y++) for (let x = 0; x < tiny.width; x++) if (px[(y * tiny.width + x) * 4 + 3] > 2) { const c = Math.min(COLS - 1, x * Q / cw | 0), r = y * Q / h2 | 0, b = box[r * COLS + c]; if (!b) continue; const X = x * Q - c * cw, Y = y * Q - r * h2; b[0] = Math.min(b[0], X - 5); b[1] = Math.min(b[1], Y - 5); b[2] = Math.max(b[2], X + Q + 5); b[3] = Math.max(b[3], Y + Q + 5) }
    // ---- the backdrop: scenery and the soft shade that keeps numbers readable
    const back = canvas(W, h2), b = back.getContext('2d', { alpha: false, ...SOFT }), S = paintScene(s.R, 1.6, SOFT), R = s.R; made.push(back); b.setTransform(k, 0, 0, k, 0, -TOP * k)
    b.drawImage(S.sky, -30, -10, TW + .6, HZ + 18); if (R.sun) { const x = wide * R.sun[0], y = R.sun[1], r = R.sun[2]; b.drawImage(S.glow, x - r * 5, y - r * 5, r * 10, r * 10); b.drawImage(S.sun, x - S.D / 2, y - S.D / 2, S.D, S.D) }
    for (const c of [...S.layers, ...S.floor]) for (let x = 0; x < wide; x += TW) b.drawImage(c, x, c.y, TW + .6, c.h)
    { const q = b.createLinearGradient(0, GY, 0, H); q.addColorStop(0, 'rgba(6,3,12,0)'); q.addColorStop(1, 'rgba(6,3,12,.6)'); b.fillStyle = q; b.fillRect(0, GY, wide, H - GY) } await pause()
    // ---- each picture of the flip book: which part of the scene changes, and what stands there
    drop(S); const cuts = [], plan = (set, boss) => uses[+boss].map(i => {
      const q = poses[i], foes = sets[set], ox = at(boss), f = q.n ? q.foe || 0 : i % 2, melee = !s.far, first = foes[0], u = [1e9, 1e9, -1e9, -1e9]
      const add = (x0, y0, x1, y1) => { u[0] = Math.min(u[0], x0); u[1] = Math.min(u[1], y0); u[2] = Math.max(u[2], x1); u[3] = Math.max(u[3], y1) }
      const own = (n, x) => { const d = Math.round((x - FEET) * k), v = box[n]; add(v[0] + d, v[1], v[2] + d, v[3]); return d }, list = [], put = (n, x, lit) => list.push([n, own(n, x), lit])
      // A blow pushes them back a step and lights them up for a moment.
      for (const e of [...foes].reverse()) put(e.pics[o.still ? 0 : f], ox + e.x + (e === first ? q.back || 0 : 0), q.hit === 1 && e === first); put(hero[i], ox)
      const y = GY - FOE[first.k].h * first.s, hitX = ox + first.x - 4, r = 15 * (boss ? 1.4 : 1); if (q.hit) { const m = (r * 2 + 12); add((hitX - m) * k, (y - m - TOP) * k, (hitX + m) * k, (y + m - TOP) * k) }
      if (q.arc) { const e = MOVES[q.n].ev.find(x => /arc|flat/.test(x[1])); if (e) { const R = (s.Q.L + 20) * s.Q.arc, fl = e[1] === 'flat' ? .3 : 1; for (let n = 0; n <= 12; n++) { const a = mix(e[2], e[3], n / 12), X = (ox + q.c.ox + 6 + Math.cos(a) * R) * k, Y = (GY - 48 + q.c.jy * 1.2 + Math.sin(a) * R * fl - TOP) * k; add(X - 5, Y - 5, X + 5, Y + 5) } } }
      for (const e of foes) add((ox + e.x - FOE[e.k].r * 1.7 * e.s) * k, (GY - 4 - TOP) * k, (ox + e.x + FOE[e.k].r * 1.7 * e.s) * k, (GY + 10 - TOP) * k)
      // Even sizes, so Android can centre them on the backdrop without half a pixel to spare.
      const x0 = Math.max(0, Math.floor(u[0])), y0 = Math.max(0, Math.floor(u[1])), cwide = Math.min(W, even(Math.min(W, u[2]) - x0)), chigh = Math.min(h2, even(Math.min(h2, u[3]) - y0)), x = Math.min(x0, W - cwide), yy = Math.min(y0, h2 - chigh)
      cuts.push({ x, y: yy, w: cwide, h: chigh, paint(c) {
        c.drawImage(back, this.sx - x, this.sy - yy); const T = [k, 0, 0, k, this.sx - x, this.sy - yy - TOP * k]; s.g = c
        c.setTransform(...T); s.shadow(ox + q.p.x, 27); for (const e of foes) s.shadow(ox + e.x, FOE[e.k].r * 1.3 * e.s)
        for (const [n, d, lit] of list) { const sx = n % COLS * cw, sy = (n / COLS | 0) * h2; c.setTransform(1, 0, 0, 1, this.sx - x, this.sy - yy); c.drawImage(sheet, sx, sy, cw, h2, d, 0, cw, h2); if (lit) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .45; c.drawImage(sheet, sx, sy, cw, h2, d, 0, cw, h2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over' } }
        c.setTransform(...T); c.translate(ox, 0); if (q.arc) { s.c = q.c; s.crescent(MOVES[q.n], q.arc) } if (q.fly) { const X = mix(46, first.x - 8, q.fly); s.way === 'bow' ? s.arrow(X, GY - 48) : s.bolt(X, GY - 52) } c.translate(-ox, 0); c.globalAlpha = 1; if (q.hit) s.hit(hitX, y, r, q.hit === 2)
      } }); return cuts.length - 1
    })
    const normal = plan('normal', false), boss = plan('boss', true), order = l => o.still ? l : PLAY.map(i => l[i])
    // ---- everything on one page: the backdrop on top, the cut-outs in rows below it
    const page = up16(W + SPARE * 2); let y = up16(h2 + SPARE), x = 0, high = 0; for (const c of [...cuts].sort((a, d) => d.h - a.h)) { const w1 = up16(c.w + SPARE * 2), h1 = up16(c.h + SPARE * 2); if (x + w1 > page) { x = 0; y += high; high = 0 } c.sx = x + SPARE; c.sy = y + SPARE; x += w1; high = Math.max(high, h1) }
    const all = canvas(page, y + high), a = all.getContext('2d', { alpha: false, ...SOFT }); made.push(all); a.drawImage(back, 0, 0)
    for (const [i, c] of cuts.entries()) { a.setTransform(1, 0, 0, 1, 0, 0); a.save(); a.beginPath(); a.rect(c.sx - SPARE, c.sy - SPARE, c.w + SPARE * 2, c.h + SPARE * 2); a.clip(); c.paint(a); a.restore(); if (i % 5 === 4) await pause() }
    const blob = await new Promise((r, no) => all.toBlob(v => v ? r(v) : no(Error('The picture could not be saved')), 'image/jpeg', .82)), sheet64 = await new Promise((r, no) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(blob) })
    return { sheet: sheet64, map: { w: W, h: h2, gap: GAP, cuts: cuts.map(c => [c.sx, c.sy, c.w, c.h, c.x, c.y]), normal: order(normal), boss: order(boss) } }
  } finally { THRIFT.soft = false; for (const c of [...made, sheet]) c.width = c.height = 0 }
}
export { Scene, dark, drawScene }
