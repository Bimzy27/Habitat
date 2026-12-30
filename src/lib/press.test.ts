import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('the press kit has every file its page names, and names every file it has', () => {
  const page = readFileSync('press/index.html', 'utf8'), named = [...page.matchAll(/(?:href|src|poster)="([^":#]+)"/g)].map(m => m[1]).concat('title.woff2', 'text.woff2')
  for (const f of new Set(named)) if (f.startsWith('../')) expect(existsSync('public/' + f.slice(3)), f).toBe(true); else if (f !== 'streakbound-press-kit.zip') expect(existsSync('press/' + f), f).toBe(true)
  const there = [...readdirSync('press').filter(f => !['index.html', 'small'].includes(f)), ...readdirSync('press/small').map(f => 'small/' + f)]
  expect(there.filter(f => !named.includes(f))).toEqual([])
})
