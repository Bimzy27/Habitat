/* The eight pictures for Google Play and the header: npm run store [-- --only 4,7] [-- --lang all | --lang de-DE,ja-JP] [-- --save] [-- --iphone, in the sizes the App Store asks for] [-- --out folder]
   1, 2, 3, 5 and 6 are paintings of our own heroes, bosses and pets (store/art). 4, 7 and 8 show the app itself with somebody of ours in front of it, taken from the last build (npm run build first), in the language of the picture.
   The captions are in store/captions.json. What moves is taken several times (raw/<language>) and one take is used. Another one: --take 7=5
   Without --lang it is English. --save puts the English ones where the repo keeps them (store/pictures, store/apple/pictures), the other languages stay in the folder out: together they are too heavy for the repo.
   --png writes each one a second time as PNG without transparency, for a tool that takes no JPEG: out/store/<language>/png. */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'
import { base, CAPTIONS, lettersOf, wordsOf } from './letters.mjs'
const iphone = !!arg('iphone'), out = arg('out') || (iphone ? 'out/store/iphone' : 'out/store'), only = arg('only') ? String(arg('only')).split(',').map(Number) : null, take = Object.fromEntries(String(arg('take') || '').split(',').filter(Boolean).map(x => x.split('=')))
const langs = arg('lang') === 'all' ? Object.keys(CAPTIONS) : String(arg('lang') || 'en-US').split(',')
const wait = ms => new Promise(r => setTimeout(r, ms)), DAY = 86400000, data = (file, kind = 'webp') => `data:image/${kind};base64,` + readFileSync(file, 'base64')

// ---- in the app
const button = (p, name) => p.getByRole('button', { name }).first(), starts = x => new RegExp('^' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
const page = async (p, t, name) => { await p.locator('nav').getByRole('button', { name: starts(t('Game')) }).first().click(); await wait(1200); await p.locator('.gtiles').getByRole('button', { name: starts(t(name)) }).first().click(); await p.locator('.page').waitFor(); await wait(1800); await p.keyboard.press('Escape'); await wait(400) }
/** A day on which the boss of the week comes from this realm. Weeks are counted as in rules/dungeon.ts. */
const weekOf = realm => { const monday = 4 * DAY, n = Math.floor((Date.now() - monday) / DAY / 7), ahead = (realm - n % 7 + 7) % 7; return monday + (n + ahead) * 7 * DAY + 2.5 * DAY }
/** The 27th of this month or the one before, so that the calendar is full. */
const fullMonth = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() - (d.getDate() < 27 ? 1 : 0), 27, 12).getTime() }
/** art: a painting. Or the app: people and profile of the test lab, the colours behind it, who stands in front, the day it is, and how to get to the picture, cut off below a height. */
const SHOTS = [
  { art: 'power' }, { art: 'boss', drop: 3.5 }, { art: 'legend', drop: 3 },
  { people: 'human', profile: 'Endgame', colors: ['#5fe3cf', '#8ff0df'], who: ['orc', 47, 52, -7], day: fullMonth, get: async (p, t, shot) => { const todo = p.getByRole('checkbox', { checked: false }); for (const i of [0, 1]) { await todo.nth(i).click(); await wait(700) } await wait(6000) /* Undo is gone */; await p.evaluate(() => { const l = document.querySelector('[role=checkbox]').closest('section'); scrollTo(0, l.getBoundingClientRect().top + scrollY - 76) }); await wait(1200); const last = await p.getByRole('checkbox').last().boundingBox(); await shot(last.y + last.height + 14) } },
  { art: 'sides', drop: 2 }, { art: 'pets' },
  { people: 'human', profile: 'All three professions', colors: ['#ff9a4a', '#ffb56b'], who: ['duel', 99, 0, 0], pick: 2, day: () => weekOf(2), get: async (p, t, shot) => {
    const lab = p.getByRole('dialog', { name: 'Test lab' }); await p.locator('.lab-dock').dispatchEvent('click'); await lab.getByRole('radio', { name: 'Hero' }).click(); await lab.getByRole('button', { name: '20 keys' }).click(); await p.keyboard.press('Escape'); await lab.waitFor({ state: 'detached' })
    await page(p, t, 'Dungeons'); await p.locator('.doors .pbtn:enabled').last().click(); for (let i = 1; i <= 3; i++) { await p.locator('.delve').getByText(t('Room {n} of {max}').replace('{n}', i).replace('{max}', 3)).waitFor(); await wait(500); await p.locator('.delve .offer').first().click() }
    await p.locator('.bout').waitFor(); for (let i = 0; i < 24 && !await p.locator('.outcome').count(); i++) { await wait(300); await shot(392) } } },
  { people: 'human', profile: 'Endgame', colors: ['#ffd45c', '#ffe08a'], who: ['mouse', 46, 51, -1], day: fullMonth, get: async (p, t, shot) => { await p.locator('.tiles').getByRole('button', { name: starts(t('Calendar')) }).first().click(); await wait(1500); await shot(478) } }
]
const url = await serve('preview'), b = await browser(); let bad = 0
/** One screen of the app, as many takes as it makes. Returns how many there are. */
async function screen(n, shot, lang, folder) {
  const t = wordsOf(lang); let taken = 0
  const c = await b.newContext({ viewport: { width: 372, height: 700 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: lang === 'en' ? 'en-US' : lang }), p = await c.newPage(); p.setDefaultTimeout(25000)
  p.on('pageerror', e => { bad++; console.log('error on the page:', e.message) }); await p.route(/api\.github\.com|supabase\.co|grafana\.net/, r => r.abort())
  // Nothing that waits behind a flag, such as the store, belongs in a picture for the store page.
  await p.addInitScript(([ahead, lang]) => { localStorage.setItem('streakbound-flags', 'none'); localStorage.setItem('streakbound-calm', '1'); localStorage.setItem('streakbound-lang', lang); const D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + ahead) } static now() { return D.now() + ahead } } }, [shot.day() - Date.now(), lang])
  try {
    await p.goto(url + '?debug'); await p.getByRole('combobox', { name: 'People' }).selectOption(shot.people); await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Load ' + shot.profile, exact: true }).click()]); await wait(4500)
    await p.addStyleTag({ content: '.lab-dock,.toasts,.care{display:none!important}' }); await shot.get(p, t, height => p.screenshot({ path: `${folder}/${n}-${++taken}.png`, clip: { x: 0, y: 0, width: 372, height } }))
  } catch (e) { bad++; console.log(`✕ ${lang} ${n}: ${String(e).slice(0, 400)}`); await p.screenshot({ path: `${folder}/${n}-failed.png` }).catch(() => {}); taken = 0 } finally { await c.close() }
  return taken
}
/** The page that puts a picture together. The finished app does not carry it, so it is read from here. */
async function pen(size) { const p = await b.newPage({ viewport: size }); p.on('pageerror', e => { bad++; console.log('error in the picture:', e.message) }); await p.setContent(readFileSync('tools/caption.html', 'utf8')); return p }

const jobs = langs.flatMap(tag => SHOTS.map((shot, i) => [tag, i + 1, shot])).filter(([, n]) => !only || only.includes(n)), SIZE = iphone ? { width: 1320, height: 2868 } : { width: 1080, height: 1920 }
await Promise.all([0, 1, 2].map(async () => {
  for (let j; (j = jobs.shift());) {
    const [tag, n, shot] = j, lang = base(tag), dir = `${out}/${tag}`, folder = `${out}/raw/${tag}`, words = CAPTIONS[tag][n - 1]; mkdirSync(folder, { recursive: true }); mkdirSync(dir, { recursive: true })
    const taken = shot.art || take[n] ? 1 : await screen(n, shot, lang, folder); if (!taken) continue
    const p = await pen(SIZE); await p.evaluate(async l => { for (const [i, d] of l.entries()) { const f = new FontFace('T' + i, `url(${d})`); await f.load(); document.fonts.add(f) } }, lettersOf(lang).map(f => 'data:font/woff2;base64,' + readFileSync(f, 'base64')))
    const size = await p.evaluate(o => window.show(o), { words, as: iphone ? 'iphone' : '', font: lettersOf(lang).map((_, i) => 'T' + i).join(',') + ',sans-serif', ...shot.art ? { art: data(`store/art/${shot.art}.webp`), drop: shot.drop } : { screen: data(`${folder}/${n}-${take[n] ?? Math.min(shot.pick ?? 1, taken)}.png`, 'png'), colors: shot.colors, who: shot.who && [data(`store/art/${shot.who[0]}.webp`), ...shot.who.slice(1)] } })
    const file = `${dir}/screenshot-${n}.jpg`; await p.screenshot({ path: file, quality: 92 }); if (arg('png')) { mkdirSync(`${dir}/png`, { recursive: true }); await p.screenshot({ path: `${dir}/png/screenshot-${n}.png` }) } const light = await p.evaluate(s => window.light(s), data(file, 'jpeg'))
    // The App Store wants the middle size and takes the large one beside it: the same picture, a little smaller.
    if (iphone) { mkdirSync(`${dir}/medium`, { recursive: true }); await p.setViewportSize({ width: 1206, height: 2622 }); await p.setContent(`<body style="margin:0"><img style="display:block;width:1206px;height:2622px" src="${data(file, 'jpeg')}">`); await p.evaluate(() => document.images[0].decode()); await p.screenshot({ path: `${dir}/medium/screenshot-${n}.jpg`, quality: 92 }) }
    if (arg('save') && tag === 'en-US') copyFileSync(iphone ? `${dir}/medium/screenshot-${n}.jpg` : file, iphone ? `store/apple/pictures/screenshot-${n}.jpg` : `store/pictures/screenshot-${n}.jpg`)
    await p.close(); console.log(`✓ ${tag} ${n} ${words.join(' ')} · letters ${size} px, light ${Math.round(light)}${light < 35 ? ' LOOK: darker than the pictures beside it' : ''}${taken > 1 ? ` · ${taken} takes` : ''}`)
  }
}))
// The header in Google Play, and the picture beside a shared link (og:image in index.html).
if (!iphone && !only) for (const [name, kind, size, logo, keep] of [['banner', 'png', [1024, 500], [484, 8, 350], 'store/pictures/banner.png'], ['share', 'jpeg', [1200, 630], [566, 22, 410], 'public/share.jpg']]) {
  const p = await pen({ width: size[0], height: size[1] }), file = `${out}/${name}.${kind === 'png' ? 'png' : 'jpg'}`; writeFileSync(file, Buffer.from((await p.evaluate(a => window.banner(...a), [data('store/art/banner.webp'), data('press/logo.png', 'png'), size, logo, kind])).split(',')[1], 'base64'))
  if (arg('save')) copyFileSync(file, keep); await p.close(); console.log('✓ ' + name)
}
await b.close(); stop(bad ? 1 : 0)
