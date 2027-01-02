/* The one picture that is still drawn: the star with a level in it, whose middle has to hold three digits. Everything else is painted (assets/items, assets/icons).
   Drawn in a box of about 90 by 90.
   P = shaded solid part, F = flat plane on top, G = gives off light, X = its glow [core, light, main, deep]. */
import { oval, poly } from './brush.js'

const oct = (x, y, r, ry = r) => oval(x, y, r, ry)
const star = (x, y, r, k = .46, n = 5) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI, d = i % 2 ? r * k : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] }))
const IRON = '#5a6490' // dark metal
const ICONS = {
  // The sign for a level (ui/Signs.tsx). Its middle stays empty for the number.
  'sign-level': { draw({ P, F }) { P(IRON, star(45, 48, 58, .7)); P('#ffc63a', star(45, 48, 47, .72)); F('#b87414', poly([[45, 1], [45, 48], [73, 86], [45, 82], [17, 86], [21, 56], [0, 33], [31, 27]])); F('#ffd968', oct(45, 48, 27)) } },
}
export { ICONS }
