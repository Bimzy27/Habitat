import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { readHanded } from './handed'

const A = 'https://streakbound.com/', T = 'access_token=a&refresh_token=r&expires_in=1&token_type=bearer'
test('a sign-in is taken out of the address, wherever it stands', () => {
  const got = { access: 'a', refresh: 'r', recovery: false }
  expect(readHanded(`${A}?clan=x#${T}`)).toEqual({ got, rest: '/?clan=x' })
  expect(readHanded(`${A}?clan=x&${T}#page`)).toEqual({ got, rest: '/?clan=x#page' })
  expect(readHanded(`${A}?${T}#${T}`)).toEqual({ got, rest: '/' })
  expect(readHanded(`${A}#${T}&type=recovery`).got?.recovery).toBe(true)
  expect(readHanded(`${A}#access_token=a`)).toEqual({ got: null, rest: '/' })
  for (const x of ['', '?clan=x', '#move=z.abc', '#error=x&error_description=y']) expect(readHanded(A + x)).toEqual({ got: null, rest: A + x })
})

test('the account service never reads the address by itself, and the website sends what keeps strangers out', () => {
  for (const f of ['cloud', 'google']) expect(readFileSync(`src/lib/${f}.ts`, 'utf8')).not.toContain('detectSessionInUrl: true')
  const all = readFileSync('.github/site/_headers', 'utf8'), csp = all.match(/Content-Security-Policy: (.*)/)![1]
  expect(csp).toMatch(/script-src 'self';/); expect(csp).toContain("frame-ancestors 'none'"); expect(all.split('\n').every(l => l.length < 2000)).toBe(true)
  for (const f of ['index.html', 'press/index.html', 'public/privacypolicy.html', 'public/rules.html', 'public/delete-account.html']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/<script>|\son\w+=/)
})
