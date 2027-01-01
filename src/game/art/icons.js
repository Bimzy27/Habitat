/* The few pictures that are still drawn: the star with a level in it, whose middle has to hold three digits, and what tokens.js builds on. Everything else is painted (assets/items).
   Drawn in a box of about 90 by 90.
   P = shaded solid part, F = flat plane on top, G = gives off light, X = its glow [core, light, main, deep]. */
import { oval, poly } from './brush.js'

const oct = (x, y, r, ry = r) => oval(x, y, r, ry)
const dia = (x, y, r, ry = r) => poly([[x, y - ry], [x + r, y], [x, y + ry], [x - r, y]])
const box = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
const star = (x, y, r, k = .46, n = 5) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI, d = i % 2 ? r * k : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] }))
// Dark metal, gold and bone, the house materials. The second of each is its shadow.
const IRON = '#5a6490', IRON2 = '#343b64', GOLD = '#eba92c', GOLD2 = '#a8641a', BONE = '#f0e4c6'
const spark = (x, y, r) => star(x, y, r, .3, 4)
/** A small scowling skull, about 40 wide. */
const skull = ({ P, F }, x, y, s = 1) => {
  const q = p => poly(p.map(([a, b]) => [x + a * s, y + b * s])), two = p => [q(p), q(p.map(([a, b]) => [-a, b]))]
  P(BONE, q([[-13, -17], [13, -17], [20, -6], [18, 6], [11, 9], [10, 19], [-10, 19], [-11, 9], [-18, 6], [-20, -6]])); F('#b8a47c', q([[-13, -17], [-6, -17], [-12, -4], [-8, 8], [-6, 19], [-10, 19], [-11, 9], [-18, 6], [-20, -6]])); F('#1c1024', [...two([[3, 0], [16, -6], [14, 5], [6, 6]]), q([[0, 5], [3, 10], [-3, 10]]), q([[-5, 13], [-3, 13], [-3, 19], [-5, 19]]), q([[3, 13], [5, 13], [5, 19], [3, 19]])])
}
const ICONS = {
  'layer-level': { draw({ P, F }) { P(IRON, star(45, 49, 50, .62)); P('#ffc63a', star(45, 48, 40, .44)); F('#b87414', [poly([[45, 8], [45, 48], [7, 36], [28, 32]]), poly([[45, 48], [21, 81], [28, 54]]), poly([[45, 48], [45, 66], [69, 81], [58, 62]])]); F('#fff0a8', poly([[45, 14], [54, 34], [45, 42]])) } },
  gem: { draw({ P, F }) { // a ruby in iron claws: earned by full days, set in a pet's collar or a tool
    P('#d61f56', poly([[24, 8], [66, 8], [88, 34], [45, 94], [2, 34]])); F('#8a0f3e', poly([[2, 34], [24, 34], [45, 94]])); F('#b0164a', poly([[24, 34], [45, 94], [58, 34]])); F('#ff5c86', poly([[24, 8], [66, 8], [66, 34], [24, 34]])); F('#ffb3c6', poly([[66, 8], [88, 34], [66, 34], [54, 20]])); F('#d61f56', poly([[2, 34], [24, 8], [32, 24], [24, 34]])); F('#ffe6ec', poly([[58, 12], [66, 12], [74, 22], [66, 24]]))
    P(GOLD, [poly([[-4, 22], [8, 26], [14, 44], [4, 50], [-6, 38]]), poly([[94, 22], [82, 26], [76, 44], [86, 50], [96, 38]]), poly([[34, 70], [45, 80], [56, 70], [58, 86], [45, 102], [32, 86]])]); F(GOLD2, poly([[32, 82], [45, 92], [58, 82], [58, 86], [45, 102], [32, 86]]))
  } },
  // The sign for a level (ui/Signs.tsx). Its middle stays empty for the number.
  'sign-level': { draw({ P, F }) { P(IRON, star(45, 48, 58, .7)); P('#ffc63a', star(45, 48, 47, .72)); F('#b87414', poly([[45, 1], [45, 48], [73, 86], [45, 82], [17, 86], [21, 56], [0, 33], [31, 27]])); F('#ffd968', oct(45, 48, 27)) } },
}
export { BONE, box, dia, GOLD, GOLD2, ICONS, IRON, IRON2, oct, skull, spark, star }
