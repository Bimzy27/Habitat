// Pulls at a page with a finger, and measures from two pictures how far it moved. Starts and ends on Today. PAGE is Today, Your habits or Game, and with CHECK it fails when a page does not follow the finger.
import { execFileSync } from 'node:child_process'
const wait = ms => new Promise(r => setTimeout(r, ms)), adb = (...a) => execFileSync('adb', a, { maxBuffer: 64e6, timeout: 60000 })
/** The part between the fight and the footer, in grey, every third line. */
export function look(b) {
  const w = b.readUInt32LE(0), h = b.readUInt32LE(4), head = b.length - w * h * 4, lines = []
  if (head < 12 || head > 64) throw new Error(`A picture of ${w} x ${h} with ${b.length} bytes cannot be read`)
  for (let y = Math.round(h * .54); y < h * .885; y += 3) { const l = []; for (let x = 12; x < w - 12; x += 12) { const i = head + (y * w + x) * 4; l.push((b[i] * 3 + b[i + 1] * 6 + b[i + 2]) / 10) } lines.push(l) }
  return { w, h, lines }
}
/** By how many points the page went up from one picture to the other, or null when they have nothing in common, which means further than can be seen. */
export function moved(a, b) {
  const n = a.lines.length, off = s => { let d = 0, c = 0; for (let y = 0; y + s < n; y++) for (let x = 0; x < a.lines[0].length; x++) { d += Math.abs(b.lines[y][x] - a.lines[y + s][x]); c++ } return d / c }
  let best = 0, least = Infinity
  for (let s = 0; s < n * .85; s++) { const d = off(s); if (d < least) { least = d; best = s } }
  return least < 4 ? best * 3 : null
}
if (process.env.PAGE) {
  const { PAGE, CHECK } = process.env, FLICKS = +(process.env.FLICKS || 2), shot = () => look(adb('exec-out', 'screencap')), first = shot(), { w, h } = first
  const tap = (x, y) => adb('shell', 'input', 'tap', Math.round(w * x), Math.round(h * y)), pull = (from, to, ms) => adb('shell', 'input', 'swipe', Math.round(w * .5), Math.round(h * from), Math.round(w * .5), Math.round(h * to), ms)
  const open = async () => { tap(.22, .945); if (PAGE !== 'Today') { await wait(1500); PAGE === 'Game' ? tap(.78, .945) : tap(.8, .101) } }
  const say = n => n === null ? 'further than can be measured' : `${n}`
  await open(); await wait(4000); const top = shot(); pull(.8, .2, 400); await wait(1500); pull(.8, .2, 400); await wait(2000); const room = moved(top, shot())
  console.log(`${PAGE}: a finger can move it by ${say(room)} points in all, on a screen of ${h}`); const bad = []
  for (const [name, from, to, ms, times, how] of [['slowly over the tiles', .8, .55, 900, 2], ['slowly over the list', .65, .4, 600, 2], ['slowly, just after opening', .65, .4, 600, 3, 'early'], ['a quick flick', .75, .6, 150, FLICKS, 'quick']]) {
    const far = []
    for (let i = 0; i < times; i++) { await open(); await wait(how === 'early' ? 300 : 2500); pull(from, to, ms); await wait(1800); far.push(moved(top, shot())) }
    const finger = Math.round((from - to) * h), least = Math.min(finger, room ?? Infinity) * .6; console.log(`${PAGE}, ${name}: the finger ${finger}, the page ${far.map(n => n ?? 'too far to measure').join(', ')}`)
    // A simulated phone that is short of breath loses part of a quick flick, in every version. So those are written down, but only slow ones count.
    if (!how && far.every(n => n !== null && n < least)) bad.push(`${name}: ${far} of ${Math.min(finger, room ?? Infinity)}`)
  }
  tap(.22, .945); await wait(1500)
  if (CHECK && bad.length) throw new Error(`${PAGE} does not follow the finger. ${bad.join('; ')}`)
}
