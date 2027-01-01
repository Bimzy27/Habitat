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
import { figure } from './heroes.js'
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
