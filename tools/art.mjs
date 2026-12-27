/* Pictures of the drawings, in about ten seconds:  npm run art -- heroes | styles | items | fights   (saved in shots/) */
import { browser, serve, stop } from './run.mjs'
const shows = process.argv.slice(2).filter(x => !x.startsWith('--')), url = await serve('dev'), b = await browser(); let bad = 0
for (const s of shows.length ? shows : ['heroes', 'styles', 'items', 'fights']) {
  const p = await b.newPage({ viewport: { width: s === 'fights' ? 1510 : s === 'styles' ? 1010 : 2010, height: 800 } }); p.on('pageerror', e => { bad++; console.error(s, e.message) })
  await p.goto(`${url}tools/art.html?show=${s}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }).catch(() => bad++); await p.screenshot({ path: `shots/art-${s}.png`, fullPage: true }); console.log(`shots/art-${s}.png`); await p.close()
}
await b.close(); stop(bad ? 1 : 0)
