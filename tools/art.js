/* The page behind `npm run art`. Draws straight from the source, so a changed drawing can be seen without playing up to it. */
import '@fontsource/lilita-one'
import { Fight } from '/src/game/art/fight.js'
import { ICONS } from '/src/game/art/icons.js'
import { TOKENS } from '/src/game/art/tokens.js'
import { ITEMS } from '/src/game/rules/items.ts'

document.body.style.cssText = 'margin:0;background:#8fa3b8;display:flex;flex-wrap:wrap;gap:6px'
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.append(c); return c }
const RACES = [undefined, 'dwarf', 'elf', 'orc', 'goblin', 'ogre'], SET = n => Object.fromEntries(ITEMS.filter(i => i.realm === n).map(i => [i.slot === 'ring' ? 'ring1' : i.slot === 'trinket' ? 'trinket1' : i.slot, i.id])), FIRST = [{ weapon: 'runeblade' }, { weapon: 'knight', off: 'of-kite' }, { weapon: 'bo-elm' }, { weapon: 'st-moon' }]
const has = id => ITEMS.some(i => i.id === id), arms = [FIRST[0], FIRST[1], ...['Bow', 'Staff', 'Dagger'].map(t => ({ weapon: ITEMS.find(i => i.type === t && i.slot === 'weapon' && i.realm === undefined)?.id }))].filter(x => has(x.weapon))
function stand(race, gear, realm = 0) {
  const c = mk(330, 330), f = new Fight(c, { tier: 1, realm, fixed: 1, app: true, race, gear }), w = f.way; f.E = []; f.P = []; f.word = null; f.shot = [1.45, -6, -66]; f.c = { ...f.c, sw: w === 'bow' ? .1 : w === 'staff' ? -1.32 : -2.3, re: w === 'bow' ? 17 : w === 'staff' ? 15 : 9 }
  for (let i = 0; i < 90; i++) f.idle(1 / 60); f.blink = 1; f.draw()
}
function battle(race, gear, realm, boss, steps = 70) {
  const c = mk(500, 420), f = new Fight(c, { fixed: 1, app: true, tier: 1, realm, gear, race, might: 200, moves: ['Woodcutter', 'Whirlwind', 'Skyfall'] }); f.sheet = { miss: .05, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34 }
  f.stage = { wave: 1, part: .4, boss }; f.E = []; f.wave = realm; f.spawn(f.hx + 170); for (let i = 0; i < steps; i++) f.step(1 / 60); f.word = null; f.card = 0; f.draw()
}
const SHOWS = {
  /** Every race, bare and in a full set. */
  heroes: () => { for (const r of RACES) stand(r, {}); RACES.forEach((r, i) => stand(r, SET(i))) },
  /** Every way to fight. */
  styles: () => { for (const a of arms) for (const r of ['elf', 'orc', undefined]) stand(r, a) },
  /** Every item as its icon. */
  items: () => { const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const i of ITEMS) f.icon(mk(104, 104), i.id) },
  /** The pictures for habits and tabs. `npm run art -- tokens --save tab-hero` writes that one to src/assets/icons. */
  tokens: () => { for (const k in TOKENS) ICONS['t-' + k] = TOKENS[k]; const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const k in TOKENS) { const c = mk(144, 144); c.id = k; f.icon(c, 't-' + k, .965) } },
  /** Every realm in the middle of a fight, then its boss. */
  fights: () => { for (let r = 0; r < 7; r++) { battle(RACES[r % 6], { ...SET(r), ...arms[r % arms.length] }, r, false); battle(RACES[(r + 3) % 6], arms[(r + 2) % arms.length], r, true) } }
}
await document.fonts.load('20px "Lilita One"')
SHOWS[new URLSearchParams(location.search).get('show') || 'heroes'](); document.title = 'ready'
