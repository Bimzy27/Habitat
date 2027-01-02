import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-ignore the art engine is plain JavaScript
import { Duel } from './art/duel.js'
// @ts-ignore
import { CRY, FOE, LAIR, RIVALS, WEAK } from './art/fight.js'
import pieces from './art/pieces.json'

/** Everything drawn is one long line of classes. A value in one of them that has the name of a method in another takes its place, and whatever calls the method stops without a word: once every drawn icon in the game was gone that way. */
describe('the art engine', () => {
  const line: object[] = []; for (let p = (Duel as { prototype: object }).prototype; p !== Object.prototype; p = Object.getPrototypeOf(p)) line.push(p)
  const all = line.flatMap(p => Object.entries(Object.getOwnPropertyDescriptors(p)))
  const methods = new Set(all.filter(([n, d]) => typeof d.value === 'function' && n !== 'constructor').map(([n]) => n))
  it('has all its classes in view', () => { expect(line.length).toBeGreaterThanOrEqual(5); expect(methods.has('lit')).toBe(true) })
  it('has no value worked out under the name of a method', () => expect(all.filter(([n, d]) => d.get && methods.has(n)).map(([n]) => n)).toEqual([]))
  it('keeps no value under the name of a method', () => {
    const kept = ['duel', 'fight', 'fx', 'painted', 'figure'].flatMap(f => [...readFileSync(`src/game/art/${f}.js`, 'utf8').matchAll(/\bthis\.(\w+)\s*(?:[-+*/|&?]{0,2}=)(?![=>])/g)].map(m => m[1]))
    expect([...new Set(kept)].filter(n => methods.has(n))).toEqual([])
  })
})

/** The fight asks for a pack that is weak to what he holds, and goes on asking until it finds one: a realm without one would hang it. */
describe('who lives in a realm', () => {
  type Lair = { boss: string; own: string[]; waves: string[][] }
  const lairs = LAIR as Lair[], weak = WEAK as Record<string, string>, packs = (l: Lair) => l.waves.filter(w => w[0] !== 'boss'), old = new Set(['wolf', 'spider', 'bat', 'skeleton', 'ghost', 'elemental', ...Object.keys((RIVALS as { dawn: object }).dawn)])
  it('comes in packs that share a weakness, three for each', () => { for (const l of lairs) { expect(l.waves.at(-1)).toEqual(['boss']); for (const w of packs(l)) expect(new Set(w.map(k => weak[k])).size, w.join()).toBe(1); for (const s of ['melee', 'ranged', 'magic']) expect(packs(l).filter(w => weak[w[0]] === s).length).toBe(3) } })
  it('has three of its own, one for each weakness, met nowhere else, and the old ones now and then', () => {
    expect(new Set(lairs.flatMap(l => l.own)).size).toBe(21)
    for (const l of lairs) {
      expect(l.own.map(k => weak[k])).toEqual(['melee', 'ranged', 'magic']); const all = new Set(packs(l).flat()); for (const k of all) expect(l.own.includes(k) || old.has(k), k).toBe(true); for (const k of l.own) expect(all.has(k)).toBe(true)
      for (const s of ['melee', 'ranged', 'magic']) expect(packs(l).filter(w => weak[w[0]] === s && w.every(k => old.has(k))).length).toBe(1)
      expect([...all].filter(k => old.has(k) && !(k in (RIVALS as { dawn: object }).dawn)).length).toBeLessThanOrEqual(3)
    }
  })
  it('has a size, a sound and six paintings for everyone', () => { for (const k of new Set(lairs.flatMap(l => packs(l).flat()))) { expect(FOE).toHaveProperty(k); expect(CRY).toHaveProperty(k); if (!(k in (RIVALS as { dawn: object }).dawn)) for (let i = 0; i < 6; i++) expect(pieces).toHaveProperty(`${k}-${i}`) } })
})

it('has leg armor and boots painted for every figure of the six newest peoples', () => {
  const T = JSON.parse(readFileSync('src/game/art/pieces.json', 'utf8')) as Record<string, object>, missing: string[] = []
  const own = ['stone', 'mino', 'thorn', 'mouse', 'troll', 'hollow'].flatMap(n => [n, n + '2'])
  for (const k of Object.keys(T).filter(k => /^(leg|fe)-[^+]+$/.test(k))) for (const n of own) if (!T[`${k}+${n}`] || !existsSync(`src/assets/pieces/${k}+${n}.webp`)) missing.push(`${k}+${n}`)
  expect(missing).toEqual([])
})
