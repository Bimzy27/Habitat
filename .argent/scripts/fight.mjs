// Watches the fight at the top of Today. Two pictures a second apart have to differ, and it may never stand still for a minute (the simulated phone itself needs up to 22 seconds):
// a hero stood frozen on a real phone while the rest of the app went on, and nothing had crashed.
import { execFileSync } from 'node:child_process'
const MINUTES = 3, STILL = 60_000, wait = ms => new Promise(r => setTimeout(r, ms))
/** The part of the screen with the stage, in grey and coarse. A raw picture is width, height, format and colours, then four bytes a pixel. */
function stage() {
  const b = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 64e6, timeout: 60000 }), w = b.readUInt32LE(0), h = b.readUInt32LE(4), head = b.length - w * h * 4, out = []
  if (head < 12 || head > 64) throw new Error(`A picture of ${w} x ${h} with ${b.length} bytes cannot be read`)
  for (let y = Math.round(h * .25); y < h * .41; y += 5) for (let x = Math.round(w * .08); x < w * .92; x += 5) { const i = head + (y * w + x) * 4; out.push((b[i] * 3 + b[i + 1] * 6 + b[i + 2]) / 10) }
  return out
}
const from = Date.now(); let last = from, longest = 0, looks = 0
while (Date.now() - from < MINUTES * 60_000) {
  const a = stage(); await wait(1000); const b = stage(), moved = a.filter((v, i) => Math.abs(v - b[i]) > 24).length / a.length; looks++
  if (moved >= .01) { longest = Math.max(longest, Date.now() - last); last = Date.now() }
  if (Date.now() - last > STILL) { console.error(`Nothing has moved on the stage for ${Math.round((Date.now() - last) / 1000)} seconds, after ${Math.round((last - from) / 1000)} seconds of fighting`); process.exit(1) }
  await wait(4000)
}
console.log(`The fight went on for ${MINUTES} minutes. Looked ${looks} times, the longest without a change was ${Math.round(longest / 1000)} seconds`)
