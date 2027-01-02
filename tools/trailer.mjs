/* The preview video for a store page, half a minute, upright (1080 x 1920) with sound: npm run trailer [-- --lang de-DE]
   It opens with the app itself (stores want real play in the first ten seconds), filmed from the last build (npm run build first), then shows two of the paintings and the banner.
   The captions are those of the pictures (store/captions.json). It writes out/trailer/<language>.mp4. Google Play takes a link to YouTube, the App Store a file that shows the app alone. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { arg, browser, serve, stop } from './run.mjs'
import { film, SIZE } from './film.mjs'
import { base, CAPTIONS, lettersOf, wordsOf } from './letters.mjs'
const tag = String(arg('lang') || 'en-US'), lang = base(tag), t = wordsOf(lang), dir = `out/trailer/${tag}`, wait = ms => new Promise(r => setTimeout(r, ms)), data = (f, kind = 'webp') => `data:image/${kind};base64,` + readFileSync(f, 'base64'); mkdirSync(dir, { recursive: true })
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a.map(String)], { encoding: 'utf8' }); if (r.status) { console.error(r.stderr); stop(1) } }
const starts = x => new RegExp('^' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), button = (p, n) => p.getByRole('button', { name: n }).first(), game = p => p.locator('nav').getByRole('button', { name: starts(t('Game')) }).first().click()

/** caption: which of the eight. secs: how much of the scene is kept, from its start. */
const SCENES = [
  { caption: 1, colors: ['#5fe3cf', '#8ff0df'], people: 'human', profile: 'Endgame', secs: 7.5, act: async p => { await wait(700); for (let i = 0; i < 4; i++) { await p.getByRole('checkbox', { checked: false }).first().click(); await wait(1100) } await wait(3000) } },
  { caption: 3, colors: ['#ffd45c', '#ffe08a'], people: 'orc', profile: 'Nothing opened yet', secs: 7.5, before: async p => { await button(p, starts(t('Open {n} chest|Open {n} chests').split('|').at(-1).split('{n}')[0])).click(); await wait(1500) }, act: async p => { const next = new RegExp([t('Open next ({n})').split('{n}')[0], t('Open the chest')].map(x => starts(x).source).join('|')); for (let i = 0; i < 3; i++) { await button(p, next).click(); await p.locator('.trove.at-done').waitFor(); await wait(i ? 900 : 700) } await wait(1500) } },
  { caption: 7, colors: ['#ff9a4a', '#ffb56b'], people: 'elf', profile: 'All three professions', secs: 8, before: async p => {
    const lab = p.getByRole('dialog', { name: 'Test lab' }); await p.locator('.lab-dock').dispatchEvent('click'); await lab.getByRole('radio', { name: 'Hero' }).click(); await lab.getByRole('button', { name: '20 keys' }).click(); await p.keyboard.press('Escape'); await lab.waitFor({ state: 'detached' })
    await game(p); await wait(1200); await p.locator('.gtiles').getByRole('button', { name: starts(t('Dungeons')) }).first().click(); await wait(1800); await p.keyboard.press('Escape'); await wait(400); await p.locator('.doors .pbtn:enabled').last().click()
    for (let i = 1; i <= 3; i++) { await p.locator('.delve').getByText(t('Room {n} of {max}').replace('{n}', i).replace('{max}', 3)).waitFor(); await wait(500); await p.locator('.delve .offer').first().click() } await p.locator('.bout').waitFor()
  }, act: () => wait(8500) }
]
const STILLS = [[5, 'sides', 2], [6, 'pets', 2]], END = 3

const url = await serve('preview'), b = await browser(), W = 1080, H = 1920, parts = []; let bad = 0
const pen = async () => { const p = await b.newPage({ viewport: { width: W, height: H } }); await p.setContent(readFileSync('tools/caption.html', 'utf8')); await p.evaluate(async l => { for (const [i, d] of l.entries()) { const f = new FontFace('T' + i, `url(${d})`); await f.load(); document.fonts.add(f) } }, lettersOf(lang).map(f => 'data:font/woff2;base64,' + readFileSync(f, 'base64'))); return p }, font = lettersOf(lang).map((_, i) => 'T' + i).join(',') + ',sans-serif'
const silent = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'], code = secs => ['-t', secs, '-r', 30, '-c:v', 'libx264', '-preset', 'medium', '-crf', 19, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', 48000, '-b:a', '160k']
for (const [i, s] of SCENES.entries()) {
  const c = await b.newContext({ viewport: { width: SIZE.width, height: SIZE.height }, deviceScaleFactor: SIZE.scale, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: tag }), p = await c.newPage(); p.setDefaultTimeout(25000); p.on('pageerror', e => { bad++; console.log('error on the page:', e.message) })
  await p.route(/api\.github\.com|supabase\.co|grafana\.net/, r => r.abort()); await p.addInitScript(l => { localStorage.setItem('streakbound-flags', 'none'); localStorage.setItem('streakbound-lang', l) }, lang)
  const reel = await film(p, `${dir}/reel-${i}`); await p.goto(url + '?debug'); await p.getByRole('combobox', { name: 'People' }).selectOption(s.people); await Promise.all([p.waitForEvent('load'), button(p, 'Load ' + s.profile).click()]); await wait(6000)
  await p.addStyleTag({ content: '.lab-dock,.toasts,.care{display:none!important}' }); await s.before?.(p); await reel.take('', () => s.act(p)); const r = await reel.cut(b, `${dir}/reel-${i}.mp4`); await c.close()
  // The card of the pictures, and the film in its window.
  const q = await pen(), gap = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="786" height="1330"/>').toString('base64'); await q.evaluate(o => window.show(o), { words: CAPTIONS[tag][s.caption - 1], as: '', font, colors: s.colors, screen: 'data:image/svg+xml;base64,' + gap }); await q.screenshot({ path: `${dir}/card-${i}.png` })
  const box = await q.evaluate(() => { const r = document.querySelector('.card img').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(n => Math.round(n / 2) * 2) }); await q.setContent(`<style>*{margin:0}body{background:#000}i{display:block;width:${box[2]}px;height:${box[3]}px;background:#fff;border-radius:38px}</style><i></i>`); await q.screenshot({ path: `${dir}/window.png`, clip: { x: 0, y: 0, width: box[2], height: box[3] } }); await q.close()
  ff('-loop', 1, '-i', `${dir}/card-${i}.png`, '-i', `${dir}/reel-${i}.mp4`, '-loop', 1, '-i', `${dir}/window.png`, '-filter_complex', `[1:v]crop=786:1330:0:${SIZE.bar * SIZE.scale},scale=${box[2]}:${box[3]}[a];[2:v]format=gray[m];[a][m]alphamerge[w];[0:v][w]overlay=${box[0]}:${box[1]}:shortest=1[v]`, '-map', '[v]', '-map', '1:a', ...code(s.secs), `${dir}/part-${i}.mp4`)
  parts.push(`part-${i}.mp4`); console.log(`✓ ${CAPTIONS[tag][s.caption - 1].join(' ')}, ${r.fps[0].toFixed(0)} pictures a second`)
}
for (const [n, art, secs] of STILLS) { const q = await pen(); await q.evaluate(o => window.show(o), { words: CAPTIONS[tag][n - 1], as: '', font, art: data(`store/art/${art}.webp`), drop: art === 'sides' ? 2 : 0 }); await q.screenshot({ path: `${dir}/still-${n}.png` }); await q.close(); ff('-loop', 1, '-i', `${dir}/still-${n}.png`, ...silent, '-vf', `scale=2160:-1,zoompan=z='1+.03*on/${secs * 30}':x='iw/2-iw/zoom/2':y=0:d=1:s=${W}x${H}:fps=30`, ...code(secs), `${dir}/part-s${n}.mp4`); parts.push(`part-s${n}.mp4`) }
// The end: the first painting, and the logo in place of a caption.
{ const q = await pen(); await q.evaluate(o => window.show(o), { words: ['', ''], as: '', font, art: data('store/art/power.webp') }); await q.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); i.style.cssText = 'position:absolute;z-index:9;left:10%;top:40px;width:80%'; document.querySelector('.shot').append(i) }, data('press/logo.png', 'png')); await q.screenshot({ path: `${dir}/end.png` }); ff('-loop', 1, '-i', `${dir}/end.png`, ...silent, ...code(END), `${dir}/part-end.mp4`); parts.push('part-end.mp4') }
writeFileSync(`${dir}/all.txt`, parts.map(p => `file '${p}'`).join('\n')); ff('-f', 'concat', '-safe', 0, '-i', `${dir}/all.txt`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', `out/trailer/${tag}.mp4`)
console.log(`✓ out/trailer/${tag}.mp4`); await b.close(); stop(bad ? 1 : 0)
