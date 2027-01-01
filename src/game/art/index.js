// The only door into the art. Screens load this file on demand, so the rest of the app starts without it.
import { REALMS } from './realms.js'
import { ART } from './gear.js'
import { FIGURE } from './heroes.js'
import { foePieces, heroPieces, need } from './painted.js'
import { Pal, traits } from './pets.js'
import { Fight } from './fight.js'
import { Show } from './show.js'
import { REEL } from './reel.js'
import { GY, HZ } from './util.js'
import { FOE } from './figure.js'
import { drop, paintScene, sight, TW } from './scenes.js'

let shared = null
const ARTS = import.meta.glob('../../assets/pieces/w-aw-*.webp', { eager: true, query: '?url', import: 'default' }) // the artifact weapons are shown with the painting he holds
const ITEMS = import.meta.glob('../../assets/items/*.webp', { eager: true, query: '?url', import: 'default' })
const WORN = import.meta.glob('../../assets/pieces/*-{vein,amber,wreck,fang,shell,jail,king,link,siege,sky}.webp', { eager: true, query: '?url', import: 'default' }), MORE = import.meta.glob('../../assets/pieces/{w-bo,w-st,w-wd,w-sp,w-ax,w-ma,w-sw,w-pi,w-cl,w-gl,of,ne,he,ba}-*.webp', { eager: true, query: '?url', import: 'default' })
/** Newer items have no second picture of their own: what is worn or held is shown, so the download stays small. */
const wornUrl = id => ['w-' + id, id].map(n => WORN[`../../assets/pieces/${n}.webp`] ?? MORE[`../../assets/pieces/${n}.webp`]).find(Boolean)
/** One item on its own, centred. Items are paintings, everything else is drawn. Tells when it is there. */
const drawItem = async (cv, id) => {
  const own = ITEMS[`../../assets/items/${id}.webp`], url = own ?? ARTS[`../../assets/pieces/w-${id}.webp`] ?? wornUrl(id); if (url) { const c = await createImageBitmap(await (await fetch(new URL(url, import.meta.url))).blob()), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; const k = own ? 1 : .96 * Math.min(1, c.width / c.height), q = own ? 1 : .96 * Math.min(1, c.height / c.width); g.drawImage(c, cv.width * (1 - k) / 2, cv.height * (1 - q) / 2, cv.width * k, cv.height * q); c.close(); return }
  shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); shared.t = 1; shared.icon(cv, id)
}
/** An enemy of a realm on guard, in the light its rank in the bestiary gives it, as it stands in the fight. dark: only its shadow, for one that was never met. */
const drawFoe = async (cv, id, realm, dark) => {
  await need(foePieces('dawn', id, false, realm)); shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); const g = cv.getContext('2d'), was = [shared.g, shared.realm], e = { k: id, id: 0, age: .4, s: 1, x: 0, z: FOE[id].fly ? 16 : 0 }, k = cv.width / 118
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, cv.width / 2, cv.height - 17 * k - GY * k); if (dark) g.filter = 'brightness(0) opacity(.55)'; g.imageSmoothingQuality = 'high'
  shared.g = g; shared.realm = realm; shared.t = .3; shared.creature(e, 0, 1, true); [shared.g, shared.realm] = was; g.filter = 'none'
}
/** Gets everything ready to draw this hero in this gear. */
const dress = (race, worn) => need(heroPieces(FIGURE[race] || 'wanderer', worn))
/** The hero standing still, once dress() is done. Returns the figure, so it can be animated with idle() and draw(). */
const stand = (cv, { realm = 0, tier = 1, worn, race, shot = [1.62, -22, -72] }) => {
  const f = new Fight(cv, { fixed: 1, app: true, realm, tier, gear: worn, race, shot }); f.E = []; f.P = []; f.word = null; const w = f.way; f.c.sw = w === 'bow' ? .35 : f.holdAt; f.c.re = w === 'bow' ? 16 : w === 'staff' ? 15 : 9; f.t = 2; for (let i = 0; i < 60; i++) f.idle(1 / 60); f.blink = 2; f.draw(); return f
}
/** The scenery of a realm as a still, over the whole canvas. s: how large, feet: how far down the ground is on which somebody can stand. Painted at less than its full size and given back at once, because a phone has no room for more. */
const backdrop = async (cv, realm, { s, feet }) => {
  await sight(realm); const R = REALMS[realm], S = paintScene(R, Math.min(s, 1.6), true), g = cv.getContext('2d'), W = cv.width / s, over = (c, x, y, h) => { for (; x < W; x += TW) g.drawImage(c, x, y, TW + .6, h) }
  g.save(); g.imageSmoothingQuality = 'high'; g.translate(0, feet - GY * s); g.scale(s, s); over(S.sky, 0, -10 - Math.max(0, feet / s - GY), HZ + 18 + Math.max(0, feet / s - GY))
  if (R.sun) { const [k, y, r] = R.sun; g.drawImage(S.glow, W * k - r * 5, y - r * 5, r * 10, r * 10); g.drawImage(S.sun, W * k - S.D / 2, y - S.D / 2, S.D, S.D) }
  for (const c of [...S.layers, ...S.floor]) over(c, -90, c.y, c.h); g.restore(); drop(S)
}
const palette = REALMS.map(r => ({ dark: r.body, panel: r.body2, rim: r.rim, hot: r.blade[2] }))
export { ART, backdrop, Fight, Pal, traits, REEL, Show, dress, drawFoe, drawItem, palette, stand }
