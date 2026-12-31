import { expect, test } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { tally } from './opens'

test('a device counts once a day, new, back, or here before counting began', () => {
  const now = tally(null, '2027-01-05', '2027-01-05')!
  expect(now).toEqual({ gap: 0, age: 0, now: { first: '2027-01-05', last: '2027-01-05' } }); expect(tally(null, '', '2027-01-05')).toEqual(now)
  expect(tally(now.now, '2027-01-05', '2027-01-05')).toBe(null); expect(tally(now.now, '2027-01-05', '2027-01-04')).toBe(null) // also when the clock went back
  expect(tally(now.now, '2027-01-05', '2027-01-12')).toEqual({ gap: 7, age: 7, now: { first: '2027-01-05', last: '2027-01-12' } })
  expect(tally({ first: '2027-01-05', last: '2027-01-12' }, '2027-01-13', '2027-01-13')).toMatchObject({ gap: 1, age: 8 }) // starting over makes nobody new
  expect(tally(null, '2026-01-05', '2027-01-05')).toMatchObject({ gap: 32, age: 91 }); expect(tally({ first: '2026-01-05', last: '2026-05-05' }, '', '2027-01-05')).toMatchObject({ gap: 31, age: 91 })
})
test('daylight saving loses no day', () => { for (const [a, b] of [['2027-04-01', '2027-04-08'], ['2027-10-01', '2027-10-08'], ['2027-03-10', '2027-03-17']]) expect(tally({ first: a, last: a }, a, b)).toMatchObject({ gap: 7, age: 7 }) })
test('the server knows every platform the app can say, for both ways of counting', () => {
  const sql = readFileSync('supabase/migrations/' + readdirSync('supabase/migrations').find(f => f.endsWith('_opens.sql')), 'utf8')
  for (const p of ['web', 'android', 'ios']) { expect(sql.match(/platform in \('web'.*?\)/)![0]).toContain(`'${p}'`); expect(sql.match(/days_platform_check check \((.*?)\)\)/)![1]).toContain(`'${p}'`) }
})
