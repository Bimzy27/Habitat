import { expect, test } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { reached, STEPS, walk, type Path } from './steps'
import { blank } from './store'
import type { State } from './types'

const D = '2027-01-05', s = blank(), sql = readFileSync('supabase/migrations/' + readdirSync('supabase/migrations').find(f => f.endsWith('_steps.sql')), 'utf8')
const hero = (x: Partial<State['game']> = {}): State => ({ ...s, game: { ...s.game, race: 'human', start: D, ...x } })
test('each step counts once, on the day it is reached', () => {
  const a = walk(null, s, D); expect(a).toEqual({ first: D, did: ['open'], wait: ['open'] }); expect(walk(a, s, D)).toBe(a)
  const b = walk({ ...a, wait: [] }, hero(), D); expect(b).toEqual({ first: D, did: ['open', 'hero'], wait: ['hero'] }); expect(walk(b, hero(), D)).toBe(b)
  const back = walk(b, hero({ days: { '2027-01-06': { e: 100 } } as never }), '2027-01-06'); expect(back.did).toEqual(['open', 'hero', 'back2', 'tick2'])
  expect(reached(hero(), D, '2027-01-08')).toEqual(['open', 'hero']); expect(reached(hero(), D, '2027-01-11')).toContain('back7'); expect(reached(hero(), D, '2027-01-20')).not.toContain('back7')
  expect(reached(hero(), D, D, true)).toContain('widget')
})
test('who played before, or brought a hero from elsewhere, is never counted', () => {
  const old = walk(null, { ...s, onboarded: true }, D); expect(old).toEqual({ first: D, did: [], wait: [], old: 1 }); expect(walk(old, hero(), D)).toBe(old)
  const was: Path = { first: D, did: ['open'], wait: ['open'] }; expect(walk(was, hero({ start: '2026-12-01' }), D)).toEqual({ ...was, wait: [], old: 1 })
})
test('the server knows every step and every platform, and the privacy policy names what is counted', () => {
  for (const x of STEPS) expect(sql).toContain(`'${x}'`); for (const p of ['web', 'android', 'ios']) expect(sql.match(/platform in \(.*?\)/)![0]).toContain(`'${p}'`)
  expect(sql).not.toMatch(/create table private\.steps[^;]*(user_id|uuid)/)
  expect(readFileSync('public/privacypolicy.html', 'utf8')).toMatch(/<h2>The first days<\/h2>.*once each.*switch this off in Settings, under About/); expect(readFileSync('src/lib/steps.ts', 'utf8')).toMatch(/!counted.*[\s\S]*!counting\(\)/)
})
