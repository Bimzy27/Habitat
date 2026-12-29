/* Films the app while a script uses it, with its sound, and puts the takes together as one video with a line of text over each. Used by demo.mjs.
   The picture comes from Chrome's own screencast, so it moves as it does on this computer. What happens between two takes (loading, the test lab) is never filmed. */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { stop } from './run.mjs'

export const SIZE = { width: 393, height: 760, bar: 80, scale: 2 }
const W = SIZE.width * SIZE.scale, H = SIZE.height * SIZE.scale, BAR = SIZE.bar * SIZE.scale, RATE = 48000, FPS = 30
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.error || r.status) { console.error('ffmpeg: ' + (r.error?.message ?? r.stderr.slice(-1500))); stop(1) } }

/** In the page: a ring where a finger lands (as a popover, or it would lie under every sheet), and a copy of everything that is heard. */
function inPage() {
  const now = () => performance.timeOrigin + performance.now()
  addEventListener('pointerdown', e => {
    const d = document.createElement('div'); d.popover = 'manual'; d.style.cssText = `position:fixed;inset:auto;left:${e.clientX - 24}px;top:${e.clientY - 24}px;width:48px;height:48px;margin:0;padding:0;box-sizing:border-box;border:3px solid #fff;border-radius:50%;background:#ffffff55;box-shadow:0 0 0 2px #0c1733aa;pointer-events:none;overflow:visible`
    document.documentElement.append(d); d.showPopover(); d.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1)', opacity: 1, offset: .5 }, { transform: 'scale(1.35)', opacity: 0 }], 650).onfinish = () => d.remove()
  }, true)
  // Everything on its way to the speaker also goes to a small recorder in the sound's own thread, which a busy page cannot hold up.
  const code = `registerProcessor('tape', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Int16Array(8192); this.n = 0 } process([i]) { for (let k = 0; k < 128; k++) { for (const c of [0, 1]) this.b[this.n++] = Math.max(-1, Math.min(1, (i[c] ?? i[0])?.[k] ?? 0)) * 32767 } if (this.n === 8192) { this.port.postMessage([currentTime + 128 / sampleRate - 4096 / sampleRate, this.b.slice()]); this.n = 0 } return true } })`
  const connect = AudioNode.prototype.connect, tapes = new WeakMap()
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      const ctx = this.context; if (!tapes.has(ctx)) tapes.set(ctx, ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => {
        const t = new AudioWorkletNode(ctx, 'tape', { channelCount: 2, channelCountMode: 'explicit' }); connect.call(t, to)
        t.port.onmessage = ({ data: [at, pcm] }) => { const u = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); window.filmSound(at, now(), ctx.sampleRate, btoa(s)) }; return t
      })); tapes.get(ctx).then(t => connect.call(this, t))
    } return connect.call(this, to, ...a)
  }
}

/** Starts filming this page. take(bar, f) films what f does. bar: the HTML that stands above the picture. */
export async function film(page, dir) {
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const cdp = await page.context().newCDPSession(page), takes = [], sound = []; let last = null, take = null, n = 0
  const keep = (data, at) => { const f = `${dir}/${String(++n).padStart(6, '0')}.jpg`; writeFileSync(f, Buffer.from(data, 'base64')); take.frames.push([f, at]) }
  cdp.on('Page.screencastFrame', f => { last = f.data; if (take) keep(f.data, f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
  await page.exposeFunction('filmSound', (at, now, rate, pcm) => { sound.push({ at, now: now / 1000, rate, pcm: Buffer.from(pcm, 'base64') }) }); await page.addInitScript(inPage)
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 })
  return {
    takes,
    async take(bar, f) {
      take = { bar, frames: [], from: Date.now() / 1000 }; if (last) keep(last, take.from)
      try { return await f() } finally { take.to = Date.now() / 1000; takes.push(take); take = null }
    },
    /** A still that fills the whole picture, for so many seconds. */
    card(html, secs) { takes.push({ card: html, secs }) },
    /** Writes the video and says how long it is, and when each take starts. */
    async cut(browser, to, chapters = []) {
      await cdp.send('Page.stopScreencast').catch(() => {})
      const pen = await browser.newPage({ viewport: { width: SIZE.width, height: SIZE.height + SIZE.bar }, deviceScaleFactor: SIZE.scale }), track = tape(sound), starts = [], list = []; let at = 0; writeFileSync(`${dir}/sound.raw`, '')
      const face = `data:font/woff2;base64,${readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2', 'base64')}`
      for (const [i, t] of takes.entries()) {
        const secs = Math.max(1, Math.round((t.secs ?? t.to - t.from) * FPS)) / FPS, png = `${dir}/t${i}.png`, out = `${dir}/t${i}.mp4`, x264 = ['-r', FPS, '-frames:v', Math.round(secs * FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 22, '-pix_fmt', 'yuv420p', out]
        await pen.setContent(`<style>@font-face{font-family:L;src:url(${face})}*{box-sizing:border-box;margin:0}body{background:#0c1733;color:#fff;font:15px/1.35 system-ui,sans-serif;height:100vh;overflow:hidden}h1,h2,b{font-family:L;font-weight:400}</style>${t.card ?? t.bar}`); await pen.evaluate(() => document.fonts.ready); await pen.screenshot({ path: png, clip: { x: 0, y: 0, width: SIZE.width, height: t.card ? SIZE.height + SIZE.bar : SIZE.bar } })
        if (t.card) ff('-loop', 1, '-i', png, ...x264)
        else {
          const f = t.frames, txt = f.map(([p, a], k) => `file '${p.split('/').pop()}'\nduration ${Math.max(.001, (f[k + 1]?.[1] ?? t.to) - (k ? a : t.from)).toFixed(4)}`).join('\n') + `\nfile '${f.at(-1)[0].split('/').pop()}'\n`; writeFileSync(`${dir}/t${i}.txt`, txt)
          ff('-f', 'concat', '-safe', 0, '-i', `${dir}/t${i}.txt`, '-i', png, '-filter_complex', `[0:v]fps=${FPS},scale=${W}:${H},pad=${W}:${H + BAR}:0:${BAR},tpad=stop_mode=clone:stop_duration=2[a];[a][1:v]overlay=0:0`, ...x264)
        }
        appendFileSync(`${dir}/sound.raw`, t.card ? Buffer.alloc(Math.round(secs * RATE) * 4) : track(t.from, Math.round(secs * RATE))); starts.push(at); list.push(`file 't${i}.mp4'`); at += secs
      }
      await pen.close(); writeFileSync(`${dir}/all.txt`, list.join('\n'))
      const esc = s => s.replace(/[=;#\\\n]/g, '\\$&'), marks = chapters.map(c => ({ ...c, at: starts[c.take] })); writeFileSync(`${dir}/chapters.txt`, ';FFMETADATA1\n' + marks.map((c, i) => `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(c.at * 1000)}\nEND=${Math.round((marks[i + 1]?.at ?? at) * 1000)}\ntitle=${esc(c.name)}\n`).join(''))
      ff('-f', 'concat', '-safe', 0, '-i', `${dir}/all.txt`, '-f', 's16le', '-ar', RATE, '-ac', 2, '-i', `${dir}/sound.raw`, '-i', `${dir}/chapters.txt`, '-map', '0:v', '-map', '1:a', '-map_metadata', 2, '-c:v', 'copy', '-af', 'volume=.7', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest', to)
      return { secs: at, starts, fps: takes.filter(t => t.frames).map(t => t.frames.length / (t.to - t.from)), heard: track.peak() }
    }
  }
}
/** Lays the recorded sound out by the clock on the wall. The sound's own clock stands still while it rests, so each piece is placed by when it came in, less what a busy page held it up. */
function tape(list) {
  let peak = 0, off = null; const placed = list.map((c, i) => {
    let best = Infinity; for (let k = i; k < Math.min(list.length, i + 24); k++) if (list[k].at >= c.at && list[k].rate === c.rate) best = Math.min(best, list[k].now - list[k].at); else break
    if (off === null || Math.abs(best - off) > .12) off = best; return { from: c.at + off - 4096 / c.rate, rate: c.rate, d: new Int16Array(c.pcm.buffer.slice(c.pcm.byteOffset, c.pcm.byteOffset + c.pcm.byteLength)) }
  })
  const cut = (from, n) => {
    const out = new Int16Array(n * 2)
    for (const c of placed) { const start = Math.round((c.from - from) * RATE), many = Math.round(c.d.length / 2 * RATE / c.rate); if (start >= n || start + many < 0) continue; for (let i = Math.max(0, -start); i < many && start + i < n; i++) { const k = Math.min(c.d.length / 2 - 1, Math.floor(i * c.rate / RATE)) * 2; out[(start + i) * 2] = c.d[k]; out[(start + i) * 2 + 1] = c.d[k + 1]; peak = Math.max(peak, Math.abs(c.d[k])) } }
    const fade = Math.min(RATE * .04, n / 2); for (let i = 0; i < fade; i++) for (const c of [0, 1]) { out[i * 2 + c] *= i / fade; out[(n - 1 - i) * 2 + c] *= i / fade } return Buffer.from(out.buffer)
  }
  cut.peak = () => peak / 32767; return cut
}
