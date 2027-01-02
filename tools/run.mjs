/* Shared by the tools here. Every run takes a free port of its own, so any number of them can run at the same time. */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:net'
import { chromium } from 'playwright-core'

export const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]?.startsWith('--') === false ? process.argv[i + 1] : true }
const free = () => new Promise(r => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)) }) })
let server
const others = [] // a tool may open the app twice, as it is being written and as it is built
const PLAYS = 'node_modules/.cache/play'
/** Starts vite ('dev' for the source, 'preview' for the last build, 'play' for the version for Google Play, which it builds first) and waits until it answers. dir: a build somewhere else, for 'preview'. */
export async function serve(kind, dir) {
  if (kind === 'play') { const r = spawnSync('node', ['node_modules/vite/bin/vite.js', 'build', '--outDir', PLAYS, '--emptyOutDir'], { env: { ...process.env, STORE: 'play' }, encoding: 'utf8' }); if (r.status) { console.error(r.stdout + r.stderr); stop(1) } }
  const port = await free(), url = `http://localhost:${port}/`; if (server) others.push(server); server = spawn('node', ['node_modules/vite/bin/vite.js', ...(kind === 'dev' ? [] : ['preview', '--bypass-lock', ...(kind === 'play' || dir ? ['--outDir', dir ?? PLAYS] : [])]) /* a preview only hands out finished files, so several are fine */, '--port', port, '--strictPort'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true }); let said = ''; server.stderr.on('data', d => said += d)
  for (let i = 0; i < 100; i++) {
    // Someone already has this copy open in a dev server: use that one, it shows the same source.
    const running = kind === 'dev' && said.match(/dev(?:elopment)? (?:server|process).*?(http:\/\/\S+?\/)(?=\s|$)/s)?.[1]; if (running) { server = null; return running }
    try { if ((await fetch(url)).ok) return url } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150))
  }
  console.error('The page never came up. For the build, run "npm run build" first.\n' + said); stop(1)
}
export function stop(code = 0) { for (const x of [server, ...others]) try { if (x) process.kill(-x.pid) } catch { /* already gone */ } process.exit(code) }
/** Chrome from this machine: nothing to download. Set CHROME to use another one. */
export const browser = () => { const p = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find(x => x && existsSync(x)); return chromium.launch(p ? { executablePath: p } : { channel: 'chrome' }) }
mkdirSync('shots', { recursive: true })
