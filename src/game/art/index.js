// The only door into the art. Screens load this file on demand, so the rest of the app starts without it.
import { DETAIL } from './pixel.js'
import { REALMS } from './realms.js'
import { paintScene } from './scenes.js'
import { HAIR, LOCKS, SKINS } from './heroes.js'
import { ART } from './gear.js'
import { Fight } from './fight.js'

let shared = null
/** One item on its own, centred, in whole pixels. */
const drawItem = (cv, id) => { shared ??= new Fight(document.createElement('canvas'), { fixed: 1, app: true }); shared.t = 1; shared.icon(cv, id) }
/** The hero standing still. Returns the figure, so it can be animated with idle() and draw(). */
const stand = (cv, { realm = 0, tier = 1, look, worn, shot = [1.62, -22, -72] }) => {
  const f = new Fight(cv, { fixed: 1, app: true, realm, tier, style: look, gear: worn, shot }); f.E = []; f.P = []; f.word = null; f.c.sw = -2.3; f.c.re = 9; f.t = 2; for (let i = 0; i < 60; i++) f.idle(1 / 60); f.blink = 2; f.draw(); return f
}
/** A small painting of a realm. */
const drawRealm = (cv, i) => {
  const g = cv.getContext('2d'), q = DETAIL.mid, S = paintScene(REALMS[i], q), z = Math.max(1, Math.round(cv.height / 60)), D = (c, x, y) => g.drawImage(c, x * z, y * z, c.width * z, c.height * z), w = Math.ceil(cv.width / z), oy = Math.round(cv.height / z) - Math.round(286 * q); g.imageSmoothingEnabled = false
  for (let x = -40; x < w; x += S.sky.width) D(S.sky, x, Math.min(0, oy + 24)); if (S.sun) D(S.sun, Math.round(w * .66 - S.sun.width / 2), Math.max(-8, Math.round(oy + REALMS[i].sun[1] * q - S.sun.height / 2))); for (const c of [...S.layers.slice(0, 3), S.ground]) for (let x = -132; x < w; x += c.width) D(c, x, oy)
}
const looks = { hair: Object.entries(HAIR).map(([id, h]) => ({ id, name: h.n })), skins: SKINS, locks: LOCKS }
const palette = REALMS.map(r => ({ dark: r.body, panel: r.body2, rim: r.rim, hot: r.blade[2] }))
export { ART, Fight, drawItem, drawRealm, looks, palette, stand }
