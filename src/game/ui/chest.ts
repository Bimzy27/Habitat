/* The three chests, each in two layers on one canvas of 200 by 180: the open box, and the lid that sits on it.
   Seen from the front and slightly above. Nothing glows here: light, sparks and the flying lid belong to trove.ts.
   To use painted pictures instead, give a grade its two files in PICTURES. They need the same split, size and place. */
import type { Reward } from '../rules/types'

export type Grade = Reward['grade']
export const BOX = { w: 200, h: 180, seam: 99, left: 26, right: 174, floor: 168, eyes: [[88, 75], [112, 75]] } as const
const PICTURES: Partial<Record<Grade, { body: string; lid: string }>> = {}

const INK = '#0b0814', GOLD = '#f0ae2e', LIGHT = '#ffe07a', DARK = '#a4611a', IRON = '#59638f', IRON2 = '#333a62', BONE = '#f3e8cc', BONE2 = '#b8a27a'
// Shadow, middle and light of the planks.
const WOOD: Record<Grade, [string, string, string]> = { chest: ['#4a2716', '#80451f', '#b0672e'], streak: ['#142a70', '#2350b8', '#4684f0'], boss: ['#3c0f3c', '#74205f', '#b63c90'] }
const p = (d: string, fill: string, line = 0) => `<path d="${d}" fill="${fill}"${line ? ` stroke="${INK}" stroke-width="${line}" stroke-linejoin="round"` : ''}/>`
/** The same shape on both sides. */
const two = (s: string) => `${s}<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`

const heap = [[52, 88], [146, 88], [70, 82], [130, 82], [92, 78], [112, 79], [60, 94], [82, 91], [102, 90], [122, 92], [141, 95]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="8" fill="${GOLD}" stroke="${INK}" stroke-width="3"/><ellipse cx="${x + 1}" cy="${y - 1.500}" rx="7.500" ry="3.800" fill="${LIGHT}"/>`).join('')
const body = (g: Grade) => {
  const [d, m, l] = WOOD[g]
  return p('M24 100L38 76H162L176 100L168 168H32Z', INK, 9) + p('M30 100L42 79H158L170 100Z', '#1a0d1c') + heap
    // the front: planks in three flat tones, the seams between them in ink
    + p('M25 100H175L168 168H32Z', m, 5) + p('M27 103H173L172 112H28Z', l) + p('M30 142H170L168 166H32Z', d) + p('M72 102H75.500L76.500 166H73Z M124.500 102H128L127 166H123.500Z', INK)
    // rim, claws and the plate the lock closes on
    + p('M19 94H181L178 109H22Z', IRON, 5) + p('M23 103.500H177.500L176.500 107H23.500Z', IRON2)
    + two(p('M15 90L46 93L58 112L44 124L52 148L47 172H25L20 128Z', GOLD, 5) + p('M21 128L26 169H45L46 160L34 156L31 124Z', DARK) + p('M21 95L43 97L49 107L23 104Z', LIGHT) + p('M27 118L36 113L38 122L30 127Z', INK))
    + p('M80 106L100 99L120 106L116 134L100 146L84 134Z', GOLD, 5) + p('M84.500 122L100 130V142L87 132Z', DARK) + p('M100 112L107 117L104 122V131H96V122L93 117Z', INK)
}
const CROWN: Record<Grade, string> = {
  chest: p('M82 60L76 46L90 52L100 38L110 52L124 46L118 60Z', IRON, 5) + p('M100 44L106 54L117 51L114 58H100Z', '#8d98c8'),
  // a flame for a streak
  streak: p('M78 62L68 36L84 44L88 18L101 33L114 8L118 40L133 32L122 62Z', GOLD, 5) + p('M86 60L82 48L92 52L95 34L103 45L111 28L111 52L121 46L115 60Z', LIGHT),
  // horns for a boss
  boss: two(p('M86 60L70 54L58 32L62 6L42 30L46 58L66 74L84 74Z', BONE, 5) + p('M80 70L66 66L52 50L49 34L46 38L49 56L67 71Z', BONE2)) + p('M88 54L100 28L112 54L108 62H92Z', GOLD, 5) + p('M100 36L107 54L104 59H100Z', LIGHT),
}
const lid = (g: Grade) => {
  const [d, m, l] = WOOD[g]
  return p('M20 104L24 66L46 36H154L176 66L180 104Z', INK, 9) + p('M22 98L27 66L48 39H152L173 66L178 98Z', m) + p('M32 60L49 39H152L168 60Z', l) + p('M24 84H176L177 100H22Z', d)
    + p('M74 38H78L74.500 98H70.500Z M122 38H126L129.500 98H125.500Z', INK)
    // corner claws, each with a spike
    + two(p('M14 104L17 62L30 50L24 22L50 34L64 42L54 62L58 78L50 104Z', GOLD, 5) + p('M18 100L20 78L34 82L33 100Z', DARK) + p('M29 28L47 37L57 43L50 56L36 48Z', LIGHT) + p('M30 62L42 60L44 74L33 74Z', INK))
    + p('M12 88H188L184 106H16Z', IRON, 5) + p('M17 91.500H183L182.500 95.500H17.500Z', '#8d98c8') + p('M17.500 101H182.500L182 103.500H18Z', IRON2) + two([58, 34].map(x => `<circle cx="${x}" cy="97.500" r="3.600" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`).join(''))
    + CROWN[g]
    // the skull that is the lock: heavy brow, two half-moon sockets, teeth over the seam
    + p('M80 52H120L132 66L129 86L118 92L116 116H84L82 92L71 86L68 66Z', BONE, 5.500) + p('M80 54L89 55L80 70L84 90L88 114H85.500L84 91L73.500 84.500L71 67Z', BONE2)
    + p('M74 66L97 74L94 86L80 84Z M126 66L103 74L106 86L120 84Z M100 86L105 95H95Z M91.500 101H94.500V114H91.500Z M98.500 101H101.500V114H98.500Z M105.500 101H108.500V114H105.500Z', INK)
}
const parts = new Map<Grade, { body: string; lid: string }>()
/** The drawing as SVG, for small chests in buttons and lists. */
export const drawn = (g: Grade) => { let q = parts.get(g); if (!q) parts.set(g, q = { body: body(g), lid: lid(g) }); return q }

const ready = new Map<Grade, Promise<{ body: HTMLCanvasElement; lid: HTMLCanvasElement }>>()
// Painted once at the largest size it is shown in: a drawing would be worked out again for every frame.
const picture = (src: string) => new Promise<HTMLCanvasElement>((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 580; c.height = 522; c.getContext('2d')!.drawImage(i, 0, 0, 580, 522); ok(c) }; i.onerror = no; i.src = src })
const svg = (s: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="720" viewBox="0 0 200 180">${s}</svg>`)
/** Both layers as pictures, for the big moment. */
export function layers(g: Grade) { let q = ready.get(g); if (!q) { const s = PICTURES[g], d = drawn(g); ready.set(g, q = Promise.all([picture(s?.body ?? svg(d.body)), picture(s?.lid ?? svg(d.lid))]).then(([body, lid]) => ({ body, lid }))); q.catch(() => ready.delete(g)) } return q }
