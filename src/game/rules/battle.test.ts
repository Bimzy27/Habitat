import { expect, test } from 'vitest'
import { type Armies, type Fighter, type Way, seeded, whole } from './battle'
import here from './battle.ts?raw'
import there from '../../../supabase/functions/battles/battle.ts?raw'

const WAYS: Way[] = ['melee', 'ranged', 'magic'], army = (n: number, m: number, way?: Way): Fighter[] => Array.from({ length: n }, (_, i) => ({ n: '', r: 'human', s: way ?? WAYS[i % 3], m, w: {} }))
const won = (a: Armies, runs = 200) => { let w = 0; for (let i = 0; i < runs; i++) w += whole(a, i * 7919 + 1).over === 0 ? 1 : 0; return w / runs }

test('the server fights with the same rules as the app', () => { expect(there).toBe(here) })
test('nothing that comes out differently on another device', () => { const code = here.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''); for (const m of code.matchAll(/Math\.(\w+)/g)) expect(['sqrt', 'imul', 'min', 'max', 'floor', 'round']).toContain(m[1]); expect(code).not.toMatch(/\*\*|Date|random/) })
test('the same fight every time', () => {
  const a: Armies = [army(9, .8), army(11, .75)], sum = () => { const w = whole(a, 42); return [w.over, w.n, w.left, w.all.map(u => [u.x, u.y, u.hp, u.felled])] }
  expect(sum()).toEqual(sum()); expect(whole(a, 42).n).not.toBe(whole(a, 43).n)
})
test('one fight, written down: whoever changes how it goes raises FIGHT', () => {
  const w = whole([army(8, .8), army(8, .8)], 5), said = JSON.stringify([w.over, w.n, w.left, Math.round(w.all.reduce((s, u) => s + u.hp * 1000 + u.x, 0))])
  expect(said).toMatchInlineSnapshot(`"[0,699,[1,0],-38874]"`)
})
test('it always ends, with everybody on the field in turn', () => { const w = whole([army(50, .9), army(50, .9)], 3); expect(w.over).not.toBeNull(); expect(w.t).toBeLessThan(85); expect(w.all.filter(u => u.bench && u.hp > 0).length).toBeLessThan(50) })
test('neither side is luckier, a better week is worth something, more people a little', { timeout: 20000 }, () => {
  expect(Math.abs(won([army(9, .8), army(9, .8)], 300) - .5)).toBeLessThan(.1)
  expect(won([army(9, .9), army(9, .75)], 100)).toBeGreaterThan(.6)
  const more = won([army(15, .8), army(12, .8)], 120); expect(more).toBeGreaterThan(.45); expect(more).toBeLessThan(.85)
})
test('no way to fight is the only right one, whether few or many', { timeout: 20000 }, () => { for (const n of [8, 12, 24]) for (const way of WAYS) expect(won([army(n, .8, way), army(n, .8)], n > 20 ? 20 : 50), way + n).toBeLessThan(.95) })
test('dice', () => { const r = seeded(1); for (let i = 0; i < 100; i++) { const x = r(); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1) } })
