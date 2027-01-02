import { expect, it } from 'vitest'
import { midnight } from '../../lib/dates'
import { begin, blankGame, settle } from '../rules/game'
import type { Game } from '../rules/types'
import { framesOf, stopsOn } from './stops'

const D = '2027-01-04', T0 = midnight(D).getTime() + 8 * 3600_000, game = (wave: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), D, T0), run: { wave, part: 0 }, ...p })

it('the first habit meets the first boss, whatever opens and the boss that falls', () => {
  const g = settle(game(1), () => [{ id: 'a', name: 'a', kind: 'focus', part: 1, extra: false }], D, T0), l = stopsOn(g, 1, 52); expect(g.run.wave).toBeGreaterThan(51)
  expect(l).toEqual([{ wave: 10, fell: false, opens: ['spells'] }, { wave: 30, fell: false, opens: ['feathers'] }, { wave: 40, fell: false, opens: ['hunt'] }, { wave: 50, fell: true, opens: ['relics'] }])
  const f = framesOf(l, 1); expect(f.reduce((a, x) => a + x.ms, 0)).toBeLessThan(17_000); expect(f.every((x, i) => !i || x.wave >= f[i - 1].wave)).toBe(true); expect(f.at(-1)!.wave).toBe(51); expect(f.filter(x => x.near).map(x => x.wave)).toEqual([51])
})
it('never more than five stops, and none for a climb he knows or a few waves', () => {
  expect(stopsOn(game(900), 1, 900)).toHaveLength(5); expect(stopsOn(game(900), 1, 900)[0].wave).toBe(10); expect(stopsOn(game(300, { tops: [900] }), 1, 300)).toEqual([]); expect(stopsOn(game(308), 301, 308)).toEqual([]); expect(stopsOn(game(360), 340, 360)).toEqual([{ wave: 350, fell: true, opens: [] }])
})
