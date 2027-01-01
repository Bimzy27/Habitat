import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(d, f.name)) : [join(d, f.name)])

it('stays a small download: what the phone app carries in pictures and sound', () => {
  const all = files('src/assets').filter(f => !/music-\w+\.mp3$/.test(f)).map(f => ({ f, size: statSync(f).size })), sum = all.reduce((n, x) => n + x.size, 0) / 1e6
  // 16.55 MB today. 0.33 of it are the artifact weapons (three weapons in four shapes, their auras, a tree each): the limit went from 16.5 to 16.7 for them, because they are the last tier of weapon and drawn flames looked clunky. 1.2 are the greater forms of the pets (six poses each, twelve forms), 1.1 the professions, talents, relics and sigils, which were drawn in code before. Past this, first look whether something new was saved too large: paintings are WebP at quality 75, alpha 70.
  expect(sum).toBeLessThan(16.7)
  expect(all.filter(x => x.f.endsWith('.webp') && x.size > 70e3).map(x => x.f)).toEqual([])
})

it('keeps the texts of every language the Android side speaks', () => {
  const kept = [...readFileSync('android/app/build.gradle', 'utf8').match(/localeFilters \+= \[(.*)\]/)![1].matchAll(/'([^']+)'/g)].map(m => m[1])
  for (const d of readdirSync('android/app/src/main/res')) { const l = d.match(/^values-(b\+.+|[a-z]{2}(-r[A-Z]{2})?)$/)?.[1]; if (l) expect(kept, l).toContain(l) }
})
