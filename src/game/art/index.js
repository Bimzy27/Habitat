// The only door into the art. Screens load this file on demand, so the rest of the app starts without it.
import { REALMS } from './realms.js'
import { ART } from './gear.js'
import { figure, HEROES } from './heroes.js'
import { foePieces, heroPieces, need, painting, wash } from './painted.js'
import { Pal, traits } from './pets.js'
import { Fight } from './fight.js'
import { Show } from './show.js'
import { REEL } from './reel.js'
import { GY, H, HZ } from './util.js'
import { FOE } from './figure.js'
import { drop, paintScene, sight, TW } from './scenes.js'

let shared = null
const ARTS = import.meta.glob('../../assets/pieces/w-aw-*.webp', { eager: true, query: '?url', import: 'default' }) // the artifact weapons are shown with the painting he holds
const ITEMS = import.meta.glob('../../assets/items/*.webp', { eager: true, query: '?url', import: 'default' })
const WORN = import.meta.glob('../../assets/pieces/*-{vein,amber,wreck,fang,shell,jail,king,link,siege,sky}.webp', { eager: true, query: '?url', import: 'default' }), MORE = import.meta.glob('../../assets/pieces/{w-bo,w-st,w-wd,w-sp,w-ax,w-ma,w-sw,w-pi,w-cl,w-gl,of,ne,he,ba}-*.webp', { eager: true, query: '?url', import: 'default' })
/** Newer items have no second picture of their own: what is worn or held is shown, so the download stays small. */
const wornUrl = id => ['w-' + id, id].map(n => WORN[`../../assets/pieces/${n}.webp`] ?? MORE[`../../assets/pieces/${n}.webp`]).find(Boolean)
/** How far down the middle of a sigil lies over its ring: lower in the gold one, which has a crown on top. Printed by the script that cuts them. */
const SITS = { 2: .505, 3: .505, 4: .54 }
/** One item on its own, centred. Items are paintings, everything else is drawn. Tells when it is there. */
const drawItem = async (cv, id) => {
  // A sigil that was won again lies over the ring of its metal. Put together here, so twelve sigils in four steps are fifteen pictures.
  const r = /^(sigil-[a-z]+)-([234])$/.exec(id); if (r && !ITEMS[`../../assets/items/${id}.webp`]) { const c = document.createElement('canvas'); c.width = c.height = Math.round(cv.width * .72); await drawItem(cv, `sigil-ring-${r[2]}`); await drawItem(c, r[1]); cv.getContext('2d').drawImage(c, (cv.width - c.width) / 2, cv.height * SITS[r[2]] - c.height / 2); return }
  const own = ITEMS[`../../assets/items/${id}.webp`], url = own ?? ARTS[`../../assets/pieces/w-${id}.webp`] ?? wornUrl(id); if (url) { const c = await createImageBitmap(await (await fetch(new URL(url, import.meta.url))).blob()), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; const k = own ? 1 : .96 * Math.min(1, c.width / c.height), q = own ? 1 : .96 * Math.min(1, c.height / c.width); g.drawImage(c, cv.width * (1 - k) / 2, cv.height * (1 - q) / 2, cv.width * k, cv.height * q); c.close(); return }
  shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); shared.t = 1; shared.icon(cv, id)
}
/** An enemy of a realm on guard, in the light its rank in the bestiary gives it, as it stands in the fight. dark: only its shadow, for one that was never met. */
const drawFoe = async (cv, id, realm, dark) => {
  await need(foePieces('dawn', id, false, realm)); shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); const g = cv.getContext('2d'), was = [shared.g, shared.realm], e = { k: id, id: 0, age: .4, s: 1, x: 0, z: FOE[id].fly ? 16 : 0 }, k = cv.width / 118
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, cv.width / 2, cv.height - 17 * k - GY * k); if (dark) g.filter = 'brightness(0) opacity(.55)'; g.imageSmoothingQuality = 'high'
  shared.g = g; shared.realm = realm; shared.t = .3; shared.creature(e, 0, 1, true); [shared.g, shared.realm] = was; g.filter = 'none'
}
/** The boss of a realm (0 to 6) as nothing but a shadow with its eyes alight, for one that is still to come. It stands on the lower edge and fills the canvas. */
const drawShadow = async (cv, realm) => {
  const n = `boss${realm}-4`; await need([n]); const b = painting(n); if (!b) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = Math.min(W * .94 / b.width, H * .96 / b.height), w = b.width * k, h = b.height * k, x = (W - w) / 2, y = H - h, e = Math.max(1, W / 90)
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; for (const [c, dx, dy] of [[REALMS[realm].rim, e, -e], ['#0c0a1c', 0, 0]]) { const s = wash(b, 'source-in', c); g.globalAlpha = dx ? .7 : 1; g.drawImage(s, x + dx, y + dy, w, h); s.width = s.height = 0 } g.globalAlpha = 1
  // Of the face only the eyes can be seen: two half moons under a brow that leans inwards.
  const z = w / 370; g.fillStyle = ['#ffb02e', '#5ff0ff', '#5ff0ff', '#8cffcb', '#5ff0ff', '#ffd23c', '#ff9a2e'][realm]
  EYES[realm].forEach(([X, Y], n) => { const d = n ? -1 : 1, r = 10 * z; g.save(); g.translate(x + X * z, y + Y * z); g.scale(d, 1); g.beginPath(); g.moveTo(-r, -r * .6); g.lineTo(r, r * .35); g.quadraticCurveTo(-r * .2, r * 1.1, -r, -r * .6); g.fill(); g.restore() })
}
/** Where the eyes of each boss are in its painting on guard, as if that were 370 wide. The last one is seen from the side. */
const EYES = [[[125, 131], [160, 128]], [[112, 172], [167, 163]], [[145, 126], [185, 124]], [[146, 156], [180, 157]], [[114, 140], [153, 133]], [[138, 127], [169, 120]], [[62, 130]]]
/** Gets everything ready to draw this hero in this gear. */
const dress = (race, worn) => need(heroPieces(figure(race, worn), worn))
/** How much larger than others somebody is in the world. On a page of his own nobody is small, so there it is taken back out. */
const sizeOf = (race, worn) => HEROES[figure(race, worn)].rig.z
/** How high the body of somebody of size 1 is, how much of a picture it fills at most, and how high the head of a human is. */
const BODY = 105, FILLS = .72, HEAD = 66, AIR = 5, TALLEST = Math.max(...Object.values(HEROES).map(h => h.rig.z)), BESIDE = .625
/** What he takes up with everything he wears and holds, from his feet: left, top, right, bottom. Read from a small picture, because the boxes of turned pieces are too wide. */
const extent = f => {
  const k = .6, L = 200, T = 260, w = 260, h = 200, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), was = f.g; c.width = w; c.height = h; g.setTransform(k, 0, 0, k, (L - f.hx) * k, (T - GY) * k); f.g = g; f.man(f.pose()); f.g = was
  const d = g.getImageData(0, 0, w, h).data; let a = w, b = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y } c.width = c.height = 0
  return [a / k - L - AIR, b / k - T - AIR, (x1 + 1) / k - L + AIR, (y1 + 1) / k - T + AIR]
}
/** The shot that shows him whole and as large as there is room, whatever his size. His body fills about the same in every stance, and only what is longer than the picture makes him step back. floor: how far down he stands. beside: for where peoples are compared, as large as he is next to the others: the tallest fills the picture, and everybody is shown from equally far away. In a narrow picture the end of a wide cape is left out then, never the weapon. */
const whole = (f, z, cv, floor, beside) => {
  const [l, t, r, b] = extent(f), q = Math.min(cv.height * (beside ? BESIDE / TALLEST : FILLS / z) / BODY, beside ? 9 : cv.width / (r - l), cv.height * floor / -t, cv.height / (b - t)), half = cv.width / q / 2, all = cv.height / q, over = Math.max(0, b - all * (1 - floor))
  return [H / all, beside ? Math.max(Math.min(0, l + half), r - half) : Math.min(Math.max(0, r - half), l + half), all * (.5 - floor) + over]
}
/** The hero standing still, once dress() is done. Returns the figure, so it can be animated with idle() and draw().
    shot: zoom and middle, in the units of the world. part: the same as it would be for a human, moved to where that is on him. Without either he is shown whole. beside: see whole(). */
const stand = (cv, { realm = 0, tier = 1, worn, race, shot, part, beside, floor = beside ? .95 : .9 }) => {
  const f = new Fight(cv, { fixed: 1, app: true, realm, tier, gear: worn, race, shot: shot ?? [1, 0, 0] }); f.E = []; f.P = []; f.word = null; const w = f.way; f.c.sw = w === 'bow' ? .35 : f.holdAt; f.c.re = w === 'bow' ? 16 : w === 'staff' ? 15 : 9; f.t = 2; for (let i = 0; i < 60; i++) f.idle(1 / 60); f.blink = 2
  if (!shot) { const z = sizeOf(race, worn); if (part) { const p = f.pose(), [x, y] = f.spot(p, p.hd), up = (GY - y) / HEAD; f.shot = [part[0] / z, part[1] * z + (x - f.hx) * -part[2] / HEAD, part[2] * up] } else f.shot = whole(f, z, cv, floor, beside) }
  f.draw(); return f
}
/** The scenery of a realm as a still, over the whole canvas. s: how large, feet: how far down the ground is on which somebody can stand. Painted at less than its full size and given back at once, because a phone has no room for more. */
const backdrop = async (cv, realm, { s, feet }) => {
  await sight(realm); const R = REALMS[realm], S = paintScene(R, Math.min(s, 1.6), true), g = cv.getContext('2d'), W = cv.width / s, over = (c, x, y, h) => { for (; x < W; x += TW) g.drawImage(c, x, y, TW + .6, h) }
  g.save(); g.imageSmoothingQuality = 'high'; g.translate(0, feet - GY * s); g.scale(s, s); over(S.sky, 0, -10 - Math.max(0, feet / s - GY), HZ + 18 + Math.max(0, feet / s - GY))
  if (R.sun) { const [k, y, r] = R.sun; g.drawImage(S.glow, W * k - r * 5, y - r * 5, r * 10, r * 10); g.drawImage(S.sun, W * k - S.D / 2, y - S.D / 2, S.D, S.D) }
  for (const c of [...S.layers, ...S.floor]) over(c, -90, c.y, c.h); g.restore(); drop(S)
}
const palette = REALMS.map(r => ({ dark: r.body, panel: r.body2, rim: r.rim, hot: r.blade[2] }))
export { ART, backdrop, Fight, Pal, traits, REEL, Show, dress, drawFoe, drawItem, drawShadow, palette, sizeOf, stand }
