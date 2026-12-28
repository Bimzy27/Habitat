// The only door into the art. Screens load this file on demand, so the rest of the app starts without it.
import { REALMS } from './realms.js'
import { drop, paintScene, TW } from './scenes.js'
import { ART } from './gear.js'
import { FIGURE } from './heroes.js'
import { heroPieces, need } from './painted.js'
import { Fight } from './fight.js'
import { Show } from './show.js'

let shared = null
const ITEMS = import.meta.glob('../../assets/items/*.webp', { eager: true, query: '?url', import: 'default' })
/** One item on its own, centred. Items are paintings, everything else is drawn. Tells when it is there. */
const drawItem = async (cv, id) => {
  const url = ITEMS[`../../assets/items/${id}.webp`]; if (url) { const c = await createImageBitmap(await (await fetch(new URL(url, import.meta.url))).blob()), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, cv.width, cv.height); c.close(); return }
  shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); shared.t = 1; shared.icon(cv, id)
}
/** Gets everything ready to draw this hero in this gear. */
const dress = (race, worn) => need(heroPieces(FIGURE[race] || 'wanderer', worn))
/** The hero standing still, once dress() is done. Returns the figure, so it can be animated with idle() and draw(). */
const stand = (cv, { realm = 0, tier = 1, worn, race, shot = [1.62, -22, -72] }) => {
  const f = new Fight(cv, { fixed: 1, app: true, realm, tier, gear: worn, race, shot }); f.E = []; f.P = []; f.word = null; const w = f.way; f.c.sw = w === 'bow' ? .35 : w === 'staff' ? -1.32 : -2.3; f.c.re = w === 'bow' ? 16 : w === 'staff' ? 15 : 9; f.t = 2; for (let i = 0; i < 60; i++) f.idle(1 / 60); f.blink = 2; f.draw(); return f
}
/** A small painting of a realm. */
const THUMBS = {}
const drawRealm = (cv, i) => {
  const key = [i, cv.width, cv.height].join(); if (THUMBS[key]) { cv.getContext('2d').drawImage(THUMBS[key], 0, 0); return }
  const g = cv.getContext('2d'), R = REALMS[i], S = paintScene(R, 1, true), k = cv.height / 190, W = cv.width / k, D = (c, x, y, w = TW, h = 320) => g.drawImage(c, x, y, w, h); g.setTransform(k, 0, 0, k, 0, -88 * k)
  D(S.sky, 0, 0); if (S.sun) D(S.sun, W * .66 - S.D / 2, Math.max(104, R.sun[1]) - S.D / 2, S.D, S.D); for (const c of [...S.layers.slice(0, 3), ...S.floor]) for (let x = -130; x < W; x += TW) D(c, x, c.y, TW, c.h); g.setTransform(1, 0, 0, 1, 0, 0); drop(S); const t = THUMBS[key] = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; t.getContext('2d').drawImage(cv, 0, 0)
}
const palette = REALMS.map(r => ({ dark: r.body, panel: r.body2, rim: r.rim, hot: r.blade[2] }))
export { ART, Fight, Show, dress, drawItem, drawRealm, palette, stand }
