import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { migrate } from '../../lib/store'
import { chasedOf } from './chase'
import { view, wearBest } from './game'
import { allItems } from './gear'
import { streaksOf } from './signals'
import { lookOf } from './wardrobe'

// Never weaker than then: talents for the bow and for magic have gained a little since, and so have those in the stance of the artifact weapon.
// Made by version 1.53.621 itself: 45 days of a pretend player, when chased items were only looks, with a look chosen over the gloves and an artifact weapon.
it('a save from 1.53.621 keeps its Power, its look and everything found, and its looks are items now', () => {
  const { was, state } = JSON.parse(readFileSync('tools/saves/1.53.621.json', 'utf8')), s = migrate(state), g = s.game, v = view(g, streaksOf(s), was.day)
  expect(v.power).toBeGreaterThanOrEqual(was.power); expect(v.power).toBeLessThan(was.power * 1.1); expect([v.best, v.level, g.gold]).toEqual([was.wave, was.level, was.gold]); expect(lookOf(g)).toEqual(was.look); expect(g.worn).toEqual(state.game.worn)
  expect([...chasedOf(g)].sort()).toEqual(was.chased); expect(was.chased.every((id: string) => v.owned.has(id))).toBe(true); expect(allItems(g).size).toBe(was.owned + was.chased.length)
  const on = wearBest(g, was.day); expect(view(on, [], was.day).power).toBeGreaterThanOrEqual(view(g, [], was.day).power); expect(lookOf(on)).toMatchObject({ hands: 'ha-amber' })
})
