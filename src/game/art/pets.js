/* The pets on their own page: alive, up close. Each one is its single painting at rest, pulled about like a sheet of rubber: a grid of points
   lies over it, and a few handles (head, eyes, tail, wings, a lid) each move the points around them. So it breathes, blinks, sniffs and
   ruffles without new paintings, and the big moments borrow the poses of the fight. The pulling is done by the graphics chip, on one
   surface that all pets share. Without one they only breathe and hop. Everything is measured in hundredths of the item picture. */
import { TAU, clamp, mix } from './util.js'
import { kindOf, need, petPieces, picture, WINGED } from './painted.js'
import T from './pieces.json'
const URLS = import.meta.glob('../../assets/items/pet-*.webp', { eager: true, query: '?url', import: 'default' })

const soft = u => { u = clamp(u); return u * u * (3 - 2 * u) }, r = (a, b) => a + Math.random() * (b - a)
/** 0, up to 1 between a and b, back to 0 between c and d. */
const hold = (t, a, b, c, d) => soft((t - a) / (b - a)) * (1 - soft((t - c) / (d - c)))
/** The way through a stretch of time, or -1 outside it. */
const part = (t, a, b) => t < a || t >= b ? -1 : (t - a) / (b - a)

// ---------------------------------------------------------------- who they are
/* Handles: where it is, how far it reaches, the point it turns around, how much of it is stiff. eye: middle, half its size, its slant.
   foot: where the ground is. nose, glint: where breath and light come from. lash: the colour of a shut eye, where it is not dark. pace: seconds for one breath. leap: how high it jumps. */
const PETS = {
  raven: { foot: 95, pace: 1.15, leap: 13, nose: [74, 37], glint: [55, 70], eyes: [[61.5, 32.5, 5, 3, .25]], parts: { head: [58, 27, 21, 22, 55, 48, .6], wing: [19, 50, 30, 25, 46, 50, .45], far: [85, 50, 20, 22, 65, 50, .4], tail: [36, 76, 14, 14, 47, 62, .4], feet: [55, 68, 10, 11, 55, 58, .6] } },
  boar: { foot: 85, pace: 2.4, leap: 12, nose: [90, 57], glint: [71, 73], eyes: [[72, 46, 6, 6.5, 0], [85, 45, 3.6, 5.5, 0]], parts: { head: [73, 44, 27, 30, 55, 60, .55], ear: [52, 41, 11, 9, 63, 36, .4], tail: [10, 49, 13, 13, 20, 52, .5], mane: [65, 20, 28, 13, 65, 36, .3], hoof: [81, 78, 11, 11, 79, 67, .55], scarf: [27, 32, 18, 14, 42, 39, .3] } },
  tortoise: { foot: 91, pace: 4.6, leap: 5, nose: [97, 52], glint: [46, 28], eyes: [[79.5, 49, 4.6, 5, 0]], parts: { head: [82, 53, 24, 18, 62, 66, .6], hoof: [77, 86, 12, 11, 74, 74, .5], tree: [19, 27, 20, 19, 31, 44, .4], flag: [66, 22, 10, 7, 57, 21, .2] } },
  mimic: { foot: 83, pace: 1.9, leap: 13, nose: [94, 50], glint: [59, 57], lash: '#c9f21a', eyes: [[64, 40, 4.8, 4.8, 0]], parts: { lid: [(x, y) => soft((42 - (x - 26) * .15 + 17 * soft((x - 50) / 9) - y) / 5) * soft((x - 19) / 6), 26, 43], tongue: [88, 60, 13, 14, 80, 52, .4], tail: [11, 37, 14, 17, 21, 46, .4], hoof: [80, 77, 11, 10, 79, 70, .55] } },
  mole: { foot: 89, lash: '#e6c2ff', pace: 2.2, leap: 11, nose: [90, 59], glint: [42, 18], eyes: [[69.5, 53.5, 6, 6.5, 0]], parts: { head: [72, 47, 29, 31, 50, 62, .55], star: [88, 59, 9, 9, 83, 59, .6], claw: [52, 83, 13, 13, 50, 70, .6], hoof: [79, 84, 11, 10, 78, 74, .6], tail: [6, 52, 8, 10, 13, 56, .4], gems: [38, 28, 28, 22, 38, 48, .45] } },
  phoenix: { foot: 99, pace: 1.5, leap: 13, nose: [71, 25], glint: [63, 40], eyes: [[62, 21.5, 4, 2.6, .2]], parts: { head: [59, 21, 19, 20, 59, 38, .6], wing: [23, 36, 31, 28, 50, 40, .45], far: [87, 36, 20, 25, 68, 40, .4], tail: [26, 74, 31, 22, 52, 57, .3], feet: [62, 60, 10, 9, 58, 53, .5] } },
  // The greater forms: the same animals in other paintings, so their handles lie elsewhere. What they do is the same.
  boar2: { foot: 90, pace: 2.5, leap: 11, nose: [91, 55], glint: [71, 70], eyes: [[73, 45, 5.5, 6.5, 0], [85, 43.5, 3, 5, 0]], parts: { head: [73, 47, 27, 30, 56, 62, .55], ear: [57, 37, 11, 8, 66, 34, .4], tail: [9, 53, 11, 13, 19, 56, .5], mane: [58, 18, 30, 13, 60, 34, .3], hoof: [80, 84, 11, 11, 77, 73, .55], scarf: [17, 29, 20, 14, 32, 36, .3] } },
  boar3: { foot: 91, pace: 2.6, leap: 11, nose: [92, 54], glint: [73, 68], eyes: [[75, 46.5, 6, 6, 0], [86.5, 45, 3, 5, 0]], parts: { head: [74, 47, 26, 30, 56, 62, .55], tail: [15, 56, 11, 12, 24, 62, .5], mane: [58, 18, 30, 13, 60, 34, .3], hoof: [80, 84, 11, 11, 77, 73, .55], scarf: [17, 31, 20, 14, 32, 38, .3] } },
  tortoise2: { foot: 93, pace: 4.8, leap: 4, nose: [97, 60], glint: [65, 50], eyes: [[80, 57.5, 4.5, 4.5, .2]], parts: { head: [81, 61, 22, 20, 63, 72, .6], hoof: [79, 89, 12, 9, 77, 78, .5], tree: [22, 27, 21, 19, 33, 43, .4], flag: [43, 9, 9, 6, 48.5, 9, .2] } },
  tortoise3: { foot: 94, pace: 5, leap: 4, nose: [93, 67], glint: [46, 18], eyes: [[80, 63.5, 4.5, 4, .1]], parts: { head: [79, 68, 21, 19, 61, 78, .6], hoof: [78, 90, 11, 8, 77, 80, .5], tree: [20, 36, 19, 17, 30, 48, .4] } },
  mimic2: { foot: 87, pace: 1.9, leap: 12, nose: [92, 45], glint: [61, 64], lash: '#c9f21a', eyes: [[66.5, 41.5, 3.5, 4, 0], [76.5, 39, 6, 6, 0]], parts: { lid: [(x, y) => soft((46 - (x - 26) * .1 + 8 * soft((x - 50) / 8) - y) / 5) * soft((x - 24) / 6), 37, 47], tongue: [87, 61, 12, 14, 78, 53, .4], tail: [12, 46, 13, 17, 23, 54, .4], hoof: [77, 81, 10, 8, 77, 72, .55] } },
  mimic3: { foot: 91, pace: 2, leap: 12, nose: [92, 48], glint: [64, 70], lash: '#c9f21a', eyes: [[68, 44, 3.6, 4, 0], [77.5, 41, 5.8, 5.8, 0]], parts: { lid: [(x, y) => soft((49 - (x - 26) * .08 + 8 * soft((x - 50) / 8) - y) / 5) * soft((x - 24) / 6), 37, 50], tongue: [87, 63, 12, 15, 77, 55, .4], tail: [12, 55, 13, 18, 24, 64, .4], hoof: [77, 87, 10, 8, 77, 78, .55] } },
  raven2: { foot: 93, pace: 1.25, leap: 12, nose: [76, 41], glint: [59, 54], eyes: [[64, 36.5, 5, 2.6, .25]], parts: { head: [59, 29, 19, 19, 56, 47, .6], wing: [22, 48, 27, 20, 46, 50, .45], far: [83, 47, 18, 19, 67, 50, .4], tail: [35, 74, 15, 14, 48, 62, .4], feet: [57, 69, 10, 10, 56, 59, .6] } },
  raven3: { foot: 93, pace: 1.35, leap: 12, nose: [78, 41], glint: [61, 53], eyes: [[67, 38, 4.5, 2.4, .25]], parts: { head: [62, 31, 19, 21, 58, 48, .6], wing: [21, 47, 27, 20, 45, 51, .45], far: [84, 46, 17, 18, 68, 50, .4], tail: [33, 75, 17, 15, 47, 62, .4], feet: [58, 69, 11, 11, 57, 60, .6] } },
  mole2: { foot: 92, lash: '#e6c2ff', pace: 2.3, leap: 10, nose: [91, 57], glint: [45, 22], eyes: [[72.5, 51.5, 5.5, 6, 0]], parts: { head: [74, 47, 26, 30, 53, 62, .55], star: [89.5, 56, 8, 8, 83, 57, .6], claw: [55, 87, 13, 10, 53, 76, .6], hoof: [80, 86, 12, 9, 79, 77, .6], tail: [6, 56, 6, 7, 12, 59, .4], gems: [33, 28, 27, 24, 34, 50, .45] } },
  mole3: { foot: 93, lash: '#e6c2ff', pace: 2.4, leap: 10, nose: [87, 53], glint: [50, 20], eyes: [[71.5, 49.5, 5, 5.5, 0]], parts: { head: [73, 45, 25, 30, 54, 62, .55], star: [86, 52.5, 8, 8, 80, 53, .6], claw: [60, 88, 13, 10, 56, 78, .6], hoof: [82, 86, 10, 9, 80, 78, .6], tail: [10, 61, 8, 9, 18, 64, .4], gems: [36, 30, 26, 26, 36, 52, .45] } },
  phoenix2: { foot: 97, pace: 1.6, leap: 12, nose: [70, 27], glint: [63, 43], eyes: [[62.5, 26.5, 3.5, 2.2, .2]], parts: { head: [59, 22, 17, 16, 59, 38, .6], wing: [22, 38, 28, 24, 48, 42, .45], far: [84, 37, 18, 22, 68, 42, .4], tail: [25, 72, 29, 20, 50, 58, .3], feet: [60, 62, 11, 9, 59, 54, .5] } },
  phoenix3: { foot: 97, pace: 1.7, leap: 12, nose: [71, 30], glint: [66, 43], eyes: [[65, 28, 3.3, 2, .2]], parts: { head: [60, 23, 17, 16, 60, 39, .6], wing: [24, 36, 26, 24, 47, 42, .45], far: [84, 36, 16, 22, 70, 42, .4], tail: [25, 72, 29, 20, 50, 58, .3], feet: [62, 62, 10, 9, 61, 54, .5] } }
}
/** What each may do now and then. s: how long it takes. do: moves the handles at a moment of it. at: what flies off, and when. */
const sniff = { s: 2.3, do: (p, t, me) => { const h = hold(t, 0, .4, 1.8, 2.3); me.head(h * .25, h * 2, h * 4 + (h > .7 ? Math.sin(t * 27) * .9 : 0)); p.lean = h * .035; p.y0 = h * .03 }, at: [[.75, 'puff'], [1.15, 'puff'], [1.55, 'puff']] }
const shake = { s: .95, do: (p, t, me) => { const h = hold(t, 0, .15, .55, .95) * Math.sin(t * 38); me.head(h * .1, h, 0); p.lean = h * .022; me.pull('tail', -h * .35); me.pull('mane', h * .1); me.pull('wing', h * .09); me.pull('far', -h * .09) } }
/** Being loved: eyes shut, the head rubs along whoever is there, and hearts go up. */
const nuzzle = { s: 2.6, glad: true, do: (p, t, me) => { const h = hold(t, 0, .3, 2.1, 2.6), k = Math.sin(t * 7) * h; me.head(h * .06 + k * .07, h * 2 + k * 1.5, h * 1.5); me.pull('tail', Math.sin(t * 24) * .32 * h); me.pull('ear', -h * .16 + k * .1); me.pull('star', 0, 0, 0, 1 + Math.sin(t * 14) * .08 * h); p.lean = k * .022; p.shut = h; p.y0 = h * .02 }, at: [[.4, 'heart'], [.9, 'heart'], [1.4, 'heart'], [1.9, 'heart']] }
const leap = { s: 2.15, glad: true, do: (p, t, me) => {
  const h = me.is.leap, up = [part(t, .2, .56), part(t, .68, 1.04)].find(u => u >= 0) ?? -1
  p.y0 = .13 * hold(t, 0, .16, .18, .26) + .13 * hold(t, .54, .6, .62, .7) + .15 * hold(t, 1.02, 1.08, 1.1, 1.24)
  if (up >= 0) { p.z = h * 4 * up * (1 - up); p.y0 = -.06 * (1 - up); p.lean = mix(-.09, .07, up); me.pull('tail', .4 * (1 - 2 * up)); me.pull('ear', -.3 * (1 - up)); me.pull('lid', -.16 * up) }
  if (t > 1.14 && t < 1.85) { p.pose = 5; p.y0 = -.05 * hold(t, 1.14, 1.24, 1.6, 1.85); p.x = Math.sin(t * 70) * .7 * (1.85 - t) }
}, at: [[.56, 'dust'], [1.04, 'dust'], [1.2, 'roar'], [1.35, 'heart']] }
const soar = { s: 2.5, glad: true, do: (p, t, me) => {
  p.z = me.is.leap * hold(t, .1, .8, 1.5, 2.4); p.lean = -.07 * hold(t, .1, .5, .9, 1.2)
  if (t > .12 && t < 1.12) p.pose = Math.floor((t - .12) * 14) % 4; else if (t >= 1.12 && t < 1.8) { p.pose = 5; p.x = Math.sin(t * 66) * .7 * (1.8 - t) } else if (t >= 1.8 && t < 2.1) p.pose = Math.floor(t * 12) % 4
}, at: [[.3, 'own'], [.7, 'own'], [1.16, 'roar'], [1.4, 'heart']] }
const ACTS = {
  raven: { // a thief king: it cannot leave its coin alone, and it carries a storm about
    storm: { s: 1.9, do: (p, t, me) => { const h = hold(t, .3, .5, 1.1, 1.9), w = hold(t, 0, .25, .3, .45); me.pull('wing', h * .2 - w * .16, 0, 0, 1 + h * .08); me.pull('far', -h * .16 + w * .12, 0, 0, 1 + h * .08); me.head(-h * .1, 0, -h); p.glow = h * (.7 + .3 * Math.sin(t * 40)) }, at: [[.42, 'storm'], [.7, 'storm']] },
    coin: { s: 2.4, do: (p, t, me) => { const h = hold(t, 0, .35, 1.9, 2.4); me.head(h * .26, -h * 2, h * 2); me.pull('feet', -h * .16 + (h > .8 ? Math.sin(t * 11) * .07 : 0), h, -h * 2) }, at: [[.6, 'glint'], [1.3, 'glint']] },
    ruffle: { ...shake, at: [[.3, 'own'], [.5, 'own']] }, peer: { s: 2, do: (p, t, me) => { const a = hold(t, 0, .12, .8, .92), b = hold(t, .95, 1.07, 1.75, 2); me.head(-.17 * a + .14 * b, a * -2 + b * 2, 0) } }, joy: soar
  },
  boar: { // wants to be held, and says so
    nuzzle, sniff, paw: { s: 2.1, do: (p, t, me) => { const h = hold(t, 0, .25, 1.7, 2.1), k = Math.max(0, Math.sin((t - .2) * 9)) * h; me.head(h * .11, -h, h * 1.5); me.pull('hoof', k * .42, -k * 3, -k * 2.5); me.pull('tail', Math.sin(t * 18) * .22 * h); p.lean = h * .015 }, at: [[.45, 'dirt'], [1.15, 'dirt'], [1.8, 'puff'], [1.85, 'puff']] },
    shake: { ...shake, at: [[.8, 'puff']] }, flick: { s: 1, do: (p, t, me) => { const h = hold(t, 0, .1, .7, 1); me.pull('ear', -Math.abs(Math.sin(t * 13)) * .5 * h); me.pull('tail', Math.sin(t * 20) * .4 * h) } }, joy: leap
  },
  tortoise: { // in no hurry
    bloom: { s: 2.8, do: (p, t, me) => { const h = hold(t, 0, .4, 2.2, 2.8); me.pull('tree', Math.sin(t * 6) * .08 * h, 0, 0, 1 + h * .05); me.head(-h * .05, 0, -h * 1.5); p.shut = hold(t, .3, .7, 2, 2.5) }, at: [.3, .6, .9, 1.2, 1.6, 2].map(s => [s, 'petals']) },
    sniff: { ...sniff, s: 3.4, do: (p, t, me) => { const h = hold(t, 0, .9, 2.6, 3.4); me.head(h * .1, h * 4, h * 1.5 + (h > .9 ? Math.sin(t * 16) * .5 : 0)) }, at: [[1.3, 'puff'], [2.1, 'puff']] },
    hide: { s: 3.2, do: (p, t, me) => { const h = hold(t, 0, .35, 1.9, 3.1); me.head(-h * .04, -h * 4, -h * 1.5, 1 - h * .16); p.shut = hold(t, 0, .2, 2.1, 2.5); p.y0 = h * .035 }, at: [[.35, 'dust']] },
    stomp: { s: 1.7, do: (p, t, me) => { const k = hold(t, 0, .6, .72, .82); me.pull('hoof', -k * .1, 0, -k * 5); p.lean = -k * .018; p.y0 = .035 * hold(t, .8, .86, .88, 1.3) }, at: [[.82, 'dust']] }, joy: leap
  },
  mimic: { // a puppy in the body of a chest
    wag: { s: 2, glad: true, do: (p, t, me) => { const h = hold(t, 0, .2, 1.6, 2), k = Math.sin(t * 22) * h; me.pull('tail', k * .5); me.pull('tongue', Math.sin(t * 15) * .25 * h, 0, 0, 1 + h * .06); me.pull('lid', -.05 * h - Math.abs(Math.sin(t * 11)) * .04 * h); p.lean = k * .014 }, at: [[.5, 'heart'], [1.2, 'heart']] },
    chatter: { s: 1.7, do: (p, t, me) => { const h = hold(t, 0, .15, 1.3, 1.7); me.pull('lid', -Math.abs(Math.sin(t * 15)) * .1 * h); p.x = Math.sin(t * 30) * .3 * h }, at: [[.4, 'own']] },
    gulp: { s: 2, do: (p, t, me) => { me.pull('lid', -.1 * hold(t, 0, .3, 1.05, 1.2)); if (t > .3 && t < 1.08) p.pose = 5; p.y0 = .07 * hold(t, 1.1, 1.17, 1.2, 1.6) - .02 * hold(t, .1, .5, 1, 1.1); p.lean = -.04 * hold(t, 0, .5, 1.05, 1.15) }, at: [[.45, 'toss'], [1.14, 'dust']] },
    tap: { s: 1.6, do: (p, t, me) => { const h = hold(t, 0, .15, 1.3, 1.6); me.pull('hoof', 0, 0, -Math.max(0, Math.sin(t * 14)) * 3.5 * h); p.lean = h * .012 } }, joy: leap
  },
  mole: { // shy, all nose, with a garden of crystals
    nuzzle, shine: { s: 1.8, do: (p, t, me) => { const h = hold(t, 0, .3, 1.3, 1.8); me.pull('gems', Math.sin(t * 16) * .03 * h, 0, 0, 1 + h * .07); p.glow = h * .6; p.y0 = -.02 * h }, at: [[.3, 'gems'], [.7, 'gems'], [1.1, 'gems']] },
    sniff: { ...sniff, do: (p, t, me) => { const h = hold(t, 0, .35, 1.8, 2.3); me.head(-h * .13, h, -h * 1.5); if (h > .3) me.pull('star', Math.sin(t * 23) * .24 * h, 0, 0, 1 + Math.sin(t * 31) * .13 * h) }, at: [] },
    dig: { s: 2.2, do: (p, t, me) => { const h = hold(t, 0, .2, 1.8, 2.2), a = Math.sin(t * 13); me.pull('claw', -Math.max(0, a) * .3 * h, 0, -Math.max(0, a) * 4 * h); me.pull('hoof', -Math.max(0, -a) * .26 * h, 0, -Math.max(0, -a) * 4 * h); me.head(h * .1, 0, h * 1.5 + a * h * .6); p.lean = h * .02 }, at: [.35, .6, .85, 1.1, 1.35, 1.6].map(s => [s, 'dirt']) },
    shake: { ...shake, at: [[.5, 'glint']] }, joy: leap
  },
  phoenix: { // never quite out
    preen: { s: 2.6, do: (p, t, me) => { const h = hold(t, 0, .4, 2.1, 2.6); me.head(h * .24 + (h > .8 ? Math.sin(t * 17) * .05 : 0), -h * 2, h * 2); me.pull('wing', h * .1); p.shut = h }, at: [[.9, 'own'], [1.4, 'own'], [1.9, 'own']] },
    flare: { s: 1.7, do: (p, t, me) => { const h = hold(t, .3, .5, 1, 1.7), w = hold(t, 0, .25, .3, .45); me.pull('wing', h * .2 - w * .16, 0, 0, 1 + h * .07); me.pull('far', -h * .16 + w * .12, 0, 0, 1 + h * .07); me.pull('tail', -h * .14); me.head(-h * .12, 0, -h); p.glow = h }, at: [[.4, 'blaze']] }, joy: soar
  }
}
/** What hangs in the air about each of them: how often, and what. */
const AIR = { raven: [.5, 'night'], boar: [3.4, 'puff'], tortoise: [.9, 'petal'], mimic: [1.3, 'shiny'], mole: [.8, 'gem'], phoenix: [.13, 'ember'] }

// ---------------------------------------------------------------- the rubber sheet
const N = 44, SPOTS = (N + 1) ** 2, AT = new Float32Array(SPOTS * 2), CELLS = new Uint16Array(N * N * 6)
for (let y = 0, i = 0, c = 0; y <= N; y++) for (let x = 0; x <= N; x++, i++) { AT[i * 2] = x / N * 100; AT[i * 2 + 1] = y / N * 100; if (x < N && y < N) CELLS.set([i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1], c++ * 6) }
/** Which points a handle moves, and how much: 1 where it is stiff, fading to nothing at its edge. */
const reach = of => { const on = [], much = []; for (let i = 0; i < SPOTS; i++) { const w = of(AT[i * 2], AT[i * 2 + 1]); if (w > .004) { on.push(i); much.push(w) } } return { on: Uint16Array.from(on), much: Float32Array.from(much) } }
const oval = (cx, cy, rx, ry, stiff, a = 0) => { const C = Math.cos(a), S = Math.sin(a); return (x, y) => { const X = x - cx, Y = y - cy; return 1 - soft((Math.hypot((X * C + Y * S) / rx, (Y * C - X * S) / ry) - stiff) / (1 - stiff)) } }
const HANDLES = {}, handles = id => HANDLES[id] ||= {
  parts: Object.fromEntries(Object.entries(PETS[id].parts).map(([k, v]) => typeof v[0] === 'function' ? [k, { ...reach(v[0]), px: v[1], py: v[2] }] : [k, { ...reach(oval(v[0], v[1], v[2], v[3], v[6])), px: v[4], py: v[5] }])),
  eyes: PETS[id].eyes.map(([x, y, rx, ry, a]) => ({ ...reach(oval(x, y, rx * 1.5, ry * 1.65, .66, a)), px: x, py: y, a }))
}

/** One drawing surface with the graphics chip for all pets. Made when the first comes, given back when the last goes. */
let chip = null, guests = 0
function surface() {
  if (chip) return chip.gl ? chip : null
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true }); chip = { cv, gl, skins: new Map() }; if (!gl) return null
  const made = chip; cv.addEventListener?.('webglcontextlost', () => { if (chip === made) chip = null })
  const say = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s }, prog = gl.createProgram()
  gl.attachShader(prog, say(gl.VERTEX_SHADER, 'attribute vec2 at,uv;varying vec2 v;void main(){v=uv/100.;gl_Position=vec4(at,0.,1.);}')); gl.attachShader(prog, say(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D skin;uniform float glow;void main(){vec4 c=texture2D(skin,v,-.6);gl_FragColor=vec4(min(c.rgb*(1.+glow),vec3(c.a)),c.a);}'))
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { chip.gl = null; return null }
  gl.useProgram(prog); const fill = (name, data, how) => { const b = gl.createBuffer(), l = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, how); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); return b }
  fill('uv', AT, gl.STATIC_DRAW); chip.at = fill('at', AT, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, CELLS, gl.STATIC_DRAW)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); chip.glow = gl.getUniformLocation(prog, 'glow'); return chip
}
function skin(s, id, still) {
  let t = s.skins.get(id); const { gl } = s; if (t) return t
  t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; g.imageSmoothingQuality = 'high'; g.drawImage(still, 0, 0, 512, 512); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); c.width = c.height = 0
  gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  s.skins.set(id, t); return t
}

// ---------------------------------------------------------------- what flies about
const LINE = '#0b0810'
const star = (g, s) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, l = i % 2 ? s * .24 : s; g.lineTo(Math.cos(a) * l, Math.sin(a) * l) } g.closePath(); g.fill() }
const heart = (g, s) => { g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.7, -s * .1, -s * .9, -s * 1.25, 0, -s * .4); g.bezierCurveTo(s * .9, -s * 1.25, s * 1.7, -s * .1, 0, s); g.fill() }
const blade = (g, s, w) => { g.beginPath(); g.moveTo(0, -s); g.lineTo(s * w, s * .1); g.lineTo(0, s); g.lineTo(-s * w, s * .1); g.closePath(); g.fill() }
/** Each: how long it lasts, how it falls (below zero it rises), and how it is drawn, u from 0 to 1 through its life. */
const BITS = {
  puff: { s: .75, g: -8, draw: (g, b, u) => { g.fillStyle = u < .45 ? '#e8ecf6' : '#aab2cc'; const k = b.r * (.5 + u) * (u > .6 ? (1 - u) / .4 : 1); g.beginPath(); g.arc(0, 0, k, 0, TAU); g.arc(k * .9, -k * .5, k * .6, 0, TAU); g.fill() } },
  dust: { s: .6, g: -4, draw: (g, b, u) => { g.fillStyle = u < .4 ? '#b9a68c' : '#7d6c5a'; g.beginPath(); g.arc(0, 0, b.r * (.6 + u * .7) * (u > .5 ? (1 - u) * 2 : 1), 0, TAU); g.fill() } },
  dirt: { s: .7, g: 150, draw: (g, b, u) => { g.rotate(b.a + u * 6); const k = b.r * (u > .7 ? (1 - u) / .3 : 1); g.fillStyle = LINE; blade(g, k * 1.5, .8); g.fillStyle = '#7a5234'; blade(g, k, .8) } },
  coin: { s: 1, g: 120, draw: (g, b, u) => { const w = Math.abs(Math.cos(b.a + u * 11)) * .85 + .15; g.scale(w, 1); g.fillStyle = LINE; g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill(); g.fillStyle = '#c97f12'; g.fillRect(-.7, -1.4, 1.4, 2.8) } },
  glint: { s: .6, g: 0, draw: (g, b, u) => { g.rotate(u * .9); g.fillStyle = b.c; const k = Math.sin(u * Math.PI) * (b.big ?? 1); star(g, 9 * k); g.fillStyle = '#fff'; star(g, 5 * k) } },
  spark: { s: .7, g: 20, draw: (g, b, u) => { g.rotate(b.a + u * 2); g.fillStyle = b.c; star(g, b.r * 2 * (1 - u)) } },
  ember: { s: 1.5, g: -14, draw: (g, b, u) => { g.rotate(Math.sin(b.a + u * 7) * .5); const k = b.r * (1 - u); g.fillStyle = b.c; blade(g, k * 1.7, .6); g.fillStyle = '#ffe26a'; blade(g, k * .85, .6) } },
  petal: { s: 2.6, g: 7, draw: (g, b, u) => { g.rotate(b.a + Math.sin(u * 9) * .8); const k = u > .85 ? (1 - u) / .15 : 1; g.fillStyle = LINE; blade(g, 3.8 * k, .7); g.fillStyle = b.c; blade(g, 2.7 * k, .7) } },
  plume: { s: 1.7, g: 13, draw: (g, b, u) => { g.rotate(b.a + Math.sin(u * 8) * .9); const k = u > .8 ? (1 - u) / .2 : 1; g.fillStyle = LINE; blade(g, 5 * k, .42); g.fillStyle = b.c; blade(g, 3.7 * k, .38) } },
  heart: { s: 1.5, g: -10, draw: (g, b, u) => { g.rotate(Math.sin(b.a + u * 6) * .25); const k = b.r * Math.min(1, u * 7) * (u > .75 ? (1 - u) * 4 : 1); g.fillStyle = LINE; heart(g, k * 1.35); g.fillStyle = b.c; heart(g, k); g.fillStyle = '#fff'; g.beginPath(); g.arc(k * .42, -k * .42, k * .2, 0, TAU); g.fill() } },
  bolt: { s: .32, g: 0, draw: (g, b, u) => { g.rotate(b.a); const k = 1 - u * .5, w = (1 - u) * 2.2, zig = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); [[14, 0], [22, 4], [25, -3], [35, 1]].forEach(([x, y], i) => i ? g.lineTo(x * k + u * 10, y) : g.moveTo(x * k + u * 10, y)); g.stroke() }; g.lineJoin = 'miter'; zig(b.c, w * 1.9); zig('#fff', w * .8) } }
}
const GLINT = { raven: '#58e6ff', mole: '#5ff5dc', boar: '#ffd45c', tortoise: '#ffe27a', mimic: '#ffd45c', phoenix: '#ffc23a' }
/** The colours of what comes off each of them. */
const HUES = { raven: ['#a62bff', '#22d8ff', '#5b3cf0'], boar: ['#ff5d8f', '#ff8a3c'], tortoise: ['#ff8fc0', '#ffc4de', '#ff6aa8'], mimic: ['#ffd45c', '#3fe0d0', '#ff4fc3'], mole: ['#ff5fb0', '#5ff5dc', '#8ff08a'], phoenix: ['#ff7a1a', '#f0286a', '#b02ae0'] }

/** A pet by itself: step() moves it on, draw() paints it in the middle of a canvas that shows `view` hundredths across. */
export class Pal {
  constructor(id, { calm = false } = {}) { this.art = id; this.id = kindOf(id); this.is = PETS[id]; this.up = WINGED.has(id); this.calm = calm; this.t = r(0, 9); this.blink = r(1, 3); this.wait = calm ? r(2, 12) : r(.9, 1.6); this.act = null; this.last = ''; this.B = []; this.air = r(0, 1); this.p = {}; this.m = {}; this.pts = new Float32Array(SPOTS * 2); guests++; this.pose() }
  async ready() { const url = URLS[`../../assets/items/pet-${this.art}.webp`]; this.still = await createImageBitmap(await (await fetch(new URL(url, import.meta.url))).blob()); if (this.gone) return this.still.close(); need(petPieces(this.art)).catch(() => {}) }
  /** Something good happened: it shows it at once. */
  cheer() { this.throw('heart'); if (!this.act?.glad) this.start('joy') }
  start(name) { this.act = ACTS[this.id][name]; this.u = 0; this.last = name }
  head(turn, x = 0, y = 0, size = 1) { this.pull('head', turn, x, y, size) }
  /** Turns, moves or stretches one handle, on top of what it does already. */
  pull(k, turn, x = 0, y = 0, size = 1) { const m = this.m[k] ||= { a: 0, x: 0, y: 0, s: 1 }; m.a += turn; m.x += x; m.y += y; m.s *= size }
  step(dt) {
    this.t += dt; const was = this.u
    if (this.act) { this.u += dt; for (const [s, what] of this.act.at ?? []) if (s >= was && s < this.u) this.throw(what); if (this.u >= this.act.s) { this.act = null; this.wait = this.calm ? r(6, 15) : r(1.6, 4.2) } }
    else if ((this.wait -= dt) <= 0) { const all = Object.keys(ACTS[this.id]).filter(k => k !== this.last && (k !== 'joy' || Math.random() < .6)); this.start(all[Math.floor(r(0, all.length))]) }
    if ((this.blink -= dt) < -.15) this.blink = Math.random() < .2 ? .1 : r(1.8, 5.5)
    const [every, what] = AIR[this.id]; if ((this.air -= dt) <= 0) { this.air = every * r(.7, 1.3) * (this.calm ? 1.6 : 1); this.throw(what) }
    for (const b of this.B) { b.t += dt; b.vy += BITS[b.k].g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > this.is.foot) { b.y = this.is.foot; b.vx *= .8; b.vy = 0 } } this.B = this.B.filter(b => b.t < BITS[b.k].s); this.pose()
  }
  bit(k, x, y, vx, vy, o) { if (this.B.length < 60) this.B.push({ k, x, y: y - (this.p.z || 0), vx, vy, t: 0, r: r(1.6, 3), a: r(0, TAU), c: GLINT[this.id], ...o }) }
  throw(what) {
    const { is, id } = this, [nx, ny] = is.nose, [x, y] = is.glint, low = is.foot + (this.p.z || 0), many = (n, f) => { for (let i = 0; i < n; i++) f(i) }
    const hue = () => HUES[id][Math.floor(Math.random() * HUES[id].length)], tiny = (x, y, c = hue()) => this.bit('glint', x, y, r(-4, 4), r(-7, -1), { c, big: r(.45, .75) })
    if (what === 'own') what = { raven: 'plume', phoenix: 'blaze', mimic: 'coins' }[id]
    if (what === 'glint') this.bit('glint', x, y, 0, 0); else if (what === 'puff') this.bit('puff', nx + 2, ny + (this.m.head?.y || 0) + 1, r(9, 16), r(-1, 5), { r: r(1.5, 2.3) })
    else if (what === 'heart') many(2, i => this.bit('heart', nx - 14 + i * 9 + r(-6, 6), ny - 26 + r(-5, 5), r(-7, 7), r(-15, -9), { r: r(2.6, 4.4), c: i ? '#ff4f86' : '#ff86b0' }))
    else if (what === 'dust') many(10, i => { const way = i % 2 ? 1 : -1; this.bit('dust', 50 + way * r(22, 44), low - r(-1, 2), way * r(6, 30), r(-14, -2), { r: r(1.6, 4.2) }) })
    else if (what === 'dirt') many(4, () => this.bit('dirt', r(74, 88), low - 3, r(-52, -14), r(-46, -20), { r: r(1.2, 2.2) }))
    else if (what === 'coins') many(3, i => this.bit('coin', 62 + i * 10, r(46, 52), 4 + i * 13, r(-66, -34))); else if (what === 'toss') this.bit('coin', 70, 46, 1, -46)
    else if (what === 'petal') this.bit('petal', r(8, 42), r(18, 36), r(3, 14), 2, { c: hue() }); else if (what === 'petals') many(4, () => this.bit('petal', r(4, 40), r(14, 38), r(4, 26), r(-10, 4), { c: hue() }))
    else if (what === 'night') tiny(r(6, 94), r(20, 74)); else if (what === 'shiny') tiny(r(28, 80), r(30, 52), '#ffe27a'); else if (what === 'gem') tiny(r(16, 58), r(10, 42)); else if (what === 'gems') many(4, () => tiny(r(12, 60), r(6, 42)))
    else if (what === 'storm') { many(5, i => this.bit('bolt', 50, 46, 0, 0, { a: i * TAU / 5 + r(-.4, .4), c: i % 2 ? '#22d8ff' : '#b45cff' })); many(4, () => tiny(r(6, 94), r(14, 80))) }
    else if (what === 'plume') many(2, () => this.bit('plume', r(18, 60), r(38, 56), r(-14, 14), r(-9, 3), { c: hue() }))
    else if (what === 'ember') { const tail = Math.random() < .45; this.bit('ember', tail ? r(10, 48) : r(8, 92), tail ? r(62, 86) : r(22, 48), r(-7, 3), r(-9, -2), { r: r(1.3, 2.8), c: hue() }) }
    else if (what === 'blaze') many(14, i => this.bit('ember', 50 + Math.cos(i) * 26, 44 + Math.sin(i) * 20, Math.cos(i) * r(12, 30), Math.sin(i) * 16 - 12, { r: r(2, 3.8), c: hue() }))
    else if (what === 'roar') { many(11, i => { const a = -1.3 + i * .25; this.bit('spark', nx + 6, ny, Math.cos(a) * r(34, 60), Math.sin(a) * r(34, 60), { c: i % 3 ? hue() : GLINT[id] }) }); if (id === 'mimic') this.throw('coins'); if (id === 'phoenix') this.throw('blaze'); if (id === 'raven') this.throw('storm'); if (id === 'mole') this.throw('gems'); if (id === 'tortoise') this.throw('petals') }
  }
  /** Where everything is at this moment: first what never stops, then what it is doing. */
  pose() {
    const { is, t, id } = this, b = Math.sin(t * TAU / is.pace), late = Math.sin(t * TAU / is.pace - .9), slow = Math.sin(t * 1.3), p = this.p = { x: 0, z: 0, y0: 0, lean: 0, pose: -1, shut: 0, glow: 0 }; this.m = {}
    if (this.up) { p.z = 4 + b * -2.2 + slow; this.pull('wing', b * .17, 0, 0, 1 - Math.max(0, -b) * .05); this.pull('far', -b * .16); this.pull('tail', late * .09); this.pull('feet', late * .07); this.head(-late * .025, 0, late * .5) }
    else { p.y0 = b * .012; this.head(late * .022, 0, late * .6); this.pull('tail', slow * .13); this.pull('mane', late * .025); this.pull('scarf', Math.sin(t * 3.4) * .09, 0, Math.sin(t * 3.4 - .8)); this.pull('tree', Math.sin(t * 1.1) * .025); this.pull('flag', 0, 0, Math.sin(t * 5) * 1.1); this.pull('tongue', Math.sin(t * 4.2) * .08); if (id === 'mole') this.pull('star', 0, 0, 0, 1 + Math.sin(t * 6) * .035); if (id === 'mimic') this.pull('lid', -.018 - late * .018) }
    if (this.blink < 0) p.shut = 1; if (this.act) this.act.do(p, this.u, this)
  }
  /** Where a point of the painting ends up, before it is placed on the canvas. */
  bend() {
    const P = this.pts, H = handles(this.art), move = (h, a, s, x, y, tall = 1, slant = 0) => {
      const C = Math.cos(a) * s, S = Math.sin(a) * s, c = Math.cos(slant), d = Math.sin(slant)
      for (let j = 0; j < h.on.length; j++) { const i = h.on[j] * 2, w = h.much[j]; let X = AT[i] - h.px, Y = AT[i + 1] - h.py; const X0 = X, Y0 = Y; if (tall !== 1) { const u = X * c + Y * d, v = (Y * c - X * d) * tall; X = u * c - v * d; Y = u * d + v * c } P[i] += w * (X * C - Y * S - X0 + x); P[i + 1] += w * (X * S + Y * C - Y0 + y) }
    }
    P.set(AT); for (const k in this.m) { const m = this.m[k], h = H.parts[k]; if (h) move(h, m.a, m.s, m.x, m.y) } if (this.p.shut > .02) for (const e of H.eyes) move(e, 0, 1, 0, 0, 1 - .9 * this.p.shut, e.a); return P
  }
  draw(cv, view = 150) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = W / view, { p, is } = this, ox = W / 2 - 50 * k, oy = H / 2 - 50 * k; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); if (!this.still) return
    // The body as a whole turns and squashes about the ground under it.
    const sy = 1 - p.y0, sx = 1 + p.y0 * .7, C = Math.cos(p.lean), S = Math.sin(p.lean), fx = 50, fy = this.up ? 55 : is.foot, X = fx + p.x, Y = fy - p.z, m = [C * sx * k, S * sx * k, -S * sy * k, C * sy * k]
    g.setTransform(k, 0, 0, k, ox, oy); g.fillStyle = LINE; const far = 1 - p.z / (this.up ? 60 : 40); g.beginPath(); g.ellipse(50, is.foot - 1.500, (this.up ? 24 : 42) * far, (this.up ? 4 : 6) * far, 0, 0, TAU); g.fill()
    const t4 = T[`pet-${this.art}-4`], tn = p.pose >= 0 && T[`pet-${this.art}-${p.pose}`], pic = tn && picture(`pet-${this.art}-${p.pose}`), place = () => g.setTransform(...m, ox + X * k - fx * m[0] - fy * m[2], oy + Y * k - fx * m[1] - fy * m[3])
    if (pic) { const u = 100 / 1.06 / Math.max(t4.w, t4.h); place(); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 50 + (tn.x - t4.x - t4.w / 2) * u, 50 + (tn.y - t4.y - t4.h / 2) * u, tn.w * u, tn.h * u) }
    else { const s = surface(); if (s) this.warp(s, g, W, H, m, ox + X * k, oy + Y * k, fx, fy); else { place(); g.drawImage(this.still, 0, 0, 100, 100) } }
    for (const b of this.B) { g.setTransform(k, 0, 0, k, ox + b.x * k, oy + b.y * k); BITS[b.k].draw(g, b, b.t / BITS[b.k].s) } g.setTransform(1, 0, 0, 1, 0, 0)
  }
  /** Shut eyes, as one bold stroke each: an arch when it is happy, a bow when it only blinks. It follows wherever the head has gone. */
  lashes(g, W, H, k) {
    const P = this.pts, spot = (x, y) => { const i = (Math.round(y / 100 * N) * (N + 1) + Math.round(x / 100 * N)) * 2; return [(P[i] + 1) / 2 * W, (1 - P[i + 1]) / 2 * H] }, way = this.act?.glad ? -1.3 : .8
    g.strokeStyle = this.is.lash ?? LINE; g.lineCap = 'round'; for (const [x, y, rx, ry] of this.is.eyes) { const a = spot(x - rx, y), b = spot(x + rx, y), dip = ry * way * k; g.lineWidth = Math.max(1.4, ry * .42) * k; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + dip, ...b); g.stroke() }
  }
  warp(s, g, W, H, m, x, y, fx, fy) {
    const { gl, cv } = s, P = this.bend(); if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H) }
    for (let i = 0; i < P.length; i += 2) { const a = P[i] - fx, b = P[i + 1] - fy; P[i] = (x + a * m[0] + b * m[2]) / W * 2 - 1; P[i + 1] = 1 - (y + a * m[1] + b * m[3]) / H * 2 }
    gl.viewport(0, 0, W, H); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, skin(s, this.art, this.still)); gl.bindBuffer(gl.ARRAY_BUFFER, s.at); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); gl.uniform1f(s.glow, this.p.glow * .3)
    gl.drawElements(gl.TRIANGLES, CELLS.length, gl.UNSIGNED_SHORT, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H); if (this.p.shut > .6) this.lashes(g, W, H, Math.hypot(m[0], m[1]))
  }
  dispose() { if (this.gone) return; this.gone = true; this.still?.close(); this.still = null; if (--guests === 0 && chip) { const { gl, cv } = chip; chip = null; gl?.getExtension('WEBGL_lose_context')?.loseContext(); cv.width = cv.height = 0 } }
}
/** Where its feet are in its picture, from 0 at the top to 1, and the colours of what flies about it. */
export const traits = id => ({ foot: PETS[id].foot / 100, light: GLINT[kindOf(id)], hues: HUES[kindOf(id)] })
export const moves = id => Object.entries(ACTS[id]).map(([k, a]) => [k, a.s])
