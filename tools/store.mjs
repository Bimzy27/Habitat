/* The seven screenshots for Google Play, taken from the running app and captioned: npm run store [-- --only 2,6] [-- --out folder] [-- --iphone, in the size the App Store asks for]
   Each is taken several times where something moves (out/store/raw), and the first of them is used. Another take: --take 2=5 */
import { mkdirSync, readFileSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'
const iphone = !!arg('iphone'), out = arg('out') || (iphone ? 'out/store/iphone' : 'out/store'), raw = out + '/raw', only = arg('only') ? String(arg('only')).split(',').map(Number) : null, take = Object.fromEntries(String(arg('take') || '').split(',').filter(Boolean).map(x => x.split('=')))
mkdirSync(raw, { recursive: true }); mkdirSync(out, { recursive: true })
// From the finished app (npm run build first): a dev server hands out each painting on its own, and with so many of them Chrome gives up and the fight stays empty.
const url = await serve('preview'), b = await browser(), wait = ms => new Promise(r => setTimeout(r, ms))
const tab = (page, n) => page.locator('nav').getByRole('button', { name: n }).click(), feature = async (page, n) => { await tab(page, 'Game'); await wait(1500); await page.locator('.gtiles').getByRole('button', { name: new RegExp('^' + n) }).click(); await page.locator('.page').waitFor(); await wait(2500); await page.keyboard.press('Escape'); await wait(500) }
/** A pet that was just found stands in the way of the picture. */
const met = async page => { const x = page.getByRole('button', { name: /followed you home/ }); if (!await x.count()) return; await x.click(); const d = page.getByRole('dialog', { name: 'A new pet' }), yes = d.getByRole('button', { name: 'Walk with me' }); await d.waitFor(); while (await yes.count()) { await yes.click(); await wait(900) } await page.keyboard.press('Escape'); await wait(600); const back = page.getByRole('button', { name: 'Back', exact: true }); if (await back.count()) await back.first().click(); await wait(2500) }
const some = async (page, shot, n, ms) => { for (let i = 1; i <= n; i++) { await shot(i); await wait(ms) } }

/** people, profile of the test lab, caption, how to get to the picture, and the wave he stands at. */
const SHOTS = [
  ['human', 'Endgame', ['Your habits are', 'your hero’s power'], async (page, shot) => { for (let i = 0; i < 2; i++) { await page.getByRole('checkbox', { checked: false }).first().click(); await wait(700) } await page.evaluate(() => scrollTo(0, 0)); await some(page, shot, 9, 350) }, 1031],
  ['orc', 'All three professions', ['Fight wave after wave,', 'even while you’re away'], async (page, shot) => { await tab(page, 'Game'); await wait(2500); await met(page); await some(page, shot, 12, 500) }, 350],
  ['orc', 'Nothing opened yet', ['Good days', 'fill your chests'], async (page, shot) => { await page.addStyleTag({ content: '.trove .nook { flex-basis: 34% !important; }' }) /* room for the last line, as on a taller phone */; await page.getByRole('button', { name: /^Open \d+ chests/ }).first().click(); await page.getByRole('button', { name: 'Open the chest' }).click(); let n = 0
    for (let i = 0; i < 26; i++) { await page.locator('.trove.at-out').waitFor(); await wait(1000); if (/Legendary|Epic|Rare/.test(await page.locator('.trove').innerText())) await shot(++n); await page.locator('.trove.at-done').waitFor(); const next = page.getByRole('button', { name: /^Open next|^Open the next/ }); if (n > 3 || !await next.count()) break; await next.click() } }],
  ['ogre', 'Everything maxed', ['Rise from rags', 'to legend'], async (page, shot) => { await feature(page, 'Gear'); await page.evaluate(() => scrollBy(0, 197)); await wait(1500); await some(page, shot, 6, 600) }],
  ['human', 'First start', ['Pick your side,', 'shape your hero'], async (page, shot) => { const go = async n => { const x = page.getByRole('button', { name: n }).last(); await x.waitFor(); await x.click(); await wait(900) }; await go('Create your hero'); await page.getByRole('heading', { name: 'Create your hero' }).waitFor(); await page.getByRole('radio', { name: /Relentless/ }).click(); await wait(5000); await shot(1) }],
  ['human', 'Endgame', ['Keep every', 'streak alive'], async (page, shot) => { await page.locator('.tiles').getByRole('button', { name: /^Calendar/ }).click(); await wait(1500); await shot(1) }],
  ['ogre', 'Everything maxed', ['Mine, chop and fish', 'as you rest'], async (page, shot) => { await feature(page, 'Professions'); await wait(2500); await shot(1) }]
]
let bad = 0
for (const [i, [race, profile, words, get, wave = 0]] of SHOTS.entries()) {
  const n = i + 1; if (only && !only.includes(n)) continue
  const file = k => `${raw}/${n}-${k}.png`; let taken = 0
  if (!take[n]) {
    const c = await b.newContext({ ...iphone ? { viewport: { width: 440, height: 826 }, deviceScaleFactor: 3 } : { viewport: { width: 432, height: 640 }, deviceScaleFactor: 2.5 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', colorScheme: 'light', locale: 'en-US' }), page = await c.newPage(); page.setDefaultTimeout(25000)
    page.on('pageerror', e => { bad++; console.log('error on the page:', e.message) }); await page.route(/api\.github\.com|supabase\.co|grafana\.net/, r => r.abort())
    // Nothing that waits behind a flag, such as the store, belongs in a picture for the store page.
    await page.addInitScript(() => { localStorage.setItem('streakbound-flags', 'none'); localStorage.setItem('streakbound-calm', '1') })
    try {
      await page.goto(url + '?debug'); await page.getByRole('combobox', { name: 'People' }).selectOption(race); await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Load ' + profile, exact: true }).click()]); await wait(3500)
      // No other app's name in the store, and a boss to fight where one is asked for.
      if (profile !== 'First start') { await page.evaluate(wave => new Promise(done => { const o = indexedDB.open('streakbound-lab'); o.onsuccess = () => { const t = o.result.transaction('kv', 'readwrite'), k = t.objectStore('kv'), q = k.get('state'); q.onsuccess = () => { const s = q.result; for (const h of s.habits) { if (/Bend/.test(h.name)) h.name = 'Stretch' } if (wave) s.game.run = { wave, part: 0 }; k.put(s, 'state') }; t.oncomplete = done } }), wave); await page.reload(); await wait(5000) }
      await page.addStyleTag({ content: '.lab-dock,.toasts,.care,.stage .pbtn{display:none!important}' + (n === 3 ? '.stage .pbtn{display:inline-flex!important}' : '') })
      await get(page, async k => { await page.screenshot({ path: file(k) }); taken = Math.max(taken, k) })
    } catch (e) { bad++; console.log(`✕ ${n} ${words.join(' ')}: ${String(e).slice(0, 300)}`); await page.screenshot({ path: `${raw}/${n}-failed.png` }).catch(() => {}); await c.close(); continue }
    await c.close()
  }
  const p = await b.newPage({ viewport: iphone ? { width: 1320, height: 2868 } : { width: 1080, height: 1920 } }); await p.route(u => u.href.startsWith(url), r => r.fulfill({ path: '.' + new URL(r.request().url()).pathname })) /* the finished app does not carry the caption */; await p.goto(url + 'tools/caption.html')
  await p.evaluate(async ([[one, two], d, as]) => { const s = document.createElement('section'), h = document.createElement('h1'), box = document.createElement('div'), gold = document.createElement('b'), img = new Image(); s.className = as; gold.textContent = two; box.append(one, document.createElement('br'), gold); h.append(box); img.src = d; s.append(h, document.createElement('hr'), img); document.body.append(s); await img.decode(); await document.fonts.load('92px L'); await document.fonts.ready }, [words, 'data:image/png;base64,' + readFileSync(file(take[n] ?? 1), 'base64'), iphone ? 'iphone' : ''])
  await p.screenshot({ path: `${out}/screenshot-${n}.png` })
  // The App Store wants the middle size and takes the large one beside it: the same picture, a little smaller.
  if (iphone) { const big = readFileSync(`${out}/screenshot-${n}.png`, 'base64'); mkdirSync(`${out}/medium`, { recursive: true }); await p.setViewportSize({ width: 1206, height: 2622 }); await p.setContent(`<body style="margin:0"><img style="display:block;width:1206px;height:2622px" src="data:image/png;base64,${big}">`); await p.evaluate(() => document.images[0].decode()); await p.screenshot({ path: `${out}/medium/screenshot-${n}.png` }) }
  await p.close(); console.log(`✓ ${n} ${words.join(' ')}${taken > 1 ? ` (${taken} takes in ${raw})` : ''}`)
}
stop(bad ? 1 : 0)
