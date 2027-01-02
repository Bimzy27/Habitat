/* How long the last build takes to open, on a slow phone with a slow connection. The connection is made slow on the server's side, so what the fight's threads fetch waits as well.
     npm run build && npm run pace            all three: somebody new, a player with nothing stored, and a player who was here before
     npm run pace -- --cpu 6 --net 1600,150   how many times slower the phone is, the connection in kbit/s and its delay in ms (this is what is measured without them)
     npm run pace -- --dir ../other/dist      another build, to compare. --list: every file, when it was asked for and when it was there
   The phone is simulated: only the page's own thread is slowed down, not the threads of the fight or the graphics. Compare numbers with each other, not with a real phone. */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { createSecureServer } from 'node:http2'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import { createHash, X509Certificate } from 'node:crypto'
import { chromium } from 'playwright-core'
import { arg } from './run.mjs'

const dir = typeof arg('dir') === 'string' ? arg('dir') : 'dist', cpu = +(arg('cpu') || 6), [rate, delay] = String(arg('net') || '1600,150').split(',').map(Number), lab = typeof arg('as') === 'string' ? arg('as') : 'Half the habits', W = arg('wide') ? 1920 : 393, H = arg('wide') ? 1080 : 852
const keys = mkdtempSync(join(tmpdir(), 'pace-')); execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(keys, 'k'), '-out', join(keys, 'c'), '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webmanifest': 'application/json', '.jpg': 'image/jpeg' }
const packed = new Map(), load = f => { if (!packed.has(f)) { const b = readFileSync(f); packed.set(f, /\.(html|js|css|json|webmanifest)$/.test(f) ? brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : b) } return packed.get(f) }
// One pipe for everything: what the browser calls more urgent goes first, as on streakbound.com, and answers that are equally urgent get a slice in turn.
let slow = true, log = [], t0 = 0; const open = new Set(), SLICE = 4096
;(async () => { for (;;) { if (!open.size) { await new Promise(r => setTimeout(r, 2)); continue } const began = performance.now(); let sent = 0; const top = Math.min(...[...open].map(o => o.rank)); for (const o of [...open]) { if (o.rank !== top) continue; const part = o.body.subarray(o.at, o.at + SLICE); o.at += part.length; sent += part.length; if (!o.s.destroyed) o.s.write(part); if (o.at >= o.body.length || o.s.destroyed) { o.s.end(); o.note.done = performance.now() - t0; open.delete(o) } } if (slow) { const wait = sent * 8 / rate - (performance.now() - began); owed += wait; if (owed > 1) { const a = performance.now(); await new Promise(r => setTimeout(r, owed)); owed -= performance.now() - a } } else await new Promise(setImmediate) } })(); var owed = 0
const server = createSecureServer({ key: readFileSync(join(keys, 'k')), cert: readFileSync(join(keys, 'c')) })
server.on('stream', (s, h) => {
  const path = decodeURIComponent(h[':path'].split('?')[0]), f = join(dir, path === '/' ? 'index.html' : path), there = existsSync(f) && !path.includes('..'), rank = +(/u=(\d)/.exec(h.priority ?? '')?.[1] ?? 3), note = { path, rank, at: performance.now() - t0, size: 0 }; s.on('error', () => {})
  setTimeout(() => { if (s.destroyed) return; if (!there) { s.respond({ ':status': 404 }); s.end(); return } const body = load(f); note.size = body.length; log.push(note); s.respond({ ':status': 200, 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'content-length': body.length, ...(/\.(html|js|css|json|webmanifest)$/.test(f) && { 'content-encoding': 'br' }), 'cache-control': path.includes('/assets/') ? 'public, max-age=3600' : 'no-cache' }); open.add({ s, body, at: 0, note, rank }) }, slow ? delay : 0)
}); await new Promise(r => server.listen(0, r)); const url = `https://localhost:${server.address().port}/`
// The certificate is trusted by name: with errors merely ignored Chrome would keep nothing in its memory, and neither would it with Playwright's route().
const trust = createHash('sha256').update(new X509Certificate(readFileSync(join(keys, 'c'))).publicKey.export({ type: 'spki', format: 'der' })).digest('base64'), chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium'].find(x => x && existsSync(x))
const b = await chromium.launch({ ...(chrome ? { executablePath: chrome } : { channel: 'chrome' }), args: [`--ignore-certificate-errors-spki-list=${trust}`, '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] }), ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: W, height: H }, deviceScaleFactor: arg('wide') ? 1 : 2, isMobile: !arg('wide'), hasTouch: !arg('wide') })
await ctx.addInitScript(() => { try { localStorage.setItem('streakbound-calm', '1'); localStorage.setItem('streakbound-secure', '[{"d":"2026-01-01","by":""},{"d":"2026-01-02","by":""}]') } catch { /* no storage */ }
  window.long = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.long += e.duration - 50 }).observe({ type: 'longtask', buffered: true }); window.big = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.big = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }) })
const visit = async (name, path, marks, warm) => {
  const page = await ctx.newPage(), c = await ctx.newCDPSession(page); if (!warm) await c.send('Network.clearBrowserCache'); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); slow = true; log = []; t0 = performance.now()
  await page.goto(url + path, { waitUntil: 'commit' }); const said = {}
  await Promise.all(Object.entries(marks).map(async ([k, sel]) => { await page.locator(sel).first().waitFor({ timeout: 120000 }); said[k] = performance.now() - t0 })); const upTo = log.filter(x => x.at < Math.max(...Object.values(said))), by = upTo.reduce((n, x) => n + x.size, 0)
  const m = await page.evaluate(() => ({ first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, big, long })), s = x => (x / 1000).toFixed(1) + ' s'
  console.log(`${name.padEnd(28)} logo ${s(m.first)}, ${Object.entries(said).map(([k, v]) => `${k} ${s(v)}`).join(', ')}; ${upTo.length} files, ${(by / 1024).toFixed(0)} KB; the page was stuck for ${s(m.long)}`)
  if (arg('list')) for (const x of log) console.log(`   ${(x.at / 1000).toFixed(2)} to ${((x.done ?? NaN) / 1000).toFixed(2)}  ${(x.size / 1024).toFixed(0).padStart(5)} KB  u${x.rank}  ${x.path}`)
  if (!warm) { slow = false; do await page.waitForTimeout(700); while (open.size) } await page.close() // what comes behind is there for the next visit
}
// A player from the test lab, whose own database is used each time.
slow = false; const p = await ctx.newPage(); await p.goto(url + '?debug'); const labBox = p.getByRole('dialog').filter({ hasText: 'Test lab' }), loadIt = p.getByRole('button', { name: 'Load ' + lab }).first(); if (!await loadIt.isVisible().catch(() => false)) await p.waitForTimeout(1500); if (!await loadIt.isVisible()) await p.getByRole('button', { name: 'Test lab' }).click(); await Promise.all([p.waitForEvent('load'), loadIt.click()]); await p.locator('.stage canvas[data-on]').waitFor(); await p.waitForTimeout(1500); await p.close()
await visit('Somebody new', '', { 'first page': '.hello .btn.solid' })
const play = { today: '.app', fight: '.stage canvas[data-on]' }; await visit('A player, nothing stored', '?debug', play); await visit('A player who was here before', '?debug', play, true)
await b.close(); process.exit(0)
