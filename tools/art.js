/* The page behind `npm run art`. Draws straight from the source, so a changed drawing can be seen without playing up to it. */
import '@fontsource/lilita-one'
import { Fight } from '/src/game/art/fight.js'
import { REEL } from '/src/game/art/reel.js'
import { ICONS } from '/src/game/art/icons.js'
import { TOKENS } from '/src/game/art/tokens.js'
import { Trove } from '/src/game/ui/trove.ts'
import { layers } from '/src/game/ui/chest.ts'
import { GOODS } from '/src/game/art/trades.js'
import { ITEMS, STARTER } from '/src/game/rules/items.ts'

document.body.style.cssText = 'margin:0;background:#8fa3b8;display:flex;flex-wrap:wrap;gap:6px'
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.append(c); return c }
const RACES = [undefined, 'dwarf', 'elf', 'orc', 'goblin', 'ogre'], SET = n => Object.fromEntries(ITEMS.filter(i => i.realm === n).map(i => [i.slot === 'ring' ? 'ring1' : i.slot === 'trinket' ? 'trinket1' : i.slot, i.id])), FIRST = [{ weapon: 'runeblade' }, { weapon: 'knight', off: 'of-kite' }, { weapon: 'bo-long' }, { weapon: 'st-moon' }]
const has = id => ITEMS.some(i => i.id === id), arms = [FIRST[0], FIRST[1], ...['Bow', 'Staff', 'Dagger'].map(t => ({ weapon: ITEMS.find(i => i.type === t && i.slot === 'weapon' && i.realm === undefined)?.id }))].filter(x => has(x.weapon))
function stand(race, gear, realm = 0) {
  const c = mk(330, 330), f = new Fight(c, { tier: 1, realm, fixed: 1, app: true, race, gear }), w = f.way; f.E = []; f.P = []; f.word = null; f.shot = [1.45, -6, -66]; f.c = { ...f.c, sw: w === 'bow' ? .1 : w === 'staff' ? -1.32 : -2.3, re: w === 'bow' ? 17 : w === 'staff' ? 15 : 9 }
  for (let i = 0; i < 90; i++) f.idle(1 / 60); f.blink = 1; f.draw()
}
function battle(race, gear, realm, boss, steps = 70) {
  const c = mk(500, 420), f = new Fight(c, { fixed: 1, app: true, tier: 1, realm, gear, race, might: 200, moves: ['Woodcutter', 'Whirlwind', 'Skyfall'] }); f.sheet = { miss: .05, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34 }
  f.stage = { wave: 1, part: .4, boss }; f.E = []; f.wave = realm; f.spawn(f.hx + 170); for (let i = 0; i < steps; i++) f.step(1 / 60); f.word = null; f.card = 0; f.draw()
}
const FOES = ['wolf', 'spider', 'skeleton', 'elemental', 'bat', 'ghost', 'golem', 'scout', 'warrior', 'caster'].map(k => [k]).concat(['golem', 'elemental', 'treant', 'demon', 'dragon'].map(k => [k, true]))
const SHOWS = {
  /** Every race, bare and in a full set. */
  heroes: () => { for (const r of RACES) stand(r, {}); RACES.forEach((r, i) => stand(r, SET(i))) },
  /** From the first day to the last: rags, one outfit for each quality, then the last realms. */
  progress: () => {
    const SLOT = ['weapon', 'head', 'shoulder', 'body', 'back', 'wrist', 'hands', 'waist', 'legs', 'feet'], of = q => Object.fromEntries(SLOT.map(s => [s, (ITEMS.find(i => i.slot === s && i.rarity === q && i.realm === undefined) || ITEMS.find(i => i.slot === s && i.rarity === q))?.id]).filter(x => x[1]))
    for (const r of ['human', 'orc', 'elf']) { stand(r, STARTER); for (const q of ['common', 'uncommon', 'rare', 'epic', 'legendary']) stand(r, of(q)) }
    battle('human', STARTER, 0, false); battle('human', of('uncommon'), 1, false); battle('human', of('epic'), 4, false); battle('human', SET(6), 6, false)
  },
  /** Every way to fight. */
  styles: () => { for (const a of arms) for (const r of ['elf', 'orc', undefined]) stand(r, a) },
  /** Every item as its icon. */
  items: () => { const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const i of ITEMS) f.icon(mk(104, 104), i.id) },
  /** Goods, tools, buildings, dishes and keepsakes of the professions. */
  trades: () => { const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const k in GOODS) { const c = mk(120, 120); f.icon(c, k) } },
  /** The pictures for habits and tabs. `npm run art -- tokens --save tab-hero` writes that one to src/assets/icons. */
  tokens: () => { for (const k in TOKENS) ICONS['t-' + k] = TOKENS[k]; const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const k in TOKENS) { const c = mk(144, 144); c.id = k; f.icon(c, 't-' + k, .965) } },
  /** Every monster and soldier, with the room it is drawn in. Fails when one sticks out of it, or reaches further than its outline says, because its picture is cut out along that. */
  foes: () => {
    const cut = [], L = 260, U = 330, { add, draw } = REEL
    for (const race of ['human', 'orc']) for (const [k, boss] of FOES) {
      if (race === 'orc' && !['scout', 'warrior', 'caster'].includes(k)) continue
      const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true, race }), e = { id: 1, k, boss, s: 1, sq: 0, hit: 0, z: 0, hp: 1 }, c = mk(L * 2, U + 30), g = c.getContext('2d', { willReadFrequently: true }); let box, far = [0, 0, 0, 0]
      f.budget = 1e9; REEL.clear(); REEL.add = (_key, s) => s; REEL.draw = (f, _k, b, fn) => { box = b; const was = f.g; f.g = g; g.setTransform(1, 0, 0, 1, L, U); f.mark = [1e9, 1e9, -1e9, -1e9]; fn(); far = f.mark.map((v, i) => (i < 2 ? Math.min : Math.max)(far[i], v - (i % 2 ? U : L))); f.g = was; f.mark = null; return { c: g.canvas, x: 0, y: 0, w: 1, h: 1 } }
      for (let realm = 0; realm < 7; realm++) for (let i = 0; i < 16; i++) { f.realm = realm; e.age = i * .19; e.from = 0; e.x = f.hx + (i % 2 ? 40 : 200); f.foe(e) }
      const { data } = g.getImageData(0, 0, c.width, c.height); let l = L, r = -L, u = 0
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 160) { l = Math.min(l, x - L); r = Math.max(r, x - L); u = Math.min(u, y - U) }
      const out = l < Math.max(box[0], far[0] - 5) || r >= Math.min(box[0] + box[2], far[2] + 5) || u < Math.max(box[1], far[1] - 5); g.setTransform(1, 0, 0, 1, L, U); g.strokeStyle = out ? 'red' : '#fff'; g.strokeRect(...box)
      if (out) cut.push(`${k}${boss ? ' as a boss' : ''} against a ${race} reaches from ${l} to ${r} and up to ${u}, room ${box}, noted ${far.map(Math.round)}`)
    }
    Object.assign(REEL, { add, draw }); if (cut.length) throw Error('cut off\n' + cut.join('\n'))
  },
  /** A chest opening, moment by moment: a plain one, a rare one from a streak and a legend from a boss. */
  chests: async () => {
    document.body.style.background = '#0d1330'; const C = ['#e8ebf2', '#52e05c', '#5fa8ff', '#c98aff', '#ff9a3c']
    for (const [grade, rank] of [['chest', 0], ['streak', 2], ['boss', 4]]) {
      await layers(grade); const { requestAnimationFrame: raf } = window; window.requestAnimationFrame = () => 0; const cv = document.createElement('canvas'), t = new Trove(cv, false); window.requestAnimationFrame = raf
      t.place(245, 520, 122, 440, 180); t.drop(grade); await layers(grade); let at = 0; const to = s => { for (; at < s; at += 1 / 60) t.move(1 / 60); t.draw(); const c = mk(245, 520); c.getContext('2d').drawImage(cv, 0, 0, 245, 520) }
      to(.3); to(.7); t.charge(C.slice(0, rank + 1)); const full = (rank + 1) * .34; to(.7 + full * .5); to(.7 + full); t.burst(C[rank], rank); for (const s of [.1, .25, .5, 2.5]) to(.7 + full + s); t.stop()
    }
  },
  /** The empty realms. `npm run art -- realms --save all` makes the stills in src/assets/realms, shown until the fight has started. */
  realms: () => { for (let r = 0; r < 7; r++) { const c = mk(570, 480), f = new Fight(c, { fixed: 1, app: true, realm: r, lite: true }); f.sharp = 1.6; f.g = c.getContext('2d'); f.g.setTransform(f.u, 0, 0, f.u, 0, 0); f.scenery(); f.tile(f.set.front, 0); c.id = r } },
  /** Every realm in the middle of a fight, then its boss. */
  fights: () => { for (let r = 0; r < 7; r++) { battle(RACES[r % 6], { ...SET(r), ...arms[r % arms.length] }, r, false); battle(RACES[(r + 3) % 6], arms[(r + 2) % arms.length], r, true) } }
}
await document.fonts.load('20px "Lilita One"')
await SHOWS[new URLSearchParams(location.search).get('show') || 'heroes'](); document.title = 'ready'
