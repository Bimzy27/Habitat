/* Key art and the heroes for the press kit, put together from the game's own drawings. Used by press.mjs. */
import { Fight } from '/src/game/art/fight.js'
import { dress, stand } from '/src/game/art/index.js'
import { sight } from '/src/game/art/scenes.js'
import { ITEMS } from '/src/game/rules/items.ts'

const SIZE = 1300, FOOT = 960, MOMENT = 2.75
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const picture = async src => { const i = new Image(); i.src = src; await i.decode(); return i }
const outfit = realm => Object.fromEntries(ITEMS.filter(i => i.realm === realm).map(i => [{ ring: 'ring1', trinket: 'trinket1' }[i.slot] ?? i.slot, i.id]))

/** One hero in the outfit of a realm, on nothing. The light behind him fades out before the edge. */
async function hero(race, realm) {
  const worn = outfit(realm); await dress(race, worn)
  const c = canvas(SIZE, SIZE), f = stand(c, { realm, worn, race, shot: [1, -6, -62] }), g = c.getContext('2d')
  f.t = MOMENT; g.clearRect(0, 0, SIZE, SIZE); f.P = []; f.draw()
  const d = g.getImageData(0, 0, SIZE, SIZE)
  for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i + 3]; if (a && a < 150) { const x = i / 4 % SIZE, y = i / 4 / SIZE | 0; d.data[i + 3] = a * Math.min(1, Math.min(x, SIZE - 1 - x, y, SIZE - 1 - y) / 260) } }
  g.putImageData(d, 0, 0); return c
}
/** Cuts away what is empty around it. */
function trim(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let l = c.width, r = 0, t = c.height, b = 0
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 12) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y) }
  const o = canvas(r - l + 1, b - t + 1); o.getContext('2d').drawImage(c, -l, -t); return o
}
async function scene(w, h, realm, sky) {
  await sight(realm); const c = canvas(w, h), s = canvas(w, Math.round(h * (1 + sky))), f = new Fight(s, { fixed: 1, app: true, realm, lite: true })
  f.sharp = 1.6; f.g = s.getContext('2d'); f.g.setTransform(f.u, 0, 0, f.u, 0, 0); f.scenery(); c.getContext('2d').drawImage(s, 0, -h * sky); return c
}
window.heroPicture = async (race, realm) => trim(await hero(race, realm)).toDataURL('image/png')
/** who: [people, outfit, x, where the feet are, how tall, looking left]. logo: [middle, top, width] */
window.sceneArt = async ({ w, h, realm, sky, who, logo }) => {
  const c = await scene(w, h, realm, sky), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
  for (const [race, set, x, foot, tall, left] of who) { const p = await hero(race, set), z = tall / 560; g.save(); g.translate(x, foot); if (left) g.scale(-1, 1); g.drawImage(p, -SIZE / 2 * z, -FOOT * z, SIZE * z, SIZE * z); g.restore() }
  if (logo) { const i = await picture('/press/logo.png'), [x, y, wide] = logo; g.drawImage(i, x - wide / 2, y, wide, wide * i.height / i.width) }
  return c.toDataURL('image/jpeg', .93)
}
/** A painting of the store page (store/art), without the words on it. */
window.asJpeg = async src => { const i = await picture(src), c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/jpeg', .93) }
/** The small copy that the page shows. */
window.small = async (src, wide) => { const i = await picture(src), w = Math.min(wide, i.width), c = canvas(w, Math.round(w * i.height / i.width)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .84) }
document.title = 'ready'
