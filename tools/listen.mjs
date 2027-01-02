/* Records what the game sounds like and measures it, so that nobody has to guess whether it is too loud or too busy.
     npm run build && npm run listen                     a minute of the fight early, in the middle and late
     npm run listen -- --only Endgame --secs 30          one profile of the test lab
   Writes out/listen/<profile>.wav (all of it), <profile>-fight.wav (the same place without the music) and prints for each how many sounds a second there are, how loud
   music and fight are (LUFS, as streaming services measure it) and what is heard most. The bounds it checks are in BOUNDS. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'

const secs = +(arg('secs') || 50), only = arg('only'), out = arg('out') || 'out/listen', places = only ? [only] : ['Day one', 'Second realm', 'Endgame']; mkdirSync(out, { recursive: true })
/** a second: one-shots in the everyday fight. under: how far the fight without music stays below the mix, in LU: music leads, the fight sits in it. peak: dBFS, or a phone's speaker rattles. */
const BOUNDS = { second: [.8, 3.2], fight: [-38, -23.5], music: [-28, -19], under: [2, 11], peak: -1 }
/** In the page: a copy of everything on its way to the speaker, and a note of each sound that starts. */
function inPage() {
  const code = `registerProcessor('tape', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Int16Array(16384); this.n = 0 } process([i]) { for (let k = 0; k < 128; k++) for (const c of [0, 1]) this.b[this.n++] = Math.max(-1, Math.min(1, (i[c] ?? i[0])?.[k] ?? 0)) * 32767; if (this.n === 16384) { this.port.postMessage(this.b.slice()); this.n = 0 } return true } })`
  const connect = AudioNode.prototype.connect, tapes = new WeakMap(); window.tape = []
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { const ctx = this.context; window.rate = ctx.sampleRate; if (!tapes.has(ctx)) tapes.set(ctx, ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => { const t = new AudioWorkletNode(ctx, 'tape', { channelCount: 2, channelCountMode: 'explicit' }); connect.call(t, to); t.port.onmessage = e => window.taping && window.tape.push(e.data); return t })); tapes.get(ctx).then(t => connect.call(this, t)) }
    return connect.call(this, to, ...a)
  }
}
const lufs = f => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, v = k => +(r.match(new RegExp(`\\n\\s+${k}:\\s+(-?[\\d.]+|-inf)`, 'g'))?.at(-1).match(/-?[\d.]+|-inf/)?.[0] ?? NaN); return { I: v('I'), LRA: v('LRA'), peak: v('Peak') } }
const wav = (f, rate, pcm) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); writeFileSync(f, Buffer.concat([h, pcm])) }

const url = await serve('preview'), b = await browser(), wrong = []
async function hear(place, music) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), page = await c.newPage(); page.setDefaultTimeout(40000); await page.route(/api\.github\.com|supabase\.co/, r => r.abort()); await page.addInitScript(inPage); await page.addInitScript(() => localStorage.setItem('streakbound-calm', '1'))
  await page.goto(url + '?debug'); const lab = page.getByRole('dialog', { name: 'Test lab' }); await lab.waitFor(); await Promise.all([page.waitForEvent('load'), lab.getByRole('button', { name: 'Load ' + place }).click()]); await page.locator('nav').waitFor(); await page.waitForTimeout(1500)
  const clear = async () => { for (let i = 0; i < 6 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(350) } }; await clear()
  if (!music) { await page.getByRole('button', { name: 'Settings' }).first().click(); await page.getByLabel('Music in the game').fill('0'); await page.getByRole('button', { name: 'Back' }).first().click() }
  await page.locator('nav').getByRole('button', { name: 'Game' }).first().click(); await page.waitForTimeout(4000); await clear(); await page.waitForTimeout(1500)
  const was = await page.evaluate(() => { tape.length = 0; window.taping = true; return { ...sounds.seen.played } }); await page.waitForTimeout(secs * 1000)
  const r = await page.evaluate(() => { window.taping = false; let n = 0; for (const x of tape) n += x.length; const all = new Int16Array(n); n = 0; for (const x of tape) { all.set(x, n); n += x.length } const u = new Uint8Array(all.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { rate, pcm: btoa(s), played: { ...sounds.seen.played }, track: sounds.track } })
  const f = `${out}/${place.replace(/ /g, '-')}${music ? '' : '-fight'}.wav`; wav(f, r.rate, Buffer.from(r.pcm, 'base64')); await c.close(); const list = Object.entries(r.played).map(([k, v]) => [k, v - (was[k] ?? 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); return { ...lufs(f), list, n: list.reduce((a, x) => a + x[1], 0) / secs, track: r.track }
}
const both = await Promise.all(places.flatMap(p => [hear(p, true), hear(p, false)]))
places.forEach((p, i) => {
  const [all, fight] = [both[i * 2], both[i * 2 + 1]], off = (k, v) => { const [a, z] = BOUNDS[k]; if (!(v >= a && v <= z)) wrong.push(`${p}: ${k} is ${v.toFixed(1)}, it should be between ${a} and ${z}`) }
  console.log(`${p} (${all.track}): ${all.n.toFixed(1)} sounds a second, mix ${all.I} LUFS, fight alone ${fight.I} LUFS, loudest ${all.peak} dBFS, moves ${all.LRA} LU\n  ${all.list.map(x => x.join(' ')).join(', ')}`); off('second', all.n); off('fight', fight.I); off('music', all.I); off('under', all.I - fight.I); if (all.peak > BOUNDS.peak) wrong.push(`${p}: peaks at ${all.peak} dBFS`)
})
for (const w of wrong) console.log('LOOK ' + w); stop(wrong.length ? 1 : 0)
