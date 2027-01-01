import { Poser, stand } from './poses.js'
import { heroPieces, need } from './painted.js'
import { GY } from './util.js'
/* Draws one fighter of a clan battle: fourteen poses side by side on one sheet. 0 to 5 run, 6 waits, 7 to 10 strike, 11 is hit, 12 lies there, 13 cheers. at: where each is on the sheet, and where it belongs beside the feet. */
const hold = (f, c, shut) => { f.pace = f.run = 0; f.low = 0; f.t = 2; f.blink = shut ? -1 : 1; f.c = { ...stand(f), ...c }; f.hang(); for (let i = 0; i < 24; i++) f.swing(0) }
const B = { l: 150, t: 215, w: 300, h: 275 }, STRIKE = { melee: [['chop', .28], ['chop', .37], ['chop', .46], ['sweep', .36]], ranged: [['shot', .4], ['shot', .5], ['shot', .56], ['sky', .4]], magic: [['cast', .4], ['cast', .5], ['cast', .56], ['cast', .3]] }
export async function muster({ hero, st, gear, z }) {
  const pieces = heroPieces(hero, gear); await need(pieces); const f = new Poser(); Object.assign(f, { hero, gear, buff: { swift: 0, fuel: 0 }, tier: 1, realm: 0, hx: 0, atk: null, fierce: 0, blink: 1 })
  const acts = [...[0, 1, 2, 3, 4, 5].map(n => () => f.steps({ u: n / 6 })), () => f.breath({ u: .2 }), ...STRIKE[st].map(([n, t]) => () => f.move({ n, t })), () => hold(f, { sw: -2.7, lean: -.52, ox: -12, cr: 3, re: 14 }, 1), () => hold(f, { sw: 1.05, lean: .74, ox: 0, cr: 22, sy: .84, re: 13 }, 1), () => hold(f, { sw: -1.45, lean: -.2, ox: 0, cr: 2, sy: 1.06, re: 24 })]
  const cut = [], w = Math.ceil(B.w * z), h = Math.ceil(B.h * z), c = document.createElement('canvas'); c.width = w; c.height = h; const g = f.g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'
  for (const act of acts) {
    f.atk = null; f.fierce = 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); act(); const p = f.pose(); g.setTransform(z, 0, 0, z, B.l * z, B.t * z); g.translate(-(f.atk ? 0 : p.x), -GY); g.save(); f.outlined(() => f.man(p)); g.restore()
    const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (d[i] >>> 27) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y }
    if (x1 < x0) { x0 = y0 = x1 = y1 = 0 } cut.push([g.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1), Math.round(x0 - B.l * z), Math.round(y0 - B.t * z)])
  }
  let x = 0, y = 0, row = 0; const W = Math.ceil(890 * z), at = cut.map(([d, ox, oy]) => { if (x + d.width > W) { x = 0; y += row + 2; row = 0 } const q = [x, y, d.width, d.height, ox, oy]; x += d.width + 2; row = Math.max(row, d.height); return q })
  c.width = W; c.height = y + row; const G = c.getContext('2d'); cut.forEach(([d], i) => G.putImageData(d, at[i][0], at[i][1])); return { c, at, z }
}
