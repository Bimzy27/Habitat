/* Draws a clan's banner from the parts in ../rules/banner.ts. It stands apart from the rest of the art, so a page can show one without loading the fight. */
import { LISTS, TRIMS } from '../rules/banner'

/** The outlines and patterns, in the order of LISTS. */
const SHAPES = {
  dawn: [
    [[0, 0], [100, 0], [100, 150], [50, 118], [0, 150]],
    [[0, 0], [100, 0], [100, 112], [50, 152], [0, 112]],
    [[0, 0], [100, 0], [100, 136], [0, 136]],
    [[0, 0], [100, 0], [100, 146], [80, 146], [80, 130], [60, 130], [60, 146], [40, 146], [40, 130], [20, 130], [20, 146], [0, 146]]
  ],
  maw: [
    [[0, 0], [100, 0], [98, 128], [88, 118], [82, 140], [70, 124], [58, 156], [48, 130], [36, 146], [28, 122], [14, 138], [2, 116]],
    [[0, 0], [100, 0], [100, 108], [90, 150], [76, 112], [64, 126], [50, 112], [36, 126], [24, 112], [10, 150], [0, 108]],
    [[0, 0], [100, 0], [100, 150], [78, 130], [62, 142], [56, 96], [48, 140], [30, 122], [0, 134]],
    [[0, 0], [100, 0], [96, 110], [84, 152], [76, 112], [62, 154], [54, 112], [38, 154], [32, 110], [14, 146], [4, 106]]
  ]
}, PATTERNS = { dawn: ['Plain', 'Halves', 'Chevron', 'Cross', 'Rays', 'Bars'], maw: ['Plain', 'Halves', 'Chevron', 'Slash', 'Rays', 'Claws'] }
const poly = (p, k = 1) => { const q = new Path2D(); p.forEach(([x, y], i) => i ? q.lineTo(x * k, y * k) : q.moveTo(x * k, y * k)); q.closePath(); return q }
/** Draws a banner 100 wide and about 156 high, with its rod above it. b: a Flag, side: whose, trim: the rank of the clan, im: the picture of its emblem. */
export function paintBanner(g, b, side, trim, im) {
  const S = LISTS[side], maw = side === 'maw', cloth = poly(SHAPES[side][b.shape]), a = S.field[b.field][1], c = S.field[b.second][1], [metal, dark] = TRIMS[trim], ink = '#0b0d18', pattern = PATTERNS[side][b.pattern]
  g.save(); g.lineJoin = 'round'
  g.save(); g.clip(cloth); g.fillStyle = a; g.fillRect(-5, -5, 110, 170); g.fillStyle = c
  if (pattern === 'Halves') g.fillRect(50, 0, 60, 170)
  if (pattern === 'Chevron') for (const y of [72, 116]) g.fill(poly([[0, y + 24], [50, y - 14], [100, y + 24], [100, y + 46], [50, y + 8], [0, y + 46]]))
  if (pattern === 'Cross') { g.fillRect(39, 0, 22, 170); g.fillRect(0, 50, 100, 22) }
  if (pattern === 'Bars') for (const x of [12, 74]) g.fillRect(x, 0, 14, 170)
  if (pattern === 'Slash') g.fill(poly([[100, 0], [100, 40], [0, 150], [0, 106]]))
  if (pattern === 'Rays') for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; g.fill(poly([[50, 62], [50 + Math.cos(t) * 160, 62 + Math.sin(t) * 160], [50 + Math.cos(t + .26) * 160, 62 + Math.sin(t + .26) * 160]])) }
  if (pattern === 'Claws') for (const x of [14, 40, 66]) g.fill(poly([[x + 22, 8], [x + 30, 20], [x + 12, 92], [x - 6, 134], [x + 4, 84]]))
  g.fillStyle = 'rgba(4,6,24,.2)'; for (const x of [0, 34, 70]) g.fillRect(x, 0, 14, 170); g.fillStyle = 'rgba(4,6,24,.3)'; g.fillRect(0, 0, 100, 9) // folds, in flat tones
  g.lineWidth = maw ? 9 : 13; g.strokeStyle = ink; g.stroke(cloth); g.lineWidth = maw ? 5 : 9; g.strokeStyle = maw ? dark : metal; g.stroke(cloth); g.restore()
  if (trim === 5) { g.save(); g.shadowColor = maw ? '#ff6a3a' : '#5fb4ff'; g.shadowBlur = 10; g.lineWidth = 2; g.strokeStyle = metal; g.stroke(cloth); g.restore() }
  g.lineWidth = 3.4; g.strokeStyle = ink; g.stroke(cloth)
  if (maw) for (const y of [26, 56, 86]) for (const x of [2, 98]) { const d = poly([[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]]); g.fillStyle = metal; g.fill(d); g.lineWidth = 1.6; g.stroke(d) }
  if (im) { g.imageSmoothingQuality = 'high'; g.save(); g.fillStyle = 'rgba(4,6,24,.22)'; g.beginPath(); g.arc(50, 64, 38, 0, 7); g.fill(); g.restore(); g.drawImage(im, 10, 24, 80, 80) }
  // The rod: steel with points for the one side, a bone in iron for the other.
  g.strokeStyle = ink; g.lineWidth = 3
  const part = (p, f) => { const q = poly(p); g.fillStyle = f; g.fill(q); g.stroke(q) }
  if (maw) { part([[-14, -12], [-6, -6], [106, -6], [114, -12], [118, -2], [110, 6], [-10, 6], [-18, -2]], '#dcc9a0'); for (const x of [8, 82]) part([[x, -9], [x + 10, -9], [x + 10, 9], [x, 9]], metal) }
  else { part([[-4, -5], [104, -5], [104, 5], [-4, 5]], '#6f7894'); part([[-4, -8], [-18, 0], [-4, 8]], metal); part([[104, -8], [118, 0], [104, 8]], metal); for (const x of [12, 45, 78]) part([[x, -8], [x + 10, -8], [x + 10, 9], [x, 9]], metal) }
  g.restore()
}
const FILES = import.meta.glob('../../assets/emblems/*.webp', { eager: true, query: '?url', import: 'default' }), CREST = import.meta.glob('../../assets/factions/crest-*.webp', { eager: true, query: '?url', import: 'default' }), had = new Map()
/** The picture of an emblem, fetched once. */
export const emblem = (side, n) => {
  const id = LISTS[side].emblem[n][0], url = id === 'crest' ? CREST[`../../assets/factions/crest-${side}.webp`] : FILES[`../../assets/emblems/${id}.webp`]; let p = had.get(url)
  if (!p) { p = fetch(url).then(r => r.blob()).then(createImageBitmap); p.catch(() => had.delete(url)); had.set(url, p) } return p
}
/** A banner as a picture of its own, 140 by 180 units with the cloth at 20, 14. k: how many pixels a unit is. */
export async function bannerSheet(b, side, trim, k, cv = document.createElement('canvas')) { const im = await emblem(side, b.emblem).catch(() => null); cv.width = Math.round(140 * k); cv.height = Math.round(180 * k); const g = cv.getContext('2d'); g.scale(k, k); g.translate(20, 14); paintBanner(g, b, side, trim, im); return cv }
