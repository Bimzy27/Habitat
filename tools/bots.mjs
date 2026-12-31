/* The bots: pretend players for testing (src/bots).
     npm run bots                    plays them here from their first day until now and prints the report. Touches nothing else
     npm run bots -- --days 20       the same, 20 days further on, to see what a changed number does
     npm run bots -- --live          moves the real bot accounts on to now. Only .github/workflows/bots.yml can do this
     --out <folder>                  also writes the report there, and data.json: the same in numbers, with who is outside the comfortable range, for the Hub */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
process.env.TZ ??= 'Australia/Adelaide' // where the bots live, so their days end when the owner's do
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? undefined : process.argv[i + 1] ?? '' }, live = process.argv.includes('--live')
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } }), use = f => vite.ssrLoadModule(f)
let code = 0
try {
  const [{ BOTS }, { checks, report }, { keyOf }, { comfort, live: played }] = [await use('/src/bots/people.ts'), await use('/src/bots/report.ts'), await use('/src/lib/dates.ts'), await use('/src/bots/comfort.ts')]
  const now = Date.now() + (live ? 0 : (+arg('days') || 0) * 864e5), notes = [], fresh = BOTS.map(bot => played(bot, now)); let all
  if (live) { const { runLive } = await use('/src/bots/live.ts'); const r = await runLive(now, process.env.APP_VERSION ?? ''); all = r.all; notes.push(...r.notes); if (r.failed) code = 1 }
  else all = fresh
  const text = report(all, now, notes, fresh), out = arg('out'); console.log(text)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text)
  if (out) { mkdirSync(`${out}/reports`, { recursive: true }); writeFileSync(`${out}/README.md`, text); writeFileSync(`${out}/data.json`, JSON.stringify(comfort(fresh, live ? all : [], checks(fresh, keyOf(new Date(now)), all), now, process.env.APP_VERSION ?? ''))); writeFileSync(`${out}/reports/${keyOf(new Date(now))}.md`, text) }
} catch (e) { console.error(e); code = 1 }
await vite.close(); process.exit(code)
