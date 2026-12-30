/* The pictures of the press kit (press/), taken from the app as it is here: npm run press [-- --only screen-boss,hero-elf] [-- --out folder]
   Everything runs side by side, about a minute and a half. What moves is taken several times (out/press) and the first is used. Another one: --take screen-boss=5,screen-chest=3
   npm run press -- --clip films the gameplay clip instead: press/gameplay.mp4, half a minute without words on it. */
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { arg, browser, serve, stop } from './run.mjs'
import { film, SIZE } from './film.mjs'
const out = arg('out') || 'press', raw = 'out/press', take = Object.fromEntries(String(arg('take') || '').split(',').filter(Boolean).map(x => x.split('='))), only = arg('take') ? Object.keys(take) : arg('only') ? String(arg('only')).split(',') : null
for (const d of [raw, `${out}/small`]) mkdirSync(d, { recursive: true })
const url = await serve('dev'), b = await browser(), wait = ms => new Promise(r => setTimeout(r, ms))

const HEROES = { human: ['human', 4], dwarf: ['dwarf', 5], elf: ['elf', 1], orc: ['orc', 5], goblin: ['goblin', 3], 'dark-elf': ['ogre', 6] }
const ART = { 'key-art': { w: 1920, h: 1080, realm: 4, sky: .35, who: [['human', 4, 330, 1010, 560, false], ['orc', 5, 1590, 1010, 560, true]], logo: [960, 70, 820] }, 'key-art-plain': { w: 1920, h: 1080, realm: 5, sky: .3, who: [['elf', 1, 400, 960, 620, false], ['ogre', 6, 1500, 960, 720, true]] } }

// ---- in the app
const button = (p, name) => p.getByRole('button', { name }).first(), tab = (p, n) => p.locator('nav').getByRole('button', { name: n }).first().click()
const page = async (p, n) => { await tab(p, 'Game'); await wait(1200); await p.locator('.gtiles').getByRole('button', { name: new RegExp('^' + n) }).click(); await p.locator('.page').waitFor(); await wait(1800); await p.keyboard.press('Escape'); await wait(400) }
const line = async (p, n) => { await p.locator('.deskbar').getByRole('button', { name: new RegExp('^' + n) }).first().click(); await wait(2200); await p.keyboard.press('Escape'); await wait(400) }
const tick = async (p, n) => { for (let i = 0; i < n; i++) { await p.getByRole('checkbox', { checked: false }).first().click(); await wait(600) } }
/** Keys for the dungeons, from the test lab. */
const keys = async p => { const lab = p.getByRole('dialog', { name: 'Test lab' }); await p.locator('.lab-dock').dispatchEvent('click'); await lab.getByRole('radio', { name: 'Hero' }).click(); await lab.getByRole('button', { name: '20 keys' }).click(); await p.keyboard.press('Escape'); await lab.waitFor({ state: 'detached' }) }
/** A pet that was just found stands in the way of the picture. */
const met = async p => { const x = button(p, /followed you home/); if (!await x.count()) return; await x.click(); const d = p.getByRole('dialog', { name: 'A new pet' }), yes = d.getByRole('button', { name: 'Walk with me' }); await d.waitFor(); while (await yes.count()) { await yes.click(); await wait(900) } await p.keyboard.press('Escape'); await wait(600); const back = p.getByRole('button', { name: 'Back', exact: true }); if (await back.count()) await back.first().click(); await wait(2500) }
const run = async p => { await keys(p); await page(p, 'Dungeons'); await p.locator('.doors .pbtn:enabled').last().click(); for (let i = 1; i <= 3; i++) { await p.locator('.delve').getByText(`Room ${i} of 3`).waitFor(); await wait(500); await p.locator('.delve .offer').first().click() } }
/** people, profile of the test lab, the wave he stands at, how to get to the picture, and on what: a phone unless desk. */
const SCREENS = {
  'screen-today': ['human', 'Endgame', 1031, async (p, shot) => { await wait(3000); await tick(p, 2); await p.evaluate(() => scrollTo(0, 0)); for (let i = 0; i < 8; i++) { await shot(); await wait(300) } }],
  'screen-boss': ['orc', 'All three professions', 350, async (p, shot) => { await tab(p, 'Game'); await wait(2500); await met(p); for (let i = 0; i < 12; i++) { await shot(); await wait(350) } }],
  'screen-chest': ['orc', 'Nothing opened yet', 0, async (p, shot) => { await button(p, /^Open \d+ chests/).click(); await button(p, 'Open the chest').click(); for (let i = 0, n = 0; i < 26 && n < 4; i++) { await p.locator('.trove.at-out').waitFor(); await wait(700); if (/Legendary|Epic|Rare/.test(await p.locator('.trove').innerText())) { n++; for (let k = 0; k < 4; k++) { await shot(); await wait(150) } } await p.locator('.trove.at-done').waitFor(); const next = button(p, /^Open (the )?next/); if (!await next.count()) break; await next.click() } }],
  'screen-gear': ['ogre', 'Everything maxed', 0, async (p, shot) => { await page(p, 'Gear'); await p.evaluate(() => scrollBy(0, 120)); await wait(1500); for (let i = 0; i < 4; i++) { await shot(); await wait(500) } }],
  'screen-create': ['human', 'First start', 0, async (p, shot) => { const go = async n => { const x = p.getByRole('button', { name: n }).last(); await x.waitFor(); await x.click(); await wait(900) }; await go('Set up my habits'); await p.locator('.from button').first().click(); await go('Add habit'); await go('Continue'); if (await p.getByRole('button', { name: 'Skip for now' }).count()) await go('Skip for now'); await p.getByRole('heading', { name: 'Create your hero' }).waitFor(); await p.getByRole('radio', { name: /Relentless/ }).click(); await wait(4000); await shot() }],
  'screen-dungeon': ['elf', 'All three professions', 0, async (p, shot) => { await run(p); await p.locator('.bout').waitFor(); for (let i = 0; i < 22 && !await p.locator('.outcome').count(); i++) { await wait(300); await shot() } }],
  'screen-skill-tree': ['human', 'Everything maxed', 0, async (p, shot) => { await page(p, 'Ascension'); await p.getByRole('tab', { name: 'Skill tree' }).click(); await wait(900); await button(p, 'Further away').click(); await wait(700); await shot() }],
  'screen-calendar': ['human', 'Endgame', 0, async (p, shot) => { await p.locator('.tiles').getByRole('button', { name: /^Calendar/ }).click(); await wait(1500); await shot() }],
  'desktop-today': ['human', 'Endgame', 1021, async (p, shot) => { await wait(6000); await tick(p, 2); for (let i = 0; i < 8; i++) { await shot(); await wait(300) } }, true],
  'desktop-gear': ['orc', 'Everything maxed', 0, async (p, shot) => { await tab(p, /^Game/); await line(p, 'Gear'); await shot() }, true]
}
async function open(people, profile, wave, view, flags = 'none') {
  const c = await b.newContext({ ...view, serviceWorkers: 'block', locale: 'en-US' }), p = await c.newPage(); p.setDefaultTimeout(25000)
  p.on('pageerror', e => { bad++; console.log('error on the page:', e.message) }); await p.route(/api\.github\.com|supabase\.co|grafana\.net/, r => r.abort())
  await p.addInitScript(f => localStorage.setItem('streakbound-flags', f), flags)
  await p.goto(url + '?debug'); await p.getByRole('combobox', { name: 'People' }).selectOption(people); await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Load ' + profile, exact: true }).click()]); await wait(3000)
  // No other app's name in a picture, and a boss to fight where one is asked for.
  if (profile !== 'First start') { await p.evaluate(wave => new Promise(done => { const o = indexedDB.open('streakbound-lab'); o.onsuccess = () => { const t = o.result.transaction('kv', 'readwrite'), k = t.objectStore('kv'), q = k.get('state'); q.onsuccess = () => { const s = q.result; for (const h of s.habits) if (/Bend/.test(h.name)) h.name = 'Stretch'; if (wave) s.game.run = { wave, part: 0 }; k.put(s, 'state') }; t.oncomplete = done } }), wave); await p.reload(); await p.locator('nav').first().waitFor(); await wait(4000) }
  await p.addStyleTag({ content: '.lab-dock,.toasts,.care{display:none!important}' }); return p
}
const PHONE = { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }, DESK = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }

let bad = 0
if (arg('clip')) await clip(); else {
  const pen = async () => { const p = await b.newPage(); await p.goto(url + 'tools/press.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); return p }
  const save = (file, data) => writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'))
  const small = async (p, file) => { const [name, kind] = file.split('.'); save(`${out}/small/${name}.webp`, await p.evaluate(([d, w]) => window.small(d, w), [`data:image/${kind === 'jpg' ? 'jpeg' : kind};base64,${readFileSync(`${out}/${file}`, 'base64')}`, /^(key|desk)/.test(name) ? 1600 : 640])) }
  const jobs = [
    ...Object.entries(SCREENS).map(([name, [people, profile, wave, get, desk]]) => [name, async () => {
      if (take[name]) { copyFileSync(`${raw}/${name}-${take[name]}.jpg`, `${out}/${name}.jpg`); const q = await pen(); await small(q, `${name}.jpg`); await q.close(); return `take ${take[name]}` }
      const p = await open(people, profile, wave, desk ? DESK : PHONE); let n = 0
      try { await get(p, () => p.screenshot({ path: `${raw}/${name}-${++n}.jpg`, type: 'jpeg', quality: 94 })) } catch (e) { await p.screenshot({ path: `${raw}/${name}-failed.png` }).catch(() => {}); throw e } finally { await p.context().close() }
      copyFileSync(`${raw}/${name}-1.jpg`, `${out}/${name}.jpg`); const q = await pen(); await small(q, `${name}.jpg`); await q.close(); return `${n} takes`
    }]),
    ...Object.entries(ART).map(([name, o]) => [name, async () => { const p = await pen(); save(`${out}/${name}.jpg`, await p.evaluate(o => window.sceneArt(o), o)); await small(p, `${name}.jpg`); await p.close() }]),
    ...Object.entries(HEROES).map(([k, a]) => [`hero-${k}`, async () => { const p = await pen(); save(`${out}/hero-${k}.png`, await p.evaluate(a => window.heroPicture(...a), a)); await small(p, `hero-${k}.png`); await p.close() }]),
    ['logo', async () => { const p = await pen(); await small(p, 'logo.png'); await p.close() }], ['icon', async () => { copyFileSync('store/pictures/icon-512.png', `${out}/icon.png`); const p = await pen(); await small(p, 'icon.png'); await p.close() }]
  ].filter(([n]) => !only || only.includes(n))
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) { try { const more = await j[1](); console.log(`✓ ${j[0]}${more ? `, ${more}` : ''}`) } catch (e) { bad++; console.log(`✕ ${j[0]}: ${String(e).slice(0, 300)}`) } } }))
}
await b.close(); stop(bad ? 1 : 0)

/** Three scenes in a row, filmed one at a time so the picture stays smooth: a day of habits, a boss, a dungeon. */
async function clip() {
  const view = { viewport: { width: SIZE.width, height: SIZE.height }, deviceScaleFactor: SIZE.scale, hasTouch: true, isMobile: true }, parts = []
  for (const [i, [people, profile, wave, before, act]] of [
    ['human', 'Endgame', 1028, null, async p => { await wait(1500); await tick(p, 5); await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await wait(3500) }],
    ['orc', 'All three professions', 350, async p => { await tab(p, 'Game'); await wait(2500); await met(p) }, () => wait(9000)],
    ['elf', 'All three professions', 0, async p => { await run(p); await p.locator('.bout').waitFor() }, async p => { await p.locator('.outcome').waitFor({ timeout: 30000 }); await wait(1800) }]
  ].entries()) {
    const p = await open(people, profile, wave, view); await before?.(p); const reel = await film(p, `${raw}/reel-${i}`); await reel.take('', () => act(p)); const file = `${raw}/part-${i}.mp4`, r = await reel.cut(b, file); parts.push(file); console.log(`✓ part ${i + 1}, ${r.secs.toFixed(0)} seconds, ${r.fps[0].toFixed(0)} pictures a second`); await p.context().close()
  }
  const top = SIZE.bar * SIZE.scale, f = parts.map((_, i) => `[${i}:v]crop=iw:ih-${top}:0:${top}[v${i}];`).join('') + parts.map((_, i) => `[v${i}]`).join('') + `concat=n=${parts.length}[v]`
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...parts.flatMap(p => ['-i', p]), '-filter_complex', f, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/gameplay.mp4`], { encoding: 'utf8' })
  if (r.status) { bad++; console.log(r.stderr) } else console.log(`✓ ${out}/gameplay.mp4, ${(statSync(`${out}/gameplay.mp4`).size / 1e6).toFixed(1)} MB`); rmSync(`${raw}/reel-0`, { recursive: true, force: true })
}
