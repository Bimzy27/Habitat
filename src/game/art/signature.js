import { TAU, GY, TOP, $r, clamp, mix, EASE } from './util.js'
import { oval, poly } from './brush.js'
/* The signature move of each stance (rules/signature.ts), chosen on the page Talents. They take turns with spells and with the attacks from the skill tree (skilled in skills.js) and never ask for a new pose.
   What one is for can be seen: crimson and one huge strike for bosses, teal and rushing forward for habits, gold and coins for gold. Flat tones and hard edges: [core, light, main, deep]. */
const INK = '#0d0716', GIANT = ['#ffffff', '#ffd3da', '#ff3f62', '#8a0f34'], TRAIL = ['#ffffff', '#d4fff6', '#22d3bf', '#0a5f63'], HOARD = ['#ffffff', '#fff3b8', '#ffc93a', '#b8620e'], STEEL = ['#ffffff', '#c9d0ea', '#6b7299', '#33385a']
export const HUE = { giant: GIANT, trail: TRAIL, hoard: HOARD }
/** at: when it lands, life: how long it can be seen, ring and land: what is heard. near: it begins at the hero. */
export const SIGNS = {
  'melee-giant': { at: .3, life: .8, ring: 'swing', land: 'slam' }, 'melee-trail': { at: .1, life: .75, ring: 'swing', land: 'spell-wind', near: 1 }, 'melee-hoard': { at: .2, life: .85, ring: 'swing', land: 'coin' },
  'ranged-giant': { at: .42, life: .9, ring: 'bow', land: 'crit' }, 'ranged-trail': { at: .1, life: .8, ring: 'bow', land: 'spell-wind', near: 1 }, 'ranged-hoard': { at: .2, life: 1, ring: 'bow', land: 'coin' },
  'magic-giant': { at: .38, life: .95, ring: 'bolt', land: 'spell-arcane' }, 'magic-trail': { at: .14, life: .95, ring: 'swing', land: 'spell-wind', near: 1 }, 'magic-hoard': { at: .5, life: 1.1, ring: 'bolt', land: 'coin' }
}
const goal = id => id.split('-')[1]
const hit = (f, from, to, d, o) => { for (const e of f.E) if (e.hp > 0 && e.x > from && e.x < to) f.hurt(e, d, { proc: 1, ...o }) }
const spray = (f, n, x, y, v, c) => f.many(n, () => { const a = $r(TAU), q = $r(v * .3, v); return { k: 'twinkle', x, y, c: Math.random() < .7 ? c[2] : '#ffffff', vx: Math.cos(a) * q, vy: Math.sin(a) * q - 40, d: 4, g: 120, s: $r(5, 14), life: $r(.35, .8), rot: $r(-.4, .4) } })
const coins = (f, n, x, y, up = 1) => f.many(n, i => ({ k: 'coin', x: x + $r(-30, 30), y, vx: $r(-150, 170), vy: -$r(190, 400) * up, g: 820, s: $r(4.4, 6), rot: $r(TAU), hold: $r(.4, .7) + i * .015, life: 2.4 }))
const wind = (f, x, c) => f.many(14, () => ({ k: 'streaky', x: x + $r(0, 190), y: GY - $r(6, 96), c: c[Math.random() < .6 ? 2 : 1], vx: $r(340, 760), s: $r(36, 90), life: $r(.2, .4) }))

/** He makes it, against whoever stands closest. */
export function signature(f, { id, name }, foe) {
  const s = SIGNS[id]; if (!s) return; const c = HUE[goal(id)], x = s.near ? f.hx + 24 : foe.boss ? f.edgeOf(foe) + 22 /* where a boss can be reached, not deep inside it */ : foe.x; f.ring(s.ring); if (name) f.say2(f.hx + 6, GY - 112, name, c[2])
  f.p({ k: 'glow', x: f.hx, y: GY - 40, c: c[2], s: 130, life: .4 }); f.p({ k: 'circle', own: 1, x: f.hx, y: GY + 2, c: c[2], s: 46, life: .9, vr: 2 }); f.p({ k: 'skill', id, x, y: GY, tall: foe.boss ? Math.max(1.25, .62 * (foe.big || 2)) : 1, from: f.hx - x, life: s.life, s: 1, seed: $r(9) })
  f.dues.push({ t: s.at, go: () => land(f, id, x, c, s, foe.boss) })
}
function land(f, id, x, c, s, boss) {
  f.ring(s.land); const g = goal(id)
  if (g === 'giant') { hit(f, x - 60, x + 80, boss ? 6 : 4, { up: 200, push: 110 }); f.shake = Math.max(f.shake, 14); f.flash = Math.max(f.flash, .22); f.zoom = Math.max(f.zoom, 1); f.p({ k: 'shock', x, y: GY, s: 26, life: .5 }); spray(f, 20, x, GY - 40, 600, c); f.dust(x, 9); if (id !== 'ranged-giant') { f.crater(x, true); f.heave(x, 1.2) } }
  else if (g === 'trail') { wind(f, x, c); f.shake = Math.max(f.shake, 6); for (let i = 0; i < 3; i++) f.dues.push({ t: i * .11, go: () => hit(f, x + i * 75 - 20, x + i * 75 + 90, 1.5, { push: 210, up: 120 }) }); spray(f, 12, x + 90, GY - 40, 440, c) }
  else { hit(f, x - 70, x + 100, 2.4, { up: 260 }); f.shake = Math.max(f.shake, 8); coins(f, f.lite ? 14 : 24, x, GY - 40); spray(f, 12, x, GY - 40, 440, c) }
}

const star = (r, n, deep, turn = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI + turn - Math.PI / 2, d = i % 2 ? r * deep : r; return [Math.cos(a) * d, Math.sin(a) * d] })
const at = (l, x, y, z = 1) => l.map(([a, b]) => [a * z + x, b * z + y])
/** Draws one of them, p.t seconds after it began. */
export function drawSign(g, p) {
  const s = SIGNS[p.id], c = HUE[goal(p.id)], t = p.t, u = t / p.life, h = clamp(t / s.at), after = clamp((t - s.at) / (p.life - s.at)), a = g.globalAlpha * clamp((1 - u) * 4); g.save(); g.translate(p.x, p.y); g.globalAlpha = a; g.lineJoin = 'miter'; g.miterLimit = 3
  const part = (col, pts, line = 0) => { const q = poly(pts); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(q) } g.fillStyle = col; g.fill(q) }, lay = (c, f, line = 6) => { part(c[3], f(1), line); part(c[2], f(.74)); part(c[1], f(.38)) }
  const burst = (y, r) => { const k = EASE.o(clamp((t - s.at) / .12)); if (t >= s.at) { g.globalAlpha = a * clamp((1 - after) * 2.4); lay(c, w => at(star(r * k * mix(.35, 1, w), 10, .46, p.seed), 0, y)); part('#ffffff', at(star(r * .28 * k, 10, .5, p.seed), 0, y)); g.globalAlpha = a } }
  const D = {
    // A sword taller than the boss swings over from behind him and splits whatever stands there.
    'melee-giant'() {
      const q = h * h * h, turn = mix(-2.5, -.02, q), L = 236 * p.tall; burst(-34, 92); g.translate(p.from - 30, -14)
      if (h < 1 || after < .25) { const from = mix(-2.5, turn - .9, clamp(h * 1.2)), to = turn, w = h < 1 ? 1 : 1 - after * 4; part(c[2], [...Array.from({ length: 13 }, (_, i) => { const b = mix(from, to, i / 12); return [Math.cos(b) * L, Math.sin(b) * L] }), ...Array.from({ length: 13 }, (_, i) => { const b = mix(to, from, i / 12), d = L - 74 * w * Math.sin(Math.PI * clamp((12 - i) / 12 * .5 + .5)); return [Math.cos(b) * d, Math.sin(b) * d] })]) }
      g.rotate(turn); part('#4a2a30', [[0, -7], [46, -7], [46, 7], [0, 7]], 7); part(HOARD[2], [[-12, 0], [-2, -11], [8, 0], [-2, 11]], 6)
      part(STEEL[3], [[52, -25], [L - 58, -19], [L, 4], [L - 46, 21], [52, 25]], 8); part(STEEL[2], [[52, -25], [L - 58, -19], [L, 4], [52, 0]]); part(STEEL[1], [[52, -25], [L - 58, -19], [L, 4], [L - 66, -9], [52, -13]]); part(c[3], [[62, -5], [L - 62, -3], [L - 40, 4], [L - 62, 9], [62, 8]]); part(c[2], [[62, -3], [L - 66, -1], [L - 46, 4], [L - 66, 6], [62, 5]]); part(c[1], [[62, -1], [L - 76, 1], [L - 60, 3], [62, 3]])
      part(HOARD[3], [[38, -46], [60, -30], [60, 30], [38, 46], [46, 14], [34, 0], [46, -14]], 7); part(HOARD[2], [[38, -46], [60, -30], [60, 0], [34, 0], [46, -14]]); part(c[2], at(star(11, 4, .6), 50, 0), 5)
    },
    // The herd he leads: bulls of wind, heads down, that run everyone over.
    'melee-trail'() {
      for (let i = 2; i >= 0; i--) { const q = clamp((t - i * .11) / .52); if (q <= 0 || q >= 1) continue; const z = 1.12 - i * .14, k = (t * 7 + i * .5) % 1 < .5 ? 1 : 0; g.globalAlpha = a * clamp((1 - q) * 3.4) * clamp(q * 9); g.save(); g.translate(EASE.o(q) * 300 - 50 - i * 26, 4 - i * 15 - Math.abs(Math.sin(t * 20 + i * 2)) * 11); g.scale(z, z)
        const near = k ? [[4, -30], [40, -14], [50, 2], [34, 4], [24, -6], [-12, -14]] : [[4, -30], [14, -12], [0, 4], [-15, 2], [-6, -11], [-14, -22]], hind = k ? [[-74, -40], [-104, -18], [-122, 2], [-105, 5], [-88, -12], [-54, -24]] : [[-74, -40], [-62, -14], [-46, 3], [-62, 5], [-78, -8], [-88, -26]]
        for (const l of [near, hind]) { part(TRAIL[3], l, 7) }
        part(TRAIL[3], [[-150, -58], [-96, -62], [-62, -66], [-34, -90], [-6, -92], [22, -76], [38, -58], [58, -30], [54, -17], [36, -13], [16, -28], [0, -18], [-40, -16], [-92, -24], [-128, -36], [-98, -44]], 8)
        part(TRAIL[2], [[-118, -57], [-60, -60], [-32, -84], [-6, -86], [20, -71], [33, -54], [51, -29], [34, -28], [12, -46], [-10, -36], [-44, -40], [-84, -44]]); part(TRAIL[1], [[-54, -62], [-30, -84], [-6, -86], [14, -75], [-8, -70], [-26, -60]])
        part('#d8cfe8', [[4, -66], [26, -58], [52, -64], [76, -92], [48, -82], [26, -80]], 7); part('#ffffff', [[10, -69], [28, -66], [50, -70], [76, -92], [48, -82], [26, -80]]); part(INK, [[18, -56], [40, -45], [36, -37], [22, -43]]); part('#ffffff', [[25, -50], [37, -43], [34, -40], [26, -43]]); part(INK, [[46, -27], [53, -25], [49, -20]])
        g.restore() }
    },
    // A golden fist comes up from below and shakes the coins out of them.
    'melee-hoard'() {
      const y = h < 1 ? mix(90, -86, EASE.o(h)) : mix(-86, -74, after), z = 1 + (h < 1 ? 0 : Math.sin(after * 9) * .05 * (1 - after)); g.save(); const floor = new Path2D(); floor.rect(-300, -700, 600, 706); g.clip(floor); g.translate(0, y); g.scale(z, z)
      part(HOARD[3], [[-26, 34], [26, 34], [34, 150], [-34, 150]], 7); part(HOARD[2], [[-4, 34], [26, 34], [34, 150], [0, 150]]); part('#4a5078', [[-36, 32], [36, 32], [40, 58], [-40, 58]], 7); part('#7d86b4', [[0, 32], [36, 32], [40, 58], [0, 58]])
      part(HOARD[3], [[-42, -22], [-30, -42], [34, -42], [44, -20], [42, 16], [28, 34], [-28, 34], [-42, 14]], 8); part(HOARD[2], [[-30, -42], [34, -42], [44, -20], [42, 16], [28, 34], [-4, 34], [-22, 10]]); for (let i = 0; i < 4; i++) { const x = -29 + i * 20; part(i > 1 ? HOARD[1] : '#ffd968', [[x - 9, -46], [x + 9, -46], [x + 10, -14], [x - 8, -14]], 5) } part('#ffd968', [[-34, -6], [6, -10], [12, 6], [-28, 14]], 5); g.restore(); burst(-92, 66)
    },
    // One arrow as long as a wagon. It takes aim first.
    'ranged-giant'() {
      const aim = clamp(t / .28), y = -52; if (t < s.at + .1) { const r = mix(84, 30, EASE.o(aim)); g.save(); g.translate(0, y); g.rotate(mix(1.4, 0, aim)); for (const [w, col] of [[10, INK], [5, GIANT[2]]]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(oval(0, 0, r)) } for (let i = 0; i < 4; i++) { const b = i * TAU / 4, e = [Math.cos(b), Math.sin(b)]; part(GIANT[2], [[e[0] * (r + 16) - e[1] * 6, e[1] * (r + 16) + e[0] * 6], [e[0] * (r - 14), e[1] * (r - 14)], [e[0] * (r + 16) + e[1] * 6, e[1] * (r + 16) - e[0] * 6]], 4) } g.restore() }
      if (t > .28) { const q = clamp((t - .28) / (s.at - .28)), x = h < 1 ? mix(p.from, -6, q * q) : mix(-6, 26, EASE.o(after)), L = 190; burst(y, 88); g.save(); g.translate(x, y); if (h < 1) part(GIANT[2], [[-L - 120, 0], [-L * .5, -9], [-L * .5, 9]]); part('#4a2a30', [[-L, -5], [0, -5], [0, 5], [-L, 5]], 7); lay(GIANT, w => [[-L - 22 * w, -24 * w], [-L + 34, -24 * w], [-L + 54, 0], [-L + 34, 24 * w], [-L - 22 * w, 24 * w], [-L + 2, 0]], 6)
        part(STEEL[3], [[-16, -26], [70, 0], [-16, 26], [2, 0]], 8); part(STEEL[1], [[-16, -26], [70, 0], [2, 0]]); part(GIANT[2], [[4, -8], [42, 0], [4, 8], [10, 0]], 4); g.restore() }
    },
    // Five arrows low over the ground, each with the wind behind it.
    'ranged-trail'() {
      for (let i = 0; i < 5; i++) { const q = clamp((t - i * .05) / .44); if (q <= 0 || q >= 1) continue; const x = q * 400 - 20, y = -24 - i * 22 + Math.sin(q * 4 + i) * 6; g.globalAlpha = a * clamp((1 - q) * 4); g.save(); g.translate(x, y); g.rotate((i - 2) * -.03); lay(TRAIL, w => [[-150 * mix(.45, 1, w), 0], [-46, -13 * w], [-18, -7 * w], [-18, 7 * w], [-46, 13 * w]], 5); part('#ffffff', [[-60, -2.5], [6, -2.5], [6, 2.5], [-60, 2.5]], 4); part(TRAIL[1], [[2, -12], [36, 0], [2, 12], [10, 0]], 5); g.restore() }
    },
    // Whoever it hits stands there in solid gold for a moment.
    'ranged-hoard'() {
      if (h < 1) { const x = mix(p.from, 0, h), y = -56; part(HOARD[2], [[x - 150, y], [x - 20, y - 9], [x - 20, y + 9]]); part(HOARD[3], [[x - 62, y - 4], [x, y - 4], [x, y + 4], [x - 62, y + 4]], 6); part(HOARD[1], [[x - 4, y - 15], [x + 32, y], [x - 4, y + 15], [x + 6, y]], 6); return }
      const k = EASE.s(clamp((t - s.at) / .12)), gone = clamp((after - .5) / .3), z = p.tall; if (gone < 1) { g.globalAlpha = a * (1 - gone); g.save(); g.scale(z * (1 + gone * .25), z * k * (1 + gone * .25)); const gem = [[-44, 4], [-54, -46], [-32, -96], [4, -118], [38, -92], [54, -42], [42, 4]]; part(HOARD[3], gem, 8); part(HOARD[2], [[-32, -96], [4, -118], [38, -92], [54, -42], [42, 4], [-4, 4], [-14, -52]]); part('#ffdf74', [[4, -118], [38, -92], [54, -42], [16, -58]]); part(HOARD[1], [[-32, -96], [4, -118], [-14, -52]]); part('#e8961c', [[-14, -52], [16, -58], [20, 4], [-4, 4]]); g.restore() }
      for (let i = 0; i < 3; i++) { const b = clamp((t - s.at - i * .09) / .3); if (b > 0 && b < 1) part('#ffffff', at(star(20 * Math.sin(Math.PI * b), 4, .2), [-26, 24, 4][i] * z, [-80, -52, -24][i] * z)) }
    },
    // A lance from the sky, with a ring of light at every height it falls through.
    'magic-giant'() {
      const q = h * h, y = mix(TOP - 240 - GY, 6, q); for (let i = 0; i < 3; i++) { const on = clamp((t - i * .05) / .14) * (1 - clamp((t - s.at - .1 - i * .05) / .2)), r = (74 - i * 16) * on; if (r < 3) continue; for (const [w, col] of [[11, INK], [6, GIANT[2]], [2, GIANT[1]]]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(oval(0, -70 - i * 72, r, r * .3)) } }
      burst(-16, 96); g.translate(0, y); g.scale(p.tall, p.tall); if (h < 1) part(GIANT[2], [[-20, -250], [20, -250], [7, -460], [-7, -460]])
      part(GIANT[3], [[0, 4], [-26, -62], [-17, -98], [-11, -292], [0, -316], [11, -292], [17, -98], [26, -62]], 8); part(GIANT[2], [[0, 4], [26, -62], [17, -98], [11, -292], [0, -316], [0, -90]]); part(GIANT[1], [[0, -18], [11, -62], [5, -96], [3, -280], [-3, -280], [-5, -96], [-11, -62]]); part(HOARD[2], [[-44, -118], [-18, -104], [18, -104], [44, -118], [22, -88], [-22, -88]], 6); part('#ffffff', at(star(13, 4, .5), 0, -98), 4)
    },
    // A wave as high as a house rolls over them from his side.
    'magic-trail'() {
      const q = clamp(t / (p.life * .9)), x = EASE.w(q) * 330 - 30, rise = EASE.s(clamp(t / .2)), H = 118 * rise * (1 - clamp((q - .8) / .2) * .6); g.translate(x, 6)
      const crest = (w, d) => [[-150 * w - d, 0], [-96 * w - d, -H * .3 * w], [-48 * w, -H * .8 * w], [4, -H * w], [44 * w, -H * .94 * w], [66 * w, -H * .7 * w], [60 * w, -H * .52 * w], [44 * w, -H * .64 * w], [24 * w, -H * .6 * w], [20 * w, -H * .3 * w], [44 * w, 0]]
      part(TRAIL[3], crest(1, 0), 8); part(TRAIL[2], crest(.86, 4)); part('#7af0e0', [[-88, -H * .12], [-34, -H * .6], [8, -H * .82], [36, -H * .78], [6, -H * .66], [-16, -H * .36], [-30, -H * .08]]); for (const [dx, dy, r] of [[56, .9, 11], [72, .66, 9], [36, 1.04, 8], [84, .9, 6], [8, 1.1, 6]]) { const w = Math.sin(t * 18 + dx) * 3; g.fillStyle = INK; g.fill(oval(dx, -H * dy + w, r + 3)); g.fillStyle = '#ffffff'; g.fill(oval(dx, -H * dy + w, r)) }
    },
    // A ring of coins closes in on the ground, and everything they carry flies up in a pillar of gold.
    'magic-hoard'() {
      const r = h < 1 ? mix(128, 58, EASE.w(h)) : 58, turn = t * 5, ring = front => { for (let i = 0; i < 10; i++) { const b = i / 10 * TAU + turn, y = Math.sin(b); if (y > 0 !== front) continue; const w = Math.abs(Math.cos(b * 2 + t * 6)) * .6 + .4, R = 10; g.save(); g.translate(Math.cos(b) * r, -14 + y * r * .3); g.scale(w, 1); g.fillStyle = INK; g.fill(oval(0, 0, R + 3.4)); g.fillStyle = HOARD[3]; g.fill(oval(0, 0, R)); g.fillStyle = HOARD[2]; g.fill(oval(1, -1, R * .8)); g.fillStyle = HOARD[1]; g.fill(oval(1, -1, R * .36)); g.restore() } }
      for (const [w, col] of [[9, INK], [4.5, HOARD[2]]]) { g.strokeStyle = col; g.lineWidth = w; g.stroke(oval(0, 2, r * 1.12, r * .34)) } ring(false)
      if (h >= 1) { const k = EASE.s(clamp((t - s.at) / .12)), w = 40 * k * (1 - after); if (w > 1) { part(HOARD[3], [[-w, 0], [-w * .7, -480], [w * .7, -480], [w, 0]], 6); part(HOARD[2], [[-w * .7, 0], [-w * .5, -480], [w * .5, -480], [w * .7, 0]]); part(HOARD[1], [[-w * .26, 0], [-w * .2, -480], [w * .2, -480], [w * .26, 0]]) } burst(-10, 74) } ring(true)
    }
  }; D[p.id]?.(); g.restore()
}
