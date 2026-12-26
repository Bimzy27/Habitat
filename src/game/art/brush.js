/* Drawing tools that behave like a hand with a brush: lines swell and taper, edges wander, nothing is a perfect circle.
   Shapes redraw with a slightly different wobble a few times a second, the way hand-drawn frames do ("line boil"). */
const NZ = Array.from({ length: 4096 }, (_, n) => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }), nz = i => NZ[(i | 0) & 4095]
const ST = { boil: 0, seed: 0 }, LOOSE = 0
const begin = s => { ST.seed = s | 0 }
const size = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y) } return [Math.min(b - a, d - c), (a + b) / 2, (c + d) / 2, b - a, d - c] }
const wander = (p, amp) => { amp *= LOOSE; const s = (ST.seed += 17); return p.map(([x, y, k], i) => [x + nz(s + i * 5 + ST.boil * 977) * amp, y + nz(s + i * 5 + 2 + ST.boil * 977) * amp, k]) }
// A closed drawn shape. Sharp turns stay sharp, everything else flows. A third value of 1 forces a point, 0 forces a curve.
const form = (p, loose = 1, turn = 1.35) => {
  const [z, cx, cy] = size(p), n = p.length, w = wander(p, Math.min(.75, .12 + z * .016) * loose), q = new Path2D(), T = w.map((b, i) => { const a = w[(i + n - 1) % n], c = w[(i + 1) % n], u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]), d = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); if (b[2] === 1 || (b[2] === undefined && d > turn)) return null; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l] })
  q.moveTo(w[0][0], w[0][1]); for (let i = 0; i < n; i++) { const a = w[i], b = w[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * .34, s = T[i], e = T[(i + 1) % n]; q.bezierCurveTo(a[0] + (s ? s[0] * l : (b[0] - a[0]) * .3), a[1] + (s ? s[1] * l : (b[1] - a[1]) * .3), b[0] - (e ? e[0] * l : (b[0] - a[0]) * .3), b[1] - (e ? e[1] * l : (b[1] - a[1]) * .3), b[0], b[1]) } q.closePath(); q.z = z; q.cx = cx; q.cy = cy; return q
}
const chis = p => form(p, 1, .82), soft = p => form(p)
const poly = p => { const [z, cx, cy] = size(p), w = wander(p, Math.min(.5, z * .02)), q = new Path2D(); w.forEach((a, i) => i ? q.lineTo(a[0], a[1]) : q.moveTo(a[0], a[1])); q.closePath(); q.z = z; q.cx = cx; q.cy = cy; return q }
// Never a true circle: a lumpy blob.
const ball = (x, y, r, ry = r, rot = 0) => { const n = r < 3 ? 6 : 9, c = Math.cos(rot), s = Math.sin(rot), k = (ST.seed += 11), p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + nz(k + i) * .16, d = 1 + nz(k + i * 3 + 1) * .09, u = Math.cos(a) * r * d, v = Math.sin(a) * ry * d; p.push([x + u * c - v * s, y + u * s + v * c, 0]) } return form(p, .6) }
const join = l => { const q = new Path2D(); let z = 0; for (const p of l) { q.addPath(p); if ((p.z || 0) >= z) { z = p.z || 0; q.cx = p.cx; q.cy = p.cy } } q.z = z; return q }
const limb = (a, b, w1, w2, m1 = w1 * 1.12, m2 = w1) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.cos(t), s = Math.sin(t), q = (u, v) => [a[0] + c * u * l - s * v, a[1] + s * u * l + c * v, 0]; return form([q(-.06, w1 * .7), q(.08, w1), q(.36, m1), q(.72, (w2 + m1) * .47), q(1, w2), q(1.06, 0), q(1, -w2), q(.62, -(w2 + m2) * .46), q(.3, -m2), q(.04, -w1), q(-.08, -w1 * .5)]) }
const bone = (a, b, u, v) => limb(a, b, u, v, (u + v) / 2, (u + v) / 2)
const spin = (x, y, a, s = 1) => { const c = Math.cos(a) * s, n = Math.sin(a) * s; return (u, v) => [x + u * c - v * n, y + u * n + v * c] }
// An open brush line through the points: thin, swelling, thin. from/to set how much weight each end keeps.
const stroke = (p, w = 1.2, from = .1, to = .05) => {
  const s = (ST.seed += 13), P = wander(p, .22), n = Math.max(5, P.length * 4), L = [], R = [], at = u => { const f = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], h = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); return [h(0), h(1)] }
  for (let i = 0; i <= n; i++) { const u = i / n, a = at(u), b = at(Math.min(1, u + .02)), c = at(Math.max(0, u - .02)), t = Math.atan2(b[1] - c[1], b[0] - c[0]), k = w * .5 * (Math.max(u < .5 ? from : to, Math.sin(Math.PI * u) ** .7) * (1 + nz(s + i) * .16)); L.push([a[0] - Math.sin(t) * k, a[1] + Math.cos(t) * k]); R.unshift([a[0] + Math.sin(t) * k, a[1] - Math.cos(t) * k]) }
  const q = new Path2D(); [...L, ...R].forEach((a, i) => i ? q.lineTo(a[0], a[1]) : q.moveTo(a[0], a[1])); q.closePath(); q.z = w; return q
}
// Dry brush: a bundle of bristles that start and stop at different places.
const dry = (g, x, y, len, wid, ang, col, al = .5) => { const s = (ST.seed += 23), q = g.px || .45, n = al < .2 ? 1 : 2; g.fillStyle = col; for (let i = 0; i < n; i++) { if (nz(s + i * 9) > al * 2.6 - .7) continue; const w = Math.max(1, Math.round((2 + Math.abs(nz(s + i)) * Math.min(6, len * .1)))), X = Math.round((x + nz(s + i * 3) * len * .4) * q), Y = Math.round((y + nz(s + i * 5) * wid * .9) * q); g.fillRect(X / q, Y / q, w / q, 1 / q); if (nz(s + i * 7) > .1) g.fillRect((X + 1) / q, (Y + 1) / q, Math.max(1, w - 2) / q, 1 / q) } }
export { NZ, nz, ST, LOOSE, begin, size, wander, form, chis, soft, poly, ball, join, limb, bone, spin, stroke, dry }
