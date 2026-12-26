/* The pixel pipeline. Everything is drawn very small from flat colours, then every pixel is forced to be fully on or off and
   snapped to the exact colours used, then outlined. No smoothing survives inside a sprite. Light is added afterwards, smooth. */
const DETAIL = { chunky: .34, mid: .45, fine: .62 }, PAL = new Set(), RGB = {}
const rgb = c => RGB[c] ||= [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const use = c => { if (c && c[0] === '#') PAL.add(c.slice(0, 7)); return c }
// Reads one sample from the middle of every art pixel, so nothing blends, then matches it to the nearest colour in use.
const snap = (src, ss, g, w, h, line) => {
  const S = src.getImageData(0, 0, w * ss, h * ss).data, im = g.createImageData(w, h), d = im.data, P = [...PAL].map(rgb), n = P.length, memo = new Map(), o0 = ss >> 1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y * ss + o0) * w * ss + x * ss + o0) * 4, i = (y * w + x) * 4; if (S[s + 3] < 118) continue; d[i + 3] = 255; const r = S[s], v = S[s + 1], u = S[s + 2]; if (!n) { d[i] = r; d[i + 1] = v; d[i + 2] = u; continue } const key = (r << 16) | (v << 8) | u; let b = memo.get(key); if (b === undefined) { let m = 1e9; for (let j = 0; j < n; j++) { const a = r - P[j][0], c = v - P[j][1], z = u - P[j][2], e = a * a * .9 + c * c * 1.6 + z * z * .7; if (e < m) { m = e; b = j } } memo.set(key, b) } d[i] = P[b][0]; d[i + 1] = P[b][1]; d[i + 2] = P[b][2] }
  if (line) { // one-pixel outline: near-black, or a dark version of whatever it touches
    const a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] ? 1 : 0; const L = line === 'dark' ? rgb('#150d1a') : null
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a[i]) continue; const j = x > 0 && a[i - 1] ? i - 1 : x < w - 1 && a[i + 1] ? i + 1 : y > 0 && a[i - w] ? i - w : y < h - 1 && a[i + w] ? i + w : -1; if (j < 0) continue; const o = i * 4, s = j * 4; if (L) { d[o] = L[0]; d[o + 1] = L[1]; d[o + 2] = L[2] } else { d[o] = d[s] * .34 + 8; d[o + 1] = d[s + 1] * .26 + 4; d[o + 2] = d[s + 2] * .38 + 14 } d[o + 3] = 255 }
  }
  g.putImageData(im, 0, 0)
}
// Reduce a painted sheet to its own most common colours.
const reduce = (c, keep) => { const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, H = new Map(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const k = (d[i] >> 3 << 10) | (d[i + 1] >> 3 << 5) | (d[i + 2] >> 3); let o = H.get(k); if (!o) H.set(k, o = [0, 0, 0, 0]); o[0]++; o[1] += d[i]; o[2] += d[i + 1]; o[3] += d[i + 2] } const top = [...H.values()].sort((a, b) => b[0] - a[0]), pick = []; for (const t of top) { const v = [t[1] / t[0], t[2] / t[0], t[3] / t[0]]; if (pick.every(p => Math.abs(p[0] - v[0]) + Math.abs(p[1] - v[1]) + Math.abs(p[2] - v[2]) > 17)) pick.push(v); if (pick.length >= keep) break } PAL.clear(); for (const v of pick) PAL.add('#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join('')); snap(g, 1, g, c.width, c.height); PAL.clear(); return c }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16)
// Vertical ramp in a few flat colours, stepping between them with a dither pattern.
const ramp = (g, w, h, stops, steps, end) => { const im = g.createImageData(w, h), d = im.data, C = Array.from({ length: steps }, (_, i) => { const u = i / (steps - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(u)), a = rgb(stops[k]), b = rgb(stops[k + 1]); return a.map((v, j) => v + (b[j] - v) * (u - k)) }); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.min(1, y / end) * (steps - 1), k = Math.floor(u), f = u - k, t = f < .3 ? 0 : f > .7 ? 1 : (f - .3) / .4, c = C[Math.min(steps - 1, k + (t > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0))], i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255 } g.putImageData(im, 0, 0) }
export { DETAIL, PAL, RGB, rgb, use, snap, reduce, BAYER, ramp }
