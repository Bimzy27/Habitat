/* Quick walks through the built app in a real browser. Each fails on a script error, a screen that never shows up, anything that runs off
   the phone, text cut off in a button and a fight that stands still. Pictures go to shots/, so look at the ones you changed.
     npm run smoke                 a new player, about 30 s
     npm run smoke -- --walk old   a hero saved by version 1.5, with everything open
     npm run smoke -- --walk ranks   the leaderboard and profiles, with a pretend account service
     npm run smoke -- --walk android   the web side of the home screen widget, on a pretend phone
     npm run smoke -- --walk speed   how busy the page is during a fight
     npm run smoke:all             all of them at once, about a minute. Every release has to pass this
     npm run smoke -- --wide       on a desktop      --narrow  on a small phone      --still  with reduced motion
     npm run smoke -- --dev        straight from the source, without a build */
import { readFileSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'
import { BUDGET } from '../src/widget/budget.js'

const wide = arg('wide'), walk = arg('walk') || 'new', url = await serve(arg('dev') ? 'dev' : 'preview'), b = await browser(), page = await b.newPage({ viewport: wide ? { width: 1200, height: 860 } : { width: arg('narrow') ? 360 : 393, height: arg('narrow') ? 640 : 852 }, deviceScaleFactor: wide ? 1 : 2, hasTouch: !wide, isMobile: !wide, serviceWorkers: 'block', reducedMotion: arg('still') ? 'reduce' : 'no-preference' })
const bad = [], t0 = Date.now(), log = s => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${s}`), check = (ok, says) => { if (!ok) bad.push(says) }
page.on('pageerror', e => bad.push('Script error: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) bad.push('Console: ' + m.text().slice(0, 300)) }); page.setDefaultTimeout(8000); await page.route(/api\.github\.com|supabase\.co/, r => r.abort())
const button = (name, o = {}) => page.getByRole('button', { name, ...o }).first(), pause = ms => page.waitForTimeout(ms), close = () => page.keyboard.press('Escape').then(() => pause(350)), tab = n => page.locator('nav').getByRole('button', { name: n }).click()
async function look(name, fullPage = false) {
  const [over, cut] = await page.evaluate(() => {
    const w = innerWidth, clipped = e => { for (let p = e.parentElement; p && p.tagName !== 'MAIN' && p.tagName !== 'DIALOG'; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false }, name = e => (e.innerText || e.className || e.tagName).toString().replace(/\s+/g, ' ').slice(0, 40)
    return [[...document.querySelectorAll('main *, dialog *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 2 || r.left < -2) && !e.closest('svg, canvas') && getComputedStyle(e).position !== 'fixed' && !clipped(e) }),
      [...document.querySelectorAll('button:not(.talents button, .np)')].filter(e => { const r = e.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(e); const b = t.getBoundingClientRect(); return r.width && e.innerText?.trim() && (b.width > r.width + 2 || b.height > r.height + 8) })].map(l => l.slice(0, 3).map(name))
  })
  check(!over.length, `${name}: runs off the screen (${over.join(', ')})`); check(!cut.length, `${name}: text cut off in a button (${cut.join(', ')})`); await page.screenshot({ path: `shots/${name}.png`, fullPage }); log(name)
}
/** How much of the fight changes in half a second. */
async function fighting(when) {
  if (arg('still')) return
  const grab = () => page.evaluate(() => { const c = document.querySelector('.stage canvas'), t = document.createElement('canvas'); t.width = 40; t.height = 30; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 40, 30); return [...g.getImageData(0, 0, 40, 30).data] }), x = await grab(); await pause(500); const y = await grab(); check(x.filter((v, i) => Math.abs(v - y[i]) > 24).length >= 20, `The fight does not move ${when}`)
}
/** Creates the hero, which everyone without one has to do before anything else. */
const create = async (side, people, weapon, as) => {
  await page.getByRole('heading', { name: 'Create your hero' }).waitFor(); if (as) { await pause(1200); await look(as, true) }
  const pick = name => page.getByRole('radio', { name }).click(); await pick(new RegExp(side)); await pick(people); if (weapon) await pick(weapon); if (as) { await pause(900); await look(`${as}-${people.toLowerCase().replace(' ', '')}`) }
  await button(/^Create an? /).click(); await pause(400); if (as) await look(`${as}-sure`); await button(/^Fight as an? /).click(); await page.locator('.app').waitFor()
}
const start = async (...who) => { await page.goto(url); await button('Continue').click(); await button('Skip for now').click(); await create(...(who.length ? who : ['Unbroken', 'Human', 'Vanguard'])); await page.getByText('Stretch with Bend').first().waitFor(); await pause(1500) }
/** Opens a feature of the game from its tile, takes a picture and goes back. */
const feature = async (name, then) => { await page.locator('.gtiles').getByRole('button', { name: new RegExp('^' + name) }).click(); await page.locator('.page').waitFor(); await pause(700); await then?.(); await button('Back').click(); await page.locator('.camp').waitFor() }, features = async (list, as = 'game') => { for (const t of list) await feature(t, () => look(`${as}-${t.toLowerCase()}`, true)) }
/** Taps something that explains itself, takes a picture and closes it again. */
const hint = async (name, as) => { await button(name).click(); await page.locator('.pop').waitFor(); await pause(300); await look(as); const out = await page.evaluate(() => { const r = document.querySelector('.pop').getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth }); check(!out, `${as}: the card is partly off the screen`); await close() }

const WALKS = {
  async new() {
    await start('Relentless', 'Goblin', 'Arcanist', 'create'); await look('today'); await fighting('at the start')
    await page.getByRole('checkbox', { name: 'Stretch with Bend' }).click(); await button(/Open 2 chests/).waitFor(); await pause(1600); await look('surge')
    await button(/Open 2 chests/).click(); await page.getByText('Ember Heart').waitFor(); await pause(700); await look('chest-boss'); await button(/Open next/).click(); await page.getByText('Moonlit Staff').waitFor(); await button(/Wear/).click(); await pause(300); await button('Done').click(); await pause(500)
    await hint(/^Stretch with Bend, gave/, 'hint-habit'); await tab('Game'); await page.getByText('Fed by your habits').waitFor(); await pause(1500); await look('game'); await fighting('in the game')
    for (const [n, as] of [[/^Level \d+, .* XP/, 'hint-level'], [/^Rested/, 'hint-rested'], [/^Next chest/, 'hint-chest'], [/^Level \d+, .* power/, 'hint-power'], [/opens at wave/, 'hint-locked']]) await hint(n, as)
    await button('How it works').click(); await pause(900); await look('how-it-works'); await close()
    await feature('Gear', async () => { await look('game-gear', true); await hint('Your hero is locked', 'hint-token'); await button(/^Main hand/).click(); await pause(500); await look('slot'); await page.locator('.fits button').first().click(); await pause(800); await look('item'); await close(); await close(); await button(/^Bag/).click(); await pause(500); await look('bag'); await close() })
    await features(['Talents', 'Trainer', 'Journey', 'Ranks', 'Stats']); await tab('Habits'); await pause(500); await look('today-done', true)
    for (const [t, as] of [[/^Food/, 'food'], [/^Body/, 'body'], [/^Calendar/, 'calendar'], [/^Trends/, 'trends']]) { await page.locator('.tiles').getByRole('button', { name: t }).click(); await pause(400); await look(as); await button('Back').click() }
    await button('Edit habits').click(); await pause(300); await look('habits'); await button('Drink water').click(); await button('Back').click(); await button('More, Drink water').click(); await pause(300); await look('today-count', true); for (const h of ['Drink water', 'Gym', 'Log my food']) await page.getByRole('checkbox', { name: h }).click(); await button(/4 of 4 habits done/).waitFor(); await pause(3500); await look('today-full'); await page.evaluate(() => scrollTo(0, 0)); await tab('Log'); await pause(400); await look('log'); await button('Exact').click(); await page.getByText('Check and save').waitFor(); await close(); await tab('Log'); await button('Weight').click(); await page.getByText('Save weight').waitFor(); await close(); await tab('Log'); await button('New habit').click(); await page.getByText('Add habit').waitFor(); await close()
    await tab('Habits'); await pause(1500); await fighting('after coming back')
  },
  async old() {
    await start()
    // A save as version 1.5 left it: 40 good days, realm sets half found, gold to spend, no side, no talents.
    await page.evaluate(async () => {
      const key = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }, db = await new Promise(r => { const o = indexedDB.open('habitat', 1); o.onsuccess = () => r(o.result) }), t = db.transaction('kv', 'readwrite'), s = t.objectStore('kv'), st = await new Promise(r => { const q = s.get('state'); q.onsuccess = () => r(q.result) }), days = {}, loot = {}
      for (const h of st.habits) h.created = key(41); for (let i = 1; i <= 40; i++) { st.logs[key(i)] = Object.fromEntries(st.habits.map(h => [h.id, h.target])); days[key(i)] = { e: 100, p: 600, k: { stretch: 40, gym: 30, food: 30 } } }
      ;['antler', 'bark', 'leaf', 'thorn'].forEach((x, i) => loot['b0-' + (i + 1)] = { items: [x], gold: 80, at: 1, relic: 'heart' }); ['runeblade', 'knight', 'lion', 'viking', 'crown', 'paladin', 'royal', 'seraph', 'storm', 'dawn'].forEach((x, i) => loot['chest-' + i] = { items: [x], gold: 60, at: 1 })
      const { rules: _r, race: _a, path: _p, talents: _t, ...old } = st.game; st.game = { ...old, start: key(40), gold: 40000, at: Date.now() - 6 * 3600e3, days, loot, worn: { weapon: 'dawn', head: 'crown', body: 'paladin', back: 'royal' }, forge: { dawn: 4 }, run: { wave: 640, part: 0 } }; s.put(st, 'state'); await new Promise(r => t.oncomplete = r)
    })
    await page.goto('about:blank'); await page.goto(url); await create('Unbroken', 'Dwarf'); await pause(2500); await look('old-today', true); await fighting('for an old save'); await tab('Game'); await pause(1500); await look('old-game', true); await hint(/^Level \d+, .* power/, 'old-power'); await button('Gear, ready').click(); await pause(900); const power = async () => +(await page.locator('.might strong').innerText()).replace(/,/g, '')
    const was = await power(); await look('old-gear', true); await button(/^Wear strongest/).click(); await pause(900); await button('Back').click(); await feature('Talents', async () => { await button('Spend all for me').click(); await pause(600); await look('old-talents', true) }); await page.locator('.gtiles').getByRole('button', { name: /^Gear/ }).click(); await pause(900); const now = await power(); log(`Power ${was} → ${now}`); check(now > was, 'Better gear and talents did not raise his power')
    await button(/^Change your hero, 2 tokens/).click(); await page.getByRole('radio', { name: /Relentless/ }).click(); await page.getByRole('radio', { name: 'Dark elf' }).click(); await pause(700); await look('change'); await button(/become a dark elf/).click(); await pause(700); check(await button(/^Change your hero, 1 token$/).count() === 1, 'The change did not cost a token'); await page.evaluate(() => scrollTo(0, 0)); await look('old-darkelf')
    await button(/^Main hand/).click(); await pause(500); await look('old-slot'); await page.locator('.fits button:not(.on)').first().click(); await pause(900); await look('old-item'); await button('Equip').click(); await pause(500); await close()
    await button('Back').click(); await feature('Stats', async () => { await page.getByRole('tab', { name: 'Defense' }).click(); await page.getByRole('button', { name: /^Dodge/ }).click(); await look('old-stats') }); await features(['Trainer', 'Relics', 'Professions', 'Feathers', 'Journey'], 'old'); await tab('Habits'); await pause(2500); await look('old-fight'); await fighting('as an ogre')
  },
  async ranks() {
    const ranks = async () => { await tab('Game'); await page.locator('.gtiles').getByRole('button', { name: /^Ranks/ }).click() }; await start('Relentless', 'Dark elf', 'Vanguard'); await ranks(); await page.getByText('Create account').waitFor(); await pause(300); await look('ranks-out')
    // A pretend account service with twelve other players, two of whom send rubbish.
    let me = null, asked = null, taken = 'Grommash', saved = 0
    const row = (name, race, style, power, streak, best, worn = {}) => ({ name, race, style, level: Math.round(Math.cbrt(power) / 2) + 1, power, wave: Math.round(Math.cbrt(power) * 14), streak, best, worn, joined: '2026-12-27T00:00:00Z', me: false }), renown = p => Math.round(100 * Math.cbrt(p.power / 100) * (1 + Math.min(100, p.streak) / 100)), side = p => ['orc', 'goblin', 'ogre'].includes(p.race) ? 'maw' : 'dawn'
    const others = [row('Grommash', 'orc', 'heavy', 48608, 41, 41, { weapon: 'dawn', head: 'antler', body: 'bark' }), row('Aelwyn', 'elf', 'bow', 39120, 63, 63, { weapon: 'bo-long', back: 'royal' }), row('Snikkit', 'goblin', 'staff', 22890, 18, 30, { weapon: 'st-moon' }), row('Borin_Stonearm', 'dwarf', 'shield', 21044, 22, 22, { weapon: 'knight', off: 'of-kite' }), row('Vesra', 'ogre', 'heavy', 9120, 9, 12), row('WWWWWWWWWWWWWWWW', 'human', 'swift', 1234567890, 365, 365), row('Lyra', 'elf', 'staff', 3010, 6, 6), row('Ragefist', 'orc', 'swift', 1200, 0, 4), row('Tinny', 'goblin', 'bow', 410, 3, 3), row('Osric', 'human', 'shield', 160, 1, 1), row('<img src=x onerror=alert(1)>', 'elf', 'bow', 5, 1, 1), { name: 'Odd', race: 'dragon', style: 7, level: -3, power: 'lots', wave: null, streak: {}, worn: { weapon: 'constructor', __proto__x: 'dawn', head: 'dawn' }, joined: 5 }]
    const board = ({ sort = 'renown', only_side: only = null }) => { const all = [...others, ...(me?.listed ? [me] : [])].map(p => ({ ...p, side: side(p), renown: renown(p) || 0 })), v = p => sort === 'power' ? +p.power || 0 : sort === 'streak' ? +p.streak || 0 : p.renown, rows = all.filter(p => !only || p.side === only).sort((a, b) => v(b) - v(a) || b.renown - a.renown).map((p, i) => ({ ...p, place: i + 1 })), tot = k => all.filter(p => p.side === k); return { rows, me: me && { ...me, side: side(me), renown: renown(me), place: rows.find(p => p.me)?.place ?? null }, sides: { dawn: { players: tot('dawn').length, renown: tot('dawn').reduce((a, p) => a + p.renown, 0) }, maw: { players: tot('maw').length, renown: tot('maw').reduce((a, p) => a + p.renown, 0) } } } }
    await page.route(/supabase\.co/, async r => {
      const u = r.request().url(), body = r.request().postDataJSON?.() ?? {}, ok = x => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(x) }), no = message => r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'P0001', message }) })
      if (r.request().method() === 'OPTIONS') return ok({}); if (u.includes('/leaderboard')) return ok(board(body)); if (u.includes('/records')) return ok([])
      if (u.includes('/claim_name')) { asked = body.hero; if (body.wanted === taken) return no('name_taken'); me = { ...body.hero, name: body.wanted, listed: me?.listed ?? true, me: true, joined: '2026-12-27T00:00:00Z' }; return ok(null) }
      if (u.includes('/save_player')) { saved++; me = { ...me, ...body.hero }; return ok(null) } if (u.includes('/show_player')) { me.listed = body.shown; return ok(null) } return ok(null)
    })
    await page.evaluate(() => { const enc = x => btoa(JSON.stringify(x)).replace(/=+$/, ''), exp = Math.floor(Date.now() / 1000) + 36000, id = '11111111-1111-1111-1111-111111111111'; localStorage.setItem('habitat-account', JSON.stringify({ access_token: `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub: id, exp, role: 'authenticated' })}.x`, refresh_token: 'x', token_type: 'bearer', expires_in: 36000, expires_at: exp, user: { id, email: 'player@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' } })) })
    await page.reload(); await pause(1200); await ranks(); await page.getByText('Take your place').waitFor(); await page.locator('.np').nth(5).waitFor(); await pause(1200); await look('ranks-new'); check(!(await page.locator('.np').allInnerTexts()).join().includes('<img'), 'A broken name was shown')
    await button('Choose your name').click(); const box = page.getByLabel('Username'); await box.fill('no spaces ok'); await button('Join the leaderboard').click(); await page.getByRole('alert').getByText(/3 to 16/).waitFor(); await box.fill(taken); await button('Join the leaderboard').click(); await page.getByRole('alert').getByText(/already has that name/).waitFor(); await look('ranks-name')
    await box.fill('Bimzy'); await button('Join the leaderboard').click(); await page.locator('.plates .np.me').waitFor(); check(JSON.stringify(Object.keys(asked).sort()) === '["best","ends","level","power","race","streak","style","wave","worn"]', 'More than the hero was sent: ' + Object.keys(asked)); await pause(600); await look('ranks', true)
    await page.locator('.sidepick').getByText('Relentless').click(); await page.waitForFunction(() => !document.querySelector('.np.dawn') && document.querySelectorAll('.np.maw').length > 5); await page.getByRole('radio', { name: 'Streak' }).click(); await pause(500); await look('ranks-maw'); await page.locator('.sidepick').getByText('Everyone').click(); await pause(400)
    await button(/Aelwyn/).click(); await pause(1100); await look('ranks-profile'); await close(); await button('Your profile').click(); await pause(1100); await look('ranks-mine'); await page.getByLabel('Show me on the leaderboard').click(); await page.getByText('You are hidden').waitFor(); check(await page.locator('.plates .np.me').count() === 0, 'Hidden, but still listed'); await page.getByLabel('Show me on the leaderboard').click(); await pause(500)
    await hint('Your hero is locked', 'ranks-locked'); await close()
    await tab('Habits'); await page.getByRole('checkbox', { name: 'Stretch with Bend' }).click(); await pause(1500); await page.reload(); await pause(800); await tab('Game'); await page.locator('.gtiles').getByRole('button', { name: /^Gear/ }).click(); await page.getByText('Bimzy, Dark elf').waitFor(); await look('ranks-hero'); for (let i = 0; i < 60 && me.streak !== 1; i++) await pause(250); check(me.streak === 1 && saved > 0, 'A kept habit never reached the leaderboard')
  },
  /** How busy the page is while the hero fights. The fight has a thread of its own, so taps and scrolling should have this one to themselves. */
  async speed() {
    await start(); await pause(4000); const c = await page.context().newCDPSession(page); await c.send('Performance.enable'); const read = async () => { const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return [m.TaskDuration, m.ScriptDuration, m.Timestamp] }
    await page.evaluate(() => { window.gaps = []; let t = performance.now(); const f = n => { window.gaps.push(n - t); t = n; requestAnimationFrame(f) }; requestAnimationFrame(f) })
    const a = await read(); await pause(10000); const z = await read(), secs = z[2] - a[2], busy = (z[0] - a[0]) / secs * 1000, script = (z[1] - a[1]) / secs * 1000, gaps = (await page.evaluate(() => window.gaps)).sort((x, y) => x - y); await fighting('while measuring')
    log(`the page is busy ${busy.toFixed(1)} ms of every second, ${script.toFixed(1)} of it scripts. Slowest of a hundred frames: ${gaps[gaps.length * .99 | 0].toFixed(0)} ms`); check(page.workers().length === 1, 'The fight does not run in a thread of its own'); check(script < 60, `The page spends ${script.toFixed(0)} ms of every second on scripts while nobody touches it. It should be under 60`)
  },
  async android() {
    await page.addInitScript({ content: readFileSync('tools/fake-android.js', 'utf8') }); await start(); const snap = () => page.evaluate(() => W.snap); check((await snap())?.days[0].habits.length === 3, 'The widget got no habits')
    await page.waitForFunction(() => W.scene, null, { timeout: 30000 }); const got = await page.evaluate(() => W.show()); await pause(300); await page.screenshot({ path: 'shots/widget.png' }); await page.evaluate(() => document.getElementById('w').remove())
    log(`widget pictures: ${got.cuts}, ${(got.pixels / 1e6).toFixed(2)} million pixels, ${Math.round(got.bytes / 1024)} KB`); check(got.steps.every(n => n > 5) && got.inside, 'The widget got no moving pictures, or they do not fit their map')
    for (const [k, most] of Object.entries(BUDGET)) check(got[k] <= most, `The widget is too heavy: ${got[k]} ${k}, at most ${most}`)
    const d = (await snap()).days[0], id = d.habits.find(h => h.name.startsWith('Stretch')).id; await page.evaluate(([id, d]) => { W.queue = [{ n: 'a1', id, d }]; wake() }, [id, d.d]); await button(/1 of 3 habits done/).waitFor(); log('a tick on the widget reached the app')
    await page.evaluate(() => { W.open = { what: 'voice', with: 'two eggs on toast' }; wake() }); await page.getByRole('dialog').waitFor(); await page.getByText('Check and save').waitFor(); await pause(500); check(await page.getByRole('dialog').locator('input').first().inputValue() === 'Egg', 'Spoken food did not arrive'); await look('widget-voice')
  }
}
try { await WALKS[walk]() } catch (e) { bad.push(String(e.message).split('\n').slice(0, 4).join(' ')); await page.screenshot({ path: 'shots/failed.png' }) }
await b.close(); if (bad.length) { console.error('\nProblems:\n- ' + [...new Set(bad)].join('\n- ')); stop(1) } log(`All good (${walk})`); stop(0)
