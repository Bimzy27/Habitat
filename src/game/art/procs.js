import { TAU, GY, TOP, $r, clamp, mix, EASE } from './util.js'
import { oval, poly } from './brush.js'
import { FOE } from './figure.js'
import { locale, tr } from '../../lib/words'
/* What the talents set loose in the fight (rules/talents.ts, rules/procs.ts): overcrits, lightning, poison and the rest. f.procs holds the chances of the stance he is in, the same numbers the rules
   count with, and here they are rolled for real. Light and shapes on top of the fight, never a new pose. Flat tones and hard edges: [core, light, main, deep].
   What a talent does never sets off another talent, or one blow could go on for ever, and each kind takes a short rest so a crowd cannot bury the screen. */
const INK = '#0d0716', SKY = ['#ffffff', '#e0f6ff', '#5ec8ff', '#1f58c4'], STORM = ['#ffffff', '#fff6b8', '#ffd23a', '#b8620e'], FIRE = ['#ffffff', '#ffe9a8', '#ff8a2c', '#b52a14'], VENOM = ['#ffffff', '#e2ffb0', '#6ed23c', '#256b2a']
const BLOOD = ['#ffffff', '#ffb0a8', '#e8324a', '#7c1030'], ICE = ['#ffffff', '#e4f6ff', '#79c9ff', '#2f6ae8'], VOID = ['#ffffff', '#f0d0ff', '#b04af0', '#3c1078'], GOLD = ['#ffffff', '#fff3b8', '#ffc93a', '#b8620e'], STEEL = ['#ffffff', '#e2ecff', '#9db8f0', '#3a4a9a']
/** Seconds each kind rests, and how hard it hits next to a plain blow. The damage is TUNING.talents.dmg. */
const REST = { bolt: .3, star: .9, quake: .7, cleave: .5, titan: 2, bounce: .2, double: .25, blast: .5, rain: 1.4, pierce: 1.6, void: 2, venom: .5, burn: .5, bleed: .5, frost: 1.2, coin: .4, mark: .5, first: .5, soul: .35, exec: .6 }
export const DMG = { bolt: 1.25, star: 2, quake: 1.2, titan: 4, blast: 1.2, riposte: 1.5 }
const top = e => GY - e.z - FOE[e.k].h * e.s * 1.7, mid = e => GY - e.z - FOE[e.k].h * e.s
/** Whether this one happens now. */
const roll = (f, k, chance = f.procs[k]) => { const w = f.rests ||= {}; if (!chance || (w[k] ?? -9) > f.t || Math.random() >= chance) return false; w[k] = f.t + (REST[k] ?? 0); return true }
const show = (f, id, x, y, life, o = {}) => f.p({ k: 'proc', id, x, y, life, s: 1, rot: 0, seed: $r(9), ...o })
const later = (f, t, go) => (f.dues ||= []).push({ t, go })
const spray = (f, n, x, y, v, c) => f.many(n, () => { const a = $r(TAU), q = $r(v * .3, v); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[2] : '#ffffff', vx: Math.cos(a) * q, vy: Math.sin(a) * q - 40, d: 4, g: 120, s: $r(5, 13), life: $r(.3, .7), rot: $r(-.4, .4) } })
const around = (f, x, from, to, d, o) => { for (const e of f.E) if (e.hp > 0 && e.x > x + from && e.x < x + to) f.hurt(e, d, { proc: 1, ...o }) }
const next = (f, e, not = []) => f.E.filter(o => o !== e && !not.includes(o) && o.hp > 0 && Math.abs(o.x - e.x) < 190 && o.x < f.W + 10).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0]

/** How far a critical hit goes: 1 as ever, 2 an overcrit, 3 a mega crit. Each step doubles the number. */
export const grade = f => { const p = f.procs; return !p?.over || Math.random() >= p.over ? 1 : p.mega && Math.random() < p.mega ? 3 : 2 }
/** Whether this hit is critical because he has just dodged. */
export const sure = f => { if (!f.sure) return false; f.sure = false; return true }
/** What a hit is worth against someone unhurt or nearly dead. */
export const edge = (f, e) => { const p = f.procs, part = e.boss && f.stage ? 1 - f.stage.part : e.hp / e.max; return p ? (part >= .99 ? 1 + (p.first ?? 0) : 1) * (part < .3 ? 1 + (p.exec ?? 0) : 1) : 1 }

/** After every hit of his own. crit: 0 to 3, fresh: the enemy was unhurt. */
export function struck(f, e, { crit, fresh }) {
  const p = f.procs, x = e.x, dead = e.hp <= 0, y = mid(e); if (!p || f.calm) return
  if (crit > 1) { const c = crit > 2 ? VOID : GOLD; f.ring(crit > 2 ? 'slam' : 'crit'); f.shake = Math.max(f.shake, crit > 2 ? 13 : 7); f.flash = Math.max(f.flash, crit > 2 ? .3 : .12); f.zoom = Math.max(f.zoom, crit > 2 ? 1.2 : .5); show(f, 'burst', x, y, crit > 2 ? .5 : .34, { c, s: crit > 2 ? 1.7 : 1 }); spray(f, crit > 2 ? 22 : 10, x, y, crit > 2 ? 640 : 420, c); if (crit > 2) f.p({ k: 'shock', x, y: GY, s: 26, life: .5 }) }
  if (p.frenzy) f.heat = Math.min(1, (f.heat ?? 0) + .12)
  if (fresh && p.first && roll(f, 'first', .6)) show(f, 'first', x, y, .32)
  if (dead && p.exec && roll(f, 'exec', .5)) show(f, 'skull', x, y - 10, .7)
  if (crit) {
    if (p.bleed && !dead && roll(f, 'bleed', .7)) hurtOver(e, 'bleed', 4)
    if (p.mark && !dead && roll(f, 'mark', .6)) show(f, 'mark', x, y, .55, { of: e })
    if (p.thirst && roll(f, 'soul', .6)) soul(f, x, y, BLOOD)
    if (p.gold && roll(f, 'coin', .5)) { f.ring('coin'); f.many(3, i => ({ k: 'coin', x, y, vx: $r(-90, 150), vy: $r(-330, -200), g: 820, s: $r(4.4, 5.8), rot: $r(TAU), hold: $r(.4, .7) + i * .03, life: 2.2 })) }
    if (roll(f, 'rain')) rain(f, x)
    if (roll(f, 'void')) hole(f, x)
  }
  if (p.siphon && roll(f, 'soul', .35)) soul(f, x, y, VENOM)
  if (roll(f, 'bolt')) lightning(f, e)
  if (roll(f, 'star')) star(f, x)
  if (roll(f, 'quake')) quake(f, x)
  if (roll(f, 'titan')) titan(f, x)
  if (roll(f, 'cleave')) { f.ring('swing'); show(f, 'cleave', f.hx + 20, GY - 50, .32); around(f, f.hx, 0, 190, 1, { push: 120 }) }
  if (roll(f, 'bounce')) { const o = next(f, e); if (o) { f.ring('arrow'); const dx = o.x - x, dy = mid(o) - y, l = Math.hypot(dx, dy) || 1; f.shots.push({ k: 'arrow', x, y, vx: dx / l * 620, vy: dy / l * 620, a: Math.atan2(dy, dx), t: 0, life: .5, d: 1, proc: 1, h: new Set([e]) }); spray(f, 5, x, y, 260, STEEL) } }
  if (roll(f, 'double')) later(f, .09, () => { const s = f.tipAt(); f.ring('bow'); f.shots.push({ k: 'arrow', x: s[0], y: s[1] - 7, vx: 900, vy: 0, a: 0, t: 0, life: .7, d: 1, proc: 1, h: new Set() }) })
  if (roll(f, 'blast')) { f.ring('boom'); show(f, 'blast', x, y, .42); f.shake = Math.max(f.shake, 7); around(f, x, -70, 90, DMG.blast, { up: 170, push: 90 }); spray(f, 9, x, y, 420, FIRE); f.dust(x, 5) }
  if (roll(f, 'pierce')) { f.ring('crit'); show(f, 'pierce', f.hx + 26, GY - 52, .42); f.shake = Math.max(f.shake, 8); f.flash = Math.max(f.flash, .14); around(f, f.hx, 0, 900, 5, { push: 170 }) }
  if (!dead) { if (roll(f, 'venom')) hurtOver(e, 'venom', 5); if (roll(f, 'burn')) { f.ring('bolt'); hurtOver(e, 'burn', 5) } if (roll(f, 'frost')) { e.ice = e.boss ? .6 : 1.3; f.ring('block'); show(f, 'ice', x, GY, e.ice, { of: e, s: e.s * (e.boss ? 1.5 : 1) * FOE[e.k].h / 34 }); spray(f, 7, x, y, 260, ICE) } }
}
/** He has dodged or parried. */
export function parried(f, e, dodged) {
  const p = f.procs; if (!p || f.calm) return; if (dodged && p.step && Math.random() < p.step) { f.sure = true; show(f, 'step', f.hx - 30, GY - 46, .4) }
  if (roll(f, 'riposte')) { f.ring('swing'); f.say2(f.hx + 10, GY - 128, tr('Riposte'), GOLD[2]); show(f, 'riposte', e.x - 8, mid(e), .3); f.hurt(e, DMG.riposte, { proc: 1, push: 150 }) }
}
/** A spell he has just cast comes again. */
export const again = f => !!f.procs?.echo && Math.random() < f.procs.echo

function lightning(f, e) {
  const p = f.procs, hit = (x, o, from) => { f.ring('bolt'); show(f, 'bolt', x, GY, .34, from ? { from } : {}); f.shake = Math.max(f.shake, 4); f.flash = Math.max(f.flash, .1); if (o.hp > 0) f.hurt(o, DMG.bolt, { proc: 1, shot: 'bolt', push: 30, up: 70 }); f.p({ k: 'ring', x, y: from ? mid(o) : GY - 6, c: SKY[2], s: 8, life: .3 }); spray(f, 7, x, from ? mid(o) : GY - 20, 380, SKY) }
  const go = () => { hit(e.x, e); let at = e; const been = [e]; for (let i = 0; i < 3; i++) { if (!p.chain || Math.random() >= p.chain) break; const o = next(f, at, been); if (!o) break; const was = at; been.push(o); at = o; later(f, .1 * (i + 1), () => { if (o.hp > 0) hit(o.x, o, [was.x, mid(was)]) }) } }
  later(f, .03, go); if (p.god && Math.random() < p.god) later(f, .22, go)
}
function star(f, x) { show(f, 'star', x, GY, .75); f.ring('bolt'); later(f, .34, () => { f.ring('slam'); f.shake = Math.max(f.shake, 10); f.flash = Math.max(f.flash, .16); around(f, x, -70, 90, DMG.star, { up: 220, push: 60 }); f.p({ k: 'shock', x, y: GY, s: 20, life: .45 }); spray(f, 14, x, GY - 20, 480, VOID); f.dust(x, 9) }) }
function quake(f, x) { f.ring('slam'); f.shake = Math.max(f.shake, 8); for (let i = 0; i < 5; i++) f.p({ k: 'spike', x: x - 24 + i * 22, y: GY + 2, s: $r(30, 58), life: .55, wait: i * .03, rot: $r(-.25, .3) }); f.p({ k: 'shock', x, y: GY, s: 20, life: .4 }); around(f, x, -50, 110, DMG.quake, { up: 200 }); f.dust(x, 8) }
function titan(f, x) { show(f, 'fist', x, GY, .7); later(f, .2, () => { f.ring('slam'); f.shake = Math.max(f.shake, 15); f.flash = Math.max(f.flash, .24); f.p({ k: 'shock', x, y: GY, s: 34, life: .55 }); around(f, x, -90, 130, DMG.titan, { up: 280, push: 120 }); f.crater(x, true); f.dust(x, 14) }) }
function rain(f, x) { f.ring('bow'); for (let i = 0; i < 9; i++) f.shots.push({ k: 'arrow', x: x + $r(-60, 100) - 170, y: TOP - 20 - i * 30, vx: 260, vy: 760, a: 1.24, t: 0, life: 1.4, d: .7, s: .8, proc: 1, h: new Set() }) }
function hole(f, x) { show(f, 'void', x, GY - 56, .95); f.ring('bolt'); for (let i = 1; i < 6; i++) later(f, i * .1, () => { for (const e of f.E) if (e.hp > 0 && !e.boss && Math.abs(e.x - x) < 170) e.vx += (x - e.x) * 1.6 }); later(f, .62, () => { f.ring('slam'); f.shake = Math.max(f.shake, 11); f.flash = Math.max(f.flash, .16); around(f, x, -110, 130, 3, { up: 140 }); spray(f, 16, x, GY - 56, 560, VOID) }) }
const soul = (f, x, y, c) => f.many(2, () => ({ k: 'orb', x, y, c, vx: $r(-60, 110), vy: $r(-240, -120), g: 620, s: $r(3.6, 5), life: 1.5 }))
const hurtOver = (e, k, n) => { e.ails = { ...e.ails, [k]: { n, t: .25 } } }
const AIL = { bleed: BLOOD, venom: VENOM, burn: FIRE }
/** Everything that goes on by itself: poison, fire, wounds, ice and frenzy. */
export function ticking(f, dt) {
  const p = f.procs; if (f.heat) { f.heat = Math.max(0, f.heat - dt * .3); if (p?.frenzy && f.heat > .7 && Math.random() < dt * 26) f.p({ k: 'streaky', x: f.hx + $r(-14, 20), y: GY - $r(8, 90), c: BLOOD[2], s: $r(26, 56), life: .2 }) }
  for (const e of f.E) {
    if (e.ice > 0) e.ice -= dt; if (!e.ails) continue
    for (const k in e.ails) { const a = e.ails[k], c = AIL[k]; if ((a.t -= dt) > 0) continue; a.t = .4; if (--a.n < 0 || e.hp <= 0) { delete e.ails[k]; continue }
      const x = e.x, y = mid(e), n = Math.max(1, Math.round(.3 * (f.sheet ? f.sheet.dps * 1.9 : f.might * .3) * $r(.85, 1.2))); f.say2(x + $r(-14, 14), y - 26, n.toLocaleString(locale), c[2]); show(f, k, x + $r(-10, 10), y + 8, .5, { of: e })
      if (!(e.boss && f.stage)) { e.hp -= .3; if (e.hp <= 0) f.kill(e, y, FOE[e.k]) } }
  }
}
/** How much faster the hits in a row have made him. */
export const haste = f => 1 + (f.procs?.frenzy ?? 0) * (f.heat ?? 0)

// ---- drawing
const ngon = (r, n, deep, turn = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI + turn - Math.PI / 2, d = i % 2 ? r * deep : r; return [Math.cos(a) * d, Math.sin(a) * d] })
const move = (l, x, y, z = 1) => l.map(([a, b]) => [a * z + x, b * z + y])
/** A crooked bolt from one point to another. */
const jagged = (a, b, w, seed, n = 7, amp = 15) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mids = Array.from({ length: n + 1 }, (_, i) => { const o = i && i < n ? Math.sin(i * 9.1 + seed) * amp : 0; return [a[0] + dx * i / n + nx * o, a[1] + dy * i / n + ny * o] }); return z => [...mids.map(([x, y], i) => [x + nx * w * z * (1 - i / n * .6), y + ny * w * z * (1 - i / n * .6)]), ...[...mids].reverse().map(([x, y], i) => [x - nx * w * z * (.4 + i / n * .6), y - ny * w * z * (.4 + i / n * .6)])] }
export function drawProc(g, p) {
  if (p.of && p.of.hp > 0) p.x = p.of.x; const u = p.t / p.life, t = p.t, base = g.globalAlpha * clamp((1 - u) * 4); g.save(); g.translate(p.x, p.y); g.scale(p.s, p.s); g.globalAlpha = base; g.lineJoin = 'miter'; g.miterLimit = 3
  const part = (col, pts, line = 0) => { const q = poly(pts); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(q) } g.fillStyle = col; g.fill(q) }
  const lay = (c, f, line = 5) => { part(c[3], f(1), line); part(c[2], f(.74)); part(c[1], f(.4)) }, pop = EASE.o(clamp(t / .12))
  const D = {
    burst() { lay(p.c, w => ngon(62 * pop * mix(.35, 1, w), 11, .56, p.seed), 6); part('#ffffff', ngon(18 * pop, 11, .56, p.seed)) },
    first() { lay(GOLD, w => ngon(54 * pop * mix(.3, 1, w), 4, .14, .78), 4) },
    skull() { g.translate(0, -EASE.o(u) * 44); const z = 1.15 * pop, q = l => move(l, 0, 0, z); part('#f0e4c6', q([[-13, -17], [13, -17], [20, -6], [18, 6], [11, 9], [10, 19], [-10, 19], [-11, 9], [-18, 6], [-20, -6]]), 6); part('#b8a47c', q([[-13, -17], [-6, -17], [-12, -4], [-8, 8], [-6, 19], [-10, 19], [-11, 9], [-18, 6], [-20, -6]])); for (const s of [1, -1]) part(BLOOD[2], q([[3 * s, 0], [16 * s, -6], [14 * s, 5], [6 * s, 6]])); part(INK, q([[0, 5], [3, 10], [-3, 10]])) },
    mark() { g.rotate(t * 2); const r = mix(48, 27, pop); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(oval(0, 0, r)); g.strokeStyle = BLOOD[2]; g.lineWidth = 4.5; g.stroke(oval(0, 0, r)); for (let i = 0; i < 4; i++) { const a = i * TAU / 4, c = Math.cos(a), s = Math.sin(a); part(BLOOD[2], [[c * (r + 12) - s * 4, s * (r + 12) + c * 4], [c * (r - 12), s * (r - 12)], [c * (r + 12) + s * 4, s * (r + 12) - c * 4]], 4) } },
    bolt() { const j = Math.floor(t * 20) * 3.7 + p.seed, b = p.from ? jagged([p.from[0] - p.x, p.from[1] - p.y], [0, -44], 7, j, 6, 13) : jagged([-46, TOP - 40 - GY], [0, 2], 12, j, 8, 19); lay(p.from ? SKY : STORM, z => b(z), 6); if (!p.from) { const c = jagged([-24, -150], [58, -70], 5, j + 2, 4, 9); lay(STORM, z => c(z), 4); part('#ffffff', move(ngon(26 * pop, 7, .5, j), 0, -6), 5) } },
    star() { const h = clamp(t / .34), q = h * h; if (h < 1) { const x = (1 - q) * -150, y = mix(TOP - 90 - GY, -18, q), a = Math.atan2(-18 - TOP + 90 + GY, 150), c = Math.cos(a), s = Math.sin(a), m = l => l.map(([X, Y]) => [X * c - Y * s + x, X * s + Y * c + y]); lay(VOID, w => m([[-150 * mix(.6, 1, w), 0], [-8, -24 * w], [18 * w, -14 * w], [24 * w, 0], [18 * w, 14 * w], [-8, 24 * w]]), 6); lay(GOLD, w => move(ngon(25 * mix(.4, 1, w), 5, .46, t * 9), x, y), 5) } else { const k = EASE.o(clamp((t - .34) / .2)); lay(VOID, w => move(ngon(84 * k * mix(.4, 1, w), 8, .42, .2), 0, -20), 6); lay(GOLD, w => move(ngon(40 * k * mix(.4, 1, w), 5, .46), 0, -20), 4) } },
    fist() { const h = clamp(t / .2), y = mix(TOP - 160 - GY, 4, h * h * h); g.translate(0, y); if (h < 1) { g.globalAlpha = base * .7; part(GOLD[2], [[-34, -120], [34, -120], [16, -330], [-16, -330]]); g.globalAlpha = base } part('#c07a10', [[-26, -190], [26, -190], [30, -96], [-30, -96]], 7); part('#ffc93a', [[-6, -190], [26, -190], [30, -96], [0, -96]]); part('#8a819a', [[-52, -78], [-34, -104], [36, -104], [54, -80], [56, -30], [42, 0], [-40, 0], [-56, -28]], 8); part('#5a5268', [[-52, -78], [-34, -104], [-22, -60], [-14, 0], [-40, 0], [-56, -28]]); for (let i = 0; i < 4; i++) part('#b4abc6', move([[-10, -14], [10, -14], [11, 12], [-9, 12]], -34 + i * 24, -14), 4); part('#ffc93a', move([[-18, 10], [0, -14], [18, 10], [0, 3]], 4, -62)) },
    cleave() { const q = EASE.o(clamp(t / .2)), a = mix(-1.9, 1, q), from = mix(a - 2.3, a, clamp((t - .14) / .18)); lay(GOLD, w => { const o = [], i = []; for (let k = 0; k <= 16; k++) { const v = k / 16, b = mix(from, a, v), d = Math.sin(Math.PI * v) * 42 * w; o.push([Math.cos(b) * 150, Math.sin(b) * 78]); i.unshift([Math.cos(b) * (150 - d), Math.sin(b) * (78 - d * .52)]) } return [...o, ...i] }) },
    riposte() { const l = 62 * pop, w = 1 - u; for (const r of [.75, -.75]) { g.save(); g.rotate(r); lay(STEEL, z => [[-l, 0], [0, -8 * z * w], [l, 0], [0, 8 * z * w]], 4); g.restore() } },
    blast() { const q = EASE.o(clamp(t / .16)); lay(FIRE, w => ngon(66 * q * mix(.35, 1, w), 9, .56, p.seed), 6); part('#ffffff', ngon(18 * q, 9, .56, p.seed)) },
    pierce() { const x = EASE.o(clamp(t / .18)) * 560, w = 1 - clamp((t - .16) / .26); lay(GOLD, z => [[Math.max(0, x - 480), 0], [x - 70, -19 * z * w], [x, 0], [x - 70, 19 * z * w]], 6); for (let i = 1; i < 5; i++) if (i * 100 < x) { g.strokeStyle = GOLD[2]; g.lineWidth = 4 * w; g.stroke(oval(i * 100, 0, 9, 30 * (.6 + u * .8))) } },
    step() { const o = EASE.o(clamp(t / .22)) * 26, w = 1 - clamp((t - .18) / .22); for (const [y, l, h] of [[-26, 46, 8], [-4, 74, 11], [18, 56, 9], [36, 34, 6]]) lay(VOID, z => [[24 - o, y - h * z * w], [30 - o, y], [24 - o, y + h * z * w], [-l * mix(.55, 1, z) - o, y + 3]], 4) },
    void() { const r = 50 * EASE.s(clamp(t / .25)) * (1 - clamp((t - .56) / .12)); if (r > 1) { const claw = (z, k) => Array.from({ length: 30 }, (_, i) => { const q = -i / 30 * TAU - t * 7 * k, d = [1.7, 1.16, 1][i % 3] * r * z; return [Math.cos(q) * d, Math.sin(q) * d] }); part(VOID[3], claw(1, 1), 6); part(VOID[2], claw(.84, 1.2)); g.fillStyle = INK; g.fill(oval(0, 0, r * .76)); g.fillStyle = VOID[1]; g.fill(oval(r * .2, -r * .24, r * .12)) } else lay(VOID, w => ngon(110 * EASE.o(clamp((t - .66) / .14)) * mix(.4, 1, w), 6, .22, .3), 5) },
    ice() { const q = pop * (u > .86 ? 1 + (u - .86) * 2 : 1); g.globalAlpha = base * .82; for (const [x, h, w, a] of [[-24, 56, 12, -.18], [22, 62, 13, .16], [0, 82, 16, 0]]) { g.save(); g.translate(x, 4); g.rotate(a); part(ICE[3], [[-w, 0], [-w, -h * .7 * q], [0, -h * q], [w, -h * .7 * q], [w, 0]], 5); part(ICE[2], [[-w * .3, 0], [-w * .3, -h * .76 * q], [0, -h * q], [w, -h * .7 * q], [w, 0]]); part(ICE[1], [[w * .3, -h * .12], [w * .3, -h * .74 * q], [w * .75, -h * .68 * q], [w * .75, -h * .3]]); g.restore() } },
    bleed() { for (let i = 0; i < 3; i++) { const y = t * (90 + i * 40) - 10, x = (i - 1) * 13; lay(BLOOD, w => move([[0, -13], [6, 0], [4, 8], [0, 10], [-4, 8], [-6, 0]], x, y, mix(.35, 1, w)), 4) } },
    venom() { for (let i = 0; i < 4; i++) { const q = clamp(t * 2.4 - i * .16), r = (5 + i % 2 * 4) * Math.sin(Math.PI * clamp(q * .9 + .08)), x = (i - 1.5) * 13 + Math.sin(t * 9 + i) * 3, y = 6 - q * 46; if (r < .6) continue; g.fillStyle = INK; g.fill(oval(x, y, r + 2.4)); g.fillStyle = VENOM[3]; g.fill(oval(x, y, r)); g.fillStyle = VENOM[2]; g.fill(oval(x + r * .14, y - r * .14, r * .78)); g.fillStyle = VENOM[1]; g.fill(oval(x + r * .3, y - r * .34, r * .26)) } },
    burn() { for (let i = 0; i < 3; i++) { const h = (34 + i % 2 * 16) * Math.sin(Math.PI * clamp(u * .9 + .1)), x = (i - 1) * 16, s = Math.sin(t * 22 + i * 2) * 5; lay(FIRE, w => move([[-11, 0], [-13, -h * .35], [-5 + s, -h * .6], [s, -h], [8 + s * .5, -h * .5], [13, -h * .3], [10, 0], [0, 6]], x, 16, mix(.45, 1, w)), 5) } }
  }; D[p.id]?.(); g.restore()
}
