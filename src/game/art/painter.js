import { Poser } from './poses.js'
import { Reel } from './reel.js'
/* Draws the fight's pictures in a thread of its own. A new monster is some sixty pictures and a new move a dozen, which used to stop the
   fight for a moment each. Now the fight goes on with the pose it has until the next one arrives. The pictures are made without the
   graphics chip, so they never stand in its way either. */
export function paint(port) {
  const poser = new Poser(), reel = new Reel(); reel.soft = { willReadFrequently: true }
  port.onmessage = ({ data: job }) => {
    const { key } = job
    try {
      const s = poser.picture(reel, job), film = reel.press(s), c = s.c.transferToImageBitmap(), l = s.l?.transferToImageBitmap() || null, free = [s.c, s.l]
      port.postMessage({ key, s: { ...s, c, l } }, l ? [c, l] : [c]); film.then(film => { if (film) port.postMessage({ key, film }); for (const c of free) if (c && reel.free.length < 6) reel.free.push(c) }, () => {})
    } catch (e) { port.postMessage({ error: String(e?.stack || e) }) }
  }
  port.postMessage({ on: true })
}
