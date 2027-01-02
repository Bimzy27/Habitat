import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { WOODS } from '../rules/grove'
import { RELICS } from '../rules/items'
import { STONES } from '../rules/mine'
import { TRADES } from '../rules/trades'
import { MARKS } from '../rules/deeds'
import { FISH } from '../rules/water'
// @ts-expect-error plain JavaScript without types
import { ICONS } from './icons.js'
import { figure, HEROES } from './heroes.js'
// @ts-expect-error plain JavaScript without types
import { grip, WHO } from './painted.js'
// @ts-expect-error plain JavaScript without types
import { Poser } from './poses.js'
import { ART } from './gear.js'
import { bornAs, RACES } from '../rules/races'

const has = (id: string) => existsSync(`src/assets/items/${id}.webp`)
/** A picture that is missing is simply not drawn, so nobody would notice before a player does. */
it('has a painting for everything the professions, relics and the book show', () => {
  const all = [...RELICS.map(r => `relic-${r.id}`), ...STONES.map(s => `stone-${s.attr}`), ...FISH.map(x => `fish-${x.id}`), ...MARKS.map(m => `seal-${m.at}`), ...WOODS.flatMap(w => ['sapling', 'young', 'ripe', 'ancient'].map(a => `tree-${w.id}-${a}`)),
    ...TRADES.flatMap(t => [`tool-${t.id}`, t.icon, `jewel-${t.id}`, ...t.finds.map((_, i) => `find-${t.id}-${i}`)])]
  expect(all.filter(id => !has(id))).toEqual([])
  for (let i = 0; i < 7; i++) for (const p of ['rock', 'water']) expect(existsSync(`src/assets/places/${p}-${i}.webp`), p + i).toBe(true)
})
it('names no picture that is not there', () => {
  const src = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? src(`${d}/${f.name}`) : /\.tsx?$/.test(f.name) && !/\.test\./.test(f.name) ? [`${d}/${f.name}`] : [])
  const named = [...src('src/game/ui'), ...src('src/game/rules'), ...src('src/screens'), ...src('src/components')].flatMap(f => [...readFileSync(f, 'utf8').matchAll(/(?:ItemIcon id="|icon: '|art: ')([a-z0-9-]+)["']/g)].map(m => `${m[1]}`))
  // An artifact weapon shows the painting the hero holds (drawItem). Three tiles show something of the day in place of an icon (Features.tsx).
  expect([...new Set(named)].filter(id => !['daily', 'realm', 'sigil'].includes(id) && !has(id) && !existsSync(`src/assets/pieces/w-${id}.webp`) && !(id in ICONS) && !existsSync(`src/assets/icons/${id}.webp`))).toEqual([])
})

it('has a man and a woman of every people, and the one it began with when nothing is said', () => {
  const pieces = new Set(readdirSync('src/assets/pieces')), all = new Set<string>()
  for (const r of RACES) { const was = figure(r.id, {}), other = figure(r.id, { as: bornAs(r.id) === 'm' ? 'f' : 'm' }); expect(figure(r.id, { as: bornAs(r.id) })).toBe(was); expect(other).not.toBe(was); all.add(was).add(other); const n = other.replace('wanderer', 'human'), own = pieces.has(n + '-leg.webp'); for (const k of own ? ['head', 'bald', 'body', 'arm', 'near-fist', 'near-hammer'] : ['head', 'bald', 'flat', 'body']) expect(pieces.has(`${n}-${k}.webp`), n + k).toBe(true) }
  expect(all.size).toBe(RACES.length * 2)
})

it('bends no bow so deep that the hero stands inside it', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')) as Record<string, { bow?: [number, number][] }>
  for (const [id, { bow }] of Object.entries(T)) if (bow?.[2]) { const [[x, y], , a, b] = bow, high = Math.hypot(a[0] - b[0], a[1] - b[1]), deep = Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / high; expect(deep / high, id).toBeLessThan(.5) }
})

/** Horns, antlers and big ears are for a bare head. Under a helmet everyone has the skull the helmets were painted round, or it gapes beside the face. */
it('lets nothing poke out of a helmet', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')) as Record<string, { x: number, y: number, w: number }>, plain = T['human-bald'], wrong: string[] = []
  for (const n of ['stone', 'mouse', 'thorn', 'mino', 'troll', 'hollow'].flatMap(k => [k, k + '2'])) {
    const bald = T[n + '-bald'], over = T[n + '-ear']; if (!T[n + '-flat']) wrong.push(n + ' has no head for hats')
    if (Math.abs(bald.x - plain.x) > 2 || Math.abs(bald.y - plain.y) > 1.5) wrong.push(n + ' has another skull')
    if (over && over.x < -18 || T[n + '-mane']) wrong.push(n + ' has something past the helmet')
  }
  expect(wrong).toEqual([])
})
/** Whoever adds a helmet, a head or a chest piece runs tools/hats.py and tools/waist.py, or it sits as if it were painted for somebody else. */
it('knows how every helmet sits on every head, and how wide a belt has to be', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')) as Record<string, { waist?: number[] }>, fits = JSON.parse(readFileSync('src/game/art/hats.json', 'utf8')) as Record<string, Record<string, number[]>>
  const worn = (slot: string) => Object.keys(ART).filter(k => ART[k].slot === slot && T[k]), heads = Object.keys(T).filter(k => k.endsWith('-bald')).map(k => k.slice(0, -5)), hats = worn('head')
  expect(heads.length).toBe(RACES.length * 2)
  expect(heads.flatMap(n => hats.filter(h => fits[n]?.[h]?.length !== 4).map(h => n + ' ' + h))).toEqual([])
  expect([...Object.keys(T).filter(k => k.endsWith('-body')), ...worn('body')].filter(k => T[k].waist?.length !== 2)).toEqual([])
})

/** Where the head sits on the body: the owner saw a mouse whose head had sunk into its chest and a troll who carried his in front of it. Measured standing, in units of the figure: how far the chin lies below the shoulders, and how far the skull is before them. */
it('carries every head on its shoulders', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')), wrong: string[] = []
  for (const k of RACES.flatMap(r => [figure(r.id, { as: 'm' }), figure(r.id, { as: 'f' })])) {
    const m = WHO[k], r = HEROES[k].rig, t = T[m.n + '-bald'], big = m.skull ?? 1, lean = .03 + (r.stoop ?? 0)
    const chin = -Math.cos(lean) * (r.R - 5) + 3 - (m.up ?? 0) + (m.hy ?? 0) + big * (t.y + t.h), before = Math.sin(lean) * 14 + 1 + (m.hx ?? 0) + big * (t.x + t.w / 2)
    if (chin > 5 || chin < -6 || Math.abs(before) > 4) wrong.push(`${k}: chin ${chin.toFixed(1)}, before ${before.toFixed(1)}`)
  }
  expect(wrong).toEqual([])
})

/** How a staff is held at rest: the owner saw everyone hold it out in front of them with both arms. It stands on the ground, the far hand is on it with a bent elbow, and it gets from there into a spell and back without a jump. */
it('stands on a staff and does not hold it out', () => {
  const wrong: string[] = [], staves = Object.keys(ART).filter(id => /^(st-|oa-st|aw-st)/.test(id)); expect(staves.length).toBeGreaterThan(20)
  for (const k of RACES.flatMap(r => [figure(r.id, { as: 'm' }), figure(r.id, { as: 'f' })])) for (const weapon of staves) for (const tier of [0, 3]) {
    if (!['st-moon', 'st-crown'].includes(weapon) && !['wanderer', 'mouse2', 'troll'].includes(k)) continue // every staff on three of them, two staves on everybody
    const f = Object.assign(new Poser(), { hero: k, gear: { weapon }, buff: { swift: 0, fuel: 0 }, tier, realm: 0 }), say = (what: string) => wrong.push(`${k} ${weapon} ${tier}: ${what}`)
    f.breath({ u: .2 }); const p = f.pose(), s = f.look(p), long = s.L * f.fore / (1 - grip(weapon)), foot = s.hand[1] - p.dy * long * grip(weapon), reach = Math.hypot(p.hand[0] - p.sh[0] - p.sf[0], p.hand[1] - p.sh[1] - p.sf[1])
    if (foot > 262 || foot < 249) say(`its foot is at ${foot.toFixed(1)}, the ground at 260`)
    if (reach > 1.97 * (WHO[k].arm ?? 11.6) + 5) say(`arm stretched to ${reach.toFixed(1)}`)
    if (p.plant !== 1 || !p.guard || p.hand[0] < p.hd[0] + 15) say('not clear of the face')
    // Into a spell, and back from the end of it.
    if (weapon === 'st-moon' && tier) for (const [n, dur] of [['cast', .52], ['barrage', .9], ['nova', .74], ['comet', .96]] as const) { let was: number[] | undefined; for (let t = 0; t <= .2; t += 1 / 60 / dur) { f.move({ n, t: Math.max(t, 1e-6) }); const q = f.pose(), at = f.look(q).hand; if (was && Math.hypot(at[0] - was[0], at[1] - was[1]) > 20) { say(`jumps ${Math.hypot(at[0] - was[0], at[1] - was[1]).toFixed(1)} into ${n} at ${t.toFixed(2)}`); break } was = at } }
  }
  expect(wrong).toEqual([])
})

/** The six newest peoples are built their own way, and a stretched painting looks it beside the rest. One that is missing falls back to the stretched one without a word. */
it('has every chest, leg armor and pair of boots painted for everyone built their own way', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')) as Record<string, unknown>
  const own = ['stone', 'mouse', 'thorn', 'mino', 'troll', 'hollow'].flatMap(n => [n, n + '2'])
  const worn = Object.keys(T).filter(k => !k.includes('+') && (/^(leg|fe)-/.test(k) || ART[k]?.slot === 'body')), fitted = worn.flatMap(k => own.map(n => `${k}+${n}`))
  expect(worn.filter(k => ART[k]?.slot === 'body').length).toBeGreaterThan(20)
  expect(fitted.filter(k => !T[k] || !existsSync(`src/assets/pieces/${k}.webp`))).toEqual([])
})

/** Everybody on the stage is one class on top of another. A new method with the name of an older one silently takes its place: `worn()` once did, and heroes with something in the other hand cheered without end. */
it('no moment of the fight hides a method of the figure it is drawn with', async () => {
  // @ts-expect-error plain JavaScript without types
  const { Fight } = await import('./fight.js'), twice: string[] = [], mine = Object.getOwnPropertyNames(Fight.prototype)
  for (let p = Object.getPrototypeOf(Fight.prototype); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor' && k !== 'levelup' /* on purpose: the fight's is the larger one */ && mine.includes(k)) twice.push(k)
  expect(twice).toEqual([])
})
