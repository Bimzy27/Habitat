/* The hero as a jointed puppet, and the player that draws him. All our own: no library, nothing to license.
   Bones carry pictures. Stiff pieces hang on one bone. Arms and legs are one painting on a mesh, every point shared out between the bones it lies between, so a joint bends without a seam.
   The game says where hips, head, hands and feet are. The player finds the knees and elbows, and draws the layers in the order the pose asks for. Down is plus, angles are clockwise, as everywhere in the game. */
import { bend, mix, clamp } from './util.js'
const soft = v => { v = clamp(v); return v * v * (3 - 2 * v) }
/** Length of one half of a leg or an arm. The painting is stretched over the bones. */
export const LEN = { leg: 11.6, arm: 11.6 }
/** Long arms, short legs: whoever is built another way says so. */
const lengths = who => ({ leg: who.leg || LEN.leg, arm: who.arm || LEN.arm })
/** How large boots are, next to how they are painted. */
const BOOT = .86
/** Layers, back to front. A pose may move them about. */
export const ORDER = ['tail', 'back', 'leg-far', 'greave-far', 'boot-far', 'arm-far', 'cuff-far', 'hand-far', 'pad-far', 'body', 'seat', 'leg-near', 'greave-near', 'boot-near', 'chest', 'belt', 'neck', 'shield', 'arm-near', 'cuff-near', 'pad-near', 'lining', 'head', 'helm', 'ear', 'weapon', 'string-a', 'string-b', 'hand-near']
const SIDE = ['near', 'far']
/* Bones and what they hang on. The halves of each limb are placed by reach(), not by hand. */
const TREE = [['hip'], ['torso', 'hip'], ['collar', 'torso'], ['head'], ['helm', 'head'], ['girdle', 'hip'], ['weapon'], ['shield'], ['string-a'], ['string-b'], ...SIDE.flatMap(s => [['plate-' + s, 'torso'], ['hipjoint-' + s, 'hip'], ['shoulder-' + s, 'torso'], ['ankle-' + s], ['hand-' + s], ['wrist-' + s, 'hand-' + s], ...['thigh', 'knee', 'shin', 'upper', 'elbow', 'fore'].map(b => [b + '-' + s, 'reach'])])]
const HANGS = { tail: 'hip', body: 'torso', seat: 'torso', chest: 'collar', back: 'collar', belt: 'girdle', neck: 'collar', ear: 'head', lining: 'helm' }, boneOf = l => { const [a, s] = l.split('-'); return HANGS[l] || { boot: 'ankle-', cuff: 'fore-', pad: 'plate-' }[a]?.concat(s) || l }
// Bracers that are painted standing up.
const RINGS = new Set(['wr-cord', 'wr-eclipse'])
// Shoulder plates with a straight edge on the side of the neck. The far one is turned round.
const SIDED = new Set(['sh-rune'])
// How far a shoulder plate is turned from the way it was painted, in degrees, so that its lower rim lies level across an arm that hangs down.
const TURNED = { 'sh-amber': 20, 'sh-cinder': 30, 'sh-dragon': -20, 'sh-hide': 10, 'sh-iron': -10, 'sh-jail': 25, 'sh-king': 15, 'sh-link': 20, 'sh-lion': -15, 'sh-pads': 20, 'sh-shell': 12, 'sh-siege': 8, 'sh-sky': 15, 'sh-storm': -15, 'sh-tide': 8, 'sh-vein': 25, 'sh-wood': -15, 'sh-wreck': 15 }
// What would vanish behind his body and big head stands out over a shoulder.
const PACK = { banner: { x: -20, y: -4, z: 1.45, a: -.3 }, jar: { x: -21, y: 9, z: 1.1, a: -.12 }, twin: { x: -4, y: 1, z: 1.25 } }
/** Sorts every picture into its layer: where it sits on its bone, or how its mesh follows two. */
export function build(T, { weapons, who }) {
  const LEN = lengths(who), cw = who.cw || who.w, ch = who.ch || 1, n = who.n, l = who.of || n, stout = who.w * .8 + ch * .2, sleeve = Math.max(who.w, T[l + '-arm'].w / 15.1), A = {}, far = (s, p) => s === 'far' ? p + '~far' : p, put = (layer, name, o) => { (A[layer] ||= {})[name] = o }
  /** A stiff piece, held at its own point. */
  const rigid = (layer, name, { s = '', z = 1, sx = 1, key = name, x = 0, y = 0, a = 0, flip = false } = {}) => { const t = T[name]; if (!t) return; put(layer, key, { img: far(s, name), bone: boneOf(layer), x: t.x * z * sx + x, y: t.y * z + y, w: t.w * z * sx, h: t.h * z, a, flip }) }
  /** A whole limb. Points: which bones pull at it, where it lies for each of them, and how strongly. */
  const skin = (layer, name, s, [up, pad, low, end], L, part, wide = 1) => { const t = T[name]; if (!t) return; const bare = part === 'shin', top = part === 'foot' ? t.ankle - .5 : t.y, own = name.includes('+'), ka = L / t.knee, kb = L / (t.ankle - t.knee), H = (bare ? t.ankle + (own && kb > 1.3 ? 0 : -2.5) : t.y + t.h) - top, cols = 3, pts = [], foot0 = end && !bare, high = own && name.startsWith('fe-'), turn = end ? 8 : Math.max(8, T[l + '-arm'].w * 1.15), z = turn / 8, skirt = end && !part && name === l + '-leg' && who.hips && !who.of && who.over
    // Only the joints bend, so only they are cut finely. What lies between them moves as one piece. Every cut is work each time he is painted.
    const cuts = [top, ...(skirt ? [top + 2.8, top + 5.6] : []), ...(high ? [0] : [-4, -2, 0, 2, 4]).map(v => t.knee + v * z), ...(foot0 ? (high ? [-9, -5, -3.2, -1.5, 0, 2.5] : [-2.5, 0, 2.5]).map(v => t.ankle + v) : []), top + H].filter((y, i, all) => y >= top && y <= top + H && all.indexOf(y) === i), rows = cuts.length - 1, stiff = j => { if (skirt && cuts[j + 1] <= top + 8.4) return false; const a = cuts[j] - t.knee, b = cuts[j + 1] - t.knee, c = cuts[j] - t.ankle, d = cuts[j + 1] - t.ankle; return (high || b <= -4 * z || a >= 4 * z) && (!foot0 || d <= (high ? -9 : -2.5) || c >= 2.5) }
    for (const y of cuts) for (let c = 0; c <= cols; c++) { const x = t.x + t.w * c / cols, past = (y - t.knee) * (high && y < t.knee ? .45 : 1), lift = high ? t.up : 0, m = high ? 1 : soft(past / turn + .5), mid = 1 - Math.abs(m * 2 - 1), foot = part === 'foot' ? 1 : high ? 1 - (1 - soft((y - t.ankle + 1.5) / 7 + .5)) * .8 * (1 - soft((x - 11) / 6 + .5) * soft((y - t.ankle + 7) / 4 + .5)) : foot0 ? soft((y - t.ankle) / 5 + .5) * (own ? .3 : 1) : 0
      const X = (x - (layer.startsWith('greave') && !own ? 1.5 : 0)) * wide * (end && y === t.y ? who.hips || 1 : 1) * (own && bare && y > t.ankle - 3 ? .5 : 1), pull = [[up, y * ka, -X, m < .5 ? 1 - mid : 0], [pad, past * (past < 0 ? ka : kb), -X, mid], [low, past * kb - lift, -X, m >= .5 ? 1 - mid : 0]].map(q => (q[3] *= 1 - foot, q)); if (skirt && y < t.knee) { const k = .75 * (1 - soft((y - top) / (t.knee - top))); for (const q of pull) q[3] *= 1 - k; pull.push(['hipjoint', X, y * ka, k]) } if (end) pull.push([end, X, y - t.ankle - lift, foot]); pts.push({ u: c / cols, v: (y - t.y) / t.h, pull: pull.filter(q => q[3] > .001).map(q => [q[0] + '-' + s, ...q.slice(1)]) }) }
    const tri = []; for (let j = 0; j < rows; j++) { const a = j * (cols + 1), d = a + cols + 1; if (stiff(j)) tri.push([a, a + cols, d, d + cols]); else for (let c = 0; c < cols; c++) tri.push([a + c, a + c + 1, d + c], [a + c + 1, d + c + 1, d + c]) } put(layer, part ? name + '-' + part : name, { img: far(s, name), pts, tri }) }
  /** A boot turns with the foot below the ankle and with the shin above it, or the leg would step out of its side. However tall it is painted, it ends at the knee. Broad people get broad boots, not tall ones, and those lean less with the shin, or the front folds into itself. */
  const boot = (s, k, t) => { const z = BOOT * who.w, tall = Math.min(who.w, 1.08), q = BOOT * tall, lean = Math.min(1, 1.05 / who.w) ** 2, up = t.y * q + sole + 4.6 * (1 - tall), H = t.h * q, low = -2, tight = Math.min(1, 1.15 * (LEN.leg + low) / (low - up)), cuts = [up, -8, -6, -4, -2, up + H].filter((y, i, all) => !i || y > up + 1 || i === all.length - 1), pts = [], tri = []
    for (const y of cuts) for (const c of [0, 1, 2]) { const x = t.x * z + 2 + t.w * z * c / 2, d = y > low ? y : low + (y - low) * tight, foot = 1 - (1 - soft((y + 5) / 6 + .5)) * lean; pts.push({ u: c / 2, v: (y - up) / H, pull: [['ankle', x, d, foot], ['shin', LEN.leg + d, -x, 1 - foot]].filter(q => q[3] > .001).map(q => [q[0] + '-' + s, ...q.slice(1)]) }) }
    for (let j = 0; j + 1 < cuts.length; j++) { const a = j * 3; if (!j || j + 2 === cuts.length) tri.push([a, a + 2, a + 3, a + 5]); else for (const c of [a, a + 1]) tri.push([c, c + 1, c + 3], [c + 1, c + 4, c + 3]) } put('boot-' + s, k, { img: far(s, k), pts, tri }) }
  /** A bracer goes round the lower arm: its wide end to the elbow, the narrow one to the hand. Most are painted lying down, a little tilted. */
  const cuff = (s, k, t) => { const ring = RINGS.has(k); put('cuff-' + s, k, { img: far(s, k), bone: 'fore-' + s, x: ring ? -t.w / 2 : t.x, y: ring ? -t.h / 2 : t.y, w: t.w, h: t.h, a: ring ? -Math.PI / 2 : 0, flip: !ring, at: [LEN.arm * .5, 0], k: ring ? [.74 * who.w, .8 * who.w] : [.86 * who.w, 1.08 * who.w] }) }
  const LEG = ['thigh', 'knee', 'shin', 'ankle'], ARM = ['upper', 'elbow', 'fore'], L0 = T[l + '-leg'], sole = L0.y + L0.h - L0.ankle - 3
  for (const s of SIDE) {
    skin('leg-' + s, l + '-leg', s, LEG, LEN.leg); for (const part of ['shin', 'foot']) skin('leg-' + s, l + '-leg', s, LEG, LEN.leg, part); for (const o of ['', '0']) skin('arm-' + s, l + '-arm' + o, s, ARM, LEN.arm); A['arm-' + s][l + '-arm0'] ||= A['arm-' + s][l + '-arm']; for (const g of ['hammer', 'thrust', 'fist']) rigid('hand-' + s, [`${l}-${s}-${g}`, `${l}-near-${g}`, `${l}-near-hammer`].find(k => T[k]), { s, key: g })
    for (const k in T) { if (k.includes('+')) continue; const t = T[k], z = .74 * who.w; if (/^leg-/.test(k)) { skin('greave-' + s, k, s, LEG, LEN.leg, '', who.w); skin('greave-' + s, k, s, LEG, LEN.leg, 'shin', who.w) } else if (/^sleeve-/.test(k)) skin('arm-' + s, k, s, ARM, LEN.arm, '', sleeve); else if (/^fe-/.test(k)) boot(s, k, t); else if (/^wr-/.test(k)) cuff(s, k, t); else if (/^sh-/.test(k)) rigid('pad-' + s, k, { s, z: (s === 'far' ? .72 : .86) * who.w * (who.pads || 1), a: -(TURNED[k] || 0) * Math.PI / 180, flip: s === 'far' && SIDED.has(k) }) }
  }
  for (const k in T) { if (k.includes('+')) continue; const t = T[k]; if (/^hb-/.test(k)) rigid('hand-near', k, { z: who.w }); else if (/^ha-/.test(k)) rigid('hand-far', k, { s: 'far', z: .86 * who.w }); else if (/^seat-/.test(k)) { const b = T[n + '-body'], f = b.h / 31.74, z = .82 * f; rigid('seat', k, { z, sx: b.w * 1.03 / (t.h > 20 ? t.w - 4 : t.w) / z, y: -3.8 * f }) } else if (/^wa-/.test(k)) rigid('belt', k, { z: .84 * stout, sx: cw / stout }); else if (/^ne-/.test(k)) rigid('neck', k, { z: .8 * who.w }); else if (/^of-/.test(k)) rigid('shield', k) }
  rigid('tail', n + '-tail'); rigid('body', n + '-body'); for (const k of who.packs) rigid('back', k, { x: -3, y: 7, ...PACK[k] }); for (const k of who.chests) rigid('chest', k, { z: .82 * ch, sx: cw / ch }); for (const k of who.heads) rigid(/-ear$/.test(k) ? 'ear' : 'head', k); for (const k of who.helms) { const in1 = T[k + '-in'] ? k + '-in' : k + '~in', t = T[in1] || T[k]; rigid('helm', k); put('lining', k, { img: in1, bone: 'helm', x: t.x, y: t.y, w: t.w, h: t.h }) }
  // Chests painted for one body (wolf+stone) hang from his collar at their own size. Leg armor and boots painted for one (leg-cinder+thorn) lie on his leg as it is painted and bend with it. They all stand in for the ones everybody else wears.
  for (const k in T) { const [id, whose] = k.split('+'); if (whose !== l) continue; if (who.chests.includes(id)) { rigid('chest', k); A.chest[id] = A.chest[k]; continue } for (const s of SIDE) { const on = A[(id.startsWith('fe-') ? 'boot-' : 'greave-') + s]; if (id.startsWith('fe-')) { skin('boot-' + s, k, s, LEG, LEN.leg); on[id] = on[k] } else for (const part of ['', 'shin']) { skin('greave-' + s, k, s, LEG, LEN.leg, part); const e = part && '-' + part; on[id + e] = on[k + e] } } }
  // Weapons lie along their bone, with the grip at its foot. So does a second blade in the other hand.
  for (const k in weapons) { const { a, b, at, l } = weapons[k]; const l1 = /^w-of-/.test(k) ? 'shield' : 'weapon'; put(l1, k, { img: k, bone: l1, x: -a[0], y: -a[1], w: 512, h: 512, a: -Math.atan2(b[1] - a[1], b[0] - a[0]), at: [-l * at, 0] }) }
  for (const s of 'ab') put('string-' + s, 'string', { img: 'string', bone: 'string-' + s, x: 0, y: -1.5, w: 1, h: 3 }); return A
}
const ONE = [1, 0, 0, 1, 0, 0], times = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]], place = (x, y, a = 0, sx = 1, sy = 1) => { const c = Math.cos(a), s = Math.sin(a); return [c * sx, s * sx, -s * sy, c * sy, x, y] }, on = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
export class Rig {
  constructor(has, image, who = {}) { this.len = lengths(who); this.has = has; this.image = image; this.own = {}; this.W = {}; this.worn = {} }
  set(n, x, y, a = 0, sx = 1, sy = 1) { this.own[n] = place(x, y, a, sx, sy) }
  wear(layer, n) { this.worn[layer] = n && this.has[layer]?.[n] || null }
  /** Works out where every bone is. */
  settle() {
    const W = this.W; for (const [n, up] of TREE) if (up !== 'reach') W[n] = times(up ? W[up] : ONE, this.own[n] || ONE)
    for (const s of SIDE) { this.reach('hipjoint-' + s, 'ankle-' + s, ['thigh', 'knee', 'shin'].map(b => b + '-' + s), this.len.leg, 1); this.reach('shoulder-' + s, 'wrist-' + s, ['upper', 'elbow', 'fore'].map(b => b + '-' + s), this.len.arm, -1) }
  }
  /** Which way both halves of an arm point when it reaches from a shoulder to a wrist. */
  static arm(a, b, L = LEN.arm) { const e = bend(a, b, Math.max(L, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + .02), -1); return [Math.atan2(e[1] - a[1], e[0] - a[0]), Math.atan2(b[1] - e[1], b[0] - e[0])] }
  /** Knees bend forward, elbows back. Too far away, both halves get a little longer. The joint itself turns half as far as the bone after it, which keeps the limb as thick in the bend as elsewhere. */
  reach(from, to, [up, pad, low], L, side) { const W = this.W, a = W[from].slice(4), b = W[to].slice(4), d = Math.hypot(b[0] - a[0], b[1] - a[1]), e = bend(a, b, Math.max(L, d / 2 + .02), side), q1 = Math.atan2(e[1] - a[1], e[0] - a[0]), q2 = q1 + Math.atan2(Math.sin(Math.atan2(b[1] - e[1], b[0] - e[0]) - q1), Math.cos(Math.atan2(b[1] - e[1], b[0] - e[0]) - q1)), z = Math.hypot(e[0] - a[0], e[1] - a[1]) / L; W[up] = place(...a, q1, z); W[pad] = place(...e, mix(q1, q2, .5), z); W[low] = place(...e, q2, z); (this.long ||= {})[up] = z }
  /** Draws him, and tells how much room he took. */
  draw(g, order) {
    this.settle(); const B = [1e9, 1e9, -1e9, -1e9], seen = (x, y) => { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y) }
    for (const layer of order) { const o = this.worn[layer]; if (!o) continue; const img = this.image(o.img); if (!img) continue; if (o.pts) { this.mesh(g, img, o, seen); continue } let m = times(this.W[o.bone], place(...(o.at || [0, 0]), o.k ? 0 : o.a, ...(o.k || []))); if (o.k || o.flip) m = times(m, place(0, 0, o.k ? o.a : 0, o.flip ? -1 : 1)); for (const [x, y] of [[0, 0], [o.w, 0], [0, o.h], [o.w, o.h]]) seen(...on(m, o.x + x, o.y + y)); g.save(); g.transform(...m); g.drawImage(img, o.x, o.y, o.w, o.h); g.restore() }
    return { cx: (B[0] + B[2]) / 2, cy: (B[1] + B[3]) / 2, w: B[2] - B[0], h: B[3] - B[1] }
  }
  mesh(g, img, o, seen) {
    const P = o.pts.map(p => { let x = 0, y = 0; for (const [b, u, v, k] of p.pull) { const q = on(this.W[b], u, v); x += q[0] * k; y += q[1] * k } seen(x, y); return [x, y, p.u * img.width, p.v * img.height] })
    for (const t of o.tri) { const [p, q, r, z4] = t.map(i => P[i]), all = z4 ? [p, q, z4, r] : [p, q, r], a = q[0] - p[0], b = q[1] - p[1], c = r[0] - p[0], d = r[1] - p[1], u = q[2] - p[2], v = q[3] - p[3], s = r[2] - p[2], w = r[3] - p[3], k = u * w - s * v; if (!k) continue
      const m = [(a * w - c * v) / k, (b * w - d * v) / k, (c * u - a * s) / k, (d * u - b * s) / k], cx = p[0] + (a + c) / (z4 ? 2 : 3), cy = p[1] + (b + d) / (z4 ? 2 : 3)
      // Neighbours overlap by a hair, or the ground shows through the seams.
      g.save(); g.beginPath(); for (const [x, y] of all) { const l = Math.hypot(x - cx, y - cy) || 1, z = 1 + .7 / l, o = z4 ? Math.sign((x - cx) * c + (y - cy) * d) * .4 / (Math.hypot(c, d) || 1) : 0; g.lineTo(cx + (x - cx) * z + c * o, cy + (y - cy) * z + d * o) } g.clip(); g.transform(...m, p[0] - m[0] * p[2] - m[2] * p[3], p[1] - m[1] * p[2] - m[3] * p[3]); g.drawImage(img, 0, 0); g.restore() }
  }
}
