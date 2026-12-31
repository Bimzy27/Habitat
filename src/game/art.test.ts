import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-ignore the art engine is plain JavaScript
import { Duel } from './art/duel.js'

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
