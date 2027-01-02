/* Every page of the app on computers of any size, for looking at the layout as a whole.
     npm run tour                          all pages at 1920 x 1080 and in the very wide window the owner plays in
     npm run tour -- --size 1366x768,2560x1440   other windows
     npm run tour -- --only gear,chest     some pages only       --name before    where to put them: shots/tour/<name>
     npm run tour -- --hero "Second realm" another profile of the test lab        --dev  from the source */
import { mkdirSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'

const sizes = (arg('size') || '1920x1080,3322x1263').split(',').map(x => x.split('x').map(Number)), only = arg('only') ? arg('only').split(',') : null, dir = `shots/tour/${arg('name') || 'now'}`; mkdirSync(dir, { recursive: true })
const url = await serve(arg('dev') ? 'dev' : 'preview'), b = await browser(), bad = []
/** Closes whatever lies over the page. */
const shut = async page => { for (let i = 0; i < 6 && await page.locator('dialog[open]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) } }
/** The app in a window of this size, with a hero from the test lab. */
async function open(w, h, hero) {
  const page = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +arg('sharp') || 1 })).newPage(); page.setDefaultTimeout(15000); page.on('pageerror', e => bad.push(e.message)); await page.route(/api\.github\.com|supabase\.co/, r => r.abort())
  await page.addInitScript(() => { localStorage.setItem('streakbound-secure', '[{"d":"2026-01-01","by":""},{"d":"2026-01-02","by":""}]'); localStorage.setItem('streakbound-calm', '1'); localStorage.setItem('streakbound-flags', 'none') })
  await page.goto(url + '?debug'); await page.getByRole('dialog', { name: 'Test lab' }).waitFor()
  await Promise.all([page.waitForEvent('load', { timeout: 30000 }), page.getByRole('button', { name: `Load ${hero}` }).click()]); await page.waitForTimeout(1500); await shut(page); return page
}
/** One window on one side of the app. They are independent of each other, so several are looked at at once. */
async function look(w, h, key) {
  const page = await open(w, h, arg('hero') || 'Ready to ascend'), pause = ms => page.waitForTimeout(ms), side = key === 'h' ? 'habits' : 'game', want = n => !only || only.includes(n), clear = () => shut(page)
  const shot = async name => { await page.screenshot({ path: `${dir}/${w}-${name}.png` }); const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 1) bad.push(`${w} ${name}: ${over} px wider than the window`) }
  await page.keyboard.press(key); await pause(1200); await clear(); if (want(side)) { await pause(1500); await shot(side) }
  const lines = page.locator('.deskbar .lines .line, .deskbar footer .line'), n = await lines.count()
  for (let i = 0; i < n; i++) {
    const line = lines.nth(i); if (await line.evaluate(e => e.classList.contains('shut'))) continue
    const name = (await line.locator('> span').innerText()).toLowerCase().replace(/[^a-z]+/g, '-'); if (!want(name)) continue
    await line.click(); await pause(1100); await clear(); await pause(150); await shot(name)
  }
  await page.context().close()
}
/** Opening chests, moment by moment: one with a single find, then the whole pile. */
async function chests(w, h) {
  const page = await open(w, h, 'Nothing opened yet'), pause = ms => page.waitForTimeout(ms), shot = n => page.screenshot({ path: `${dir}/${w}-chest-${n}.png` }), at = x => page.locator('.trove.at-' + x).waitFor({ timeout: 25000 })
  await page.keyboard.press('g'); await pause(1200); await page.getByRole('button', { name: /^Open \d+ chest|^Open chest/ }).first().click(); await pause(1400); await shot('1-wait')
  await page.keyboard.press('Enter'); await pause(700); await shot('2-charge'); await at('out'); await pause(900); await shot('3-find'); await at('done'); await pause(350); await shot('4-worn'); await page.locator('.donning').waitFor({ state: 'detached' }); await pause(900); await shot('5-done')
  const all = page.getByRole('button', { name: 'Open all' }); if (await all.count()) { await all.click(); await at('out'); await pause(1000); await shot('6-best'); await at('done'); await pause(300); await page.locator('.donning').waitFor({ state: 'detached' }); await pause(1200); await shot('7-all') } await page.context().close()
}
const jobs = sizes.flatMap(([w, h]) => [[w, h, 'h'], [w, h, 'g'], ...(!only || only.includes('chest') ? [[w, h, 'c']] : [])]).filter(j => !only || j[2] === 'c' || only.some(x => x !== 'chest')), next = async () => { for (let j; (j = jobs.shift());) await (j[2] === 'c' ? chests : look)(...j).catch(e => bad.push(`${j.join(' ')}: ${e.message.split('\n')[0]}`)) }
await Promise.all([next(), next(), next(), next()])
console.log(bad.length ? bad.join('\n') : 'nothing stands out of a window'); console.log(dir); await b.close(); stop()
