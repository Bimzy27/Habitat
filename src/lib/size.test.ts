import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(d, f.name)) : [join(d, f.name)])

it('stays a small download: what the phone app carries in pictures and sound', () => {
  const all = files('src/assets').filter(f => !/music-\w+\.mp3$|opening\.mp4$/.test(f)).map(f => ({ f, size: statSync(f).size })), sum = all.reduce((n, x) => n + x.size, 0) / 1e6
  // 23.2 MB today. 2.2 are the 22 chest pieces painted for each of the twelve figures of the six newest peoples (264 pieces), agreed with the owner. 2.1 are leg armor and boots painted for each of the twelve figures of the six newest peoples (552 small pieces), agreed with the owner. 0.55 are the six peoples of 1.53 (twelve figures with limbs of their own). 0.25 are the other man or woman of six peoples. 1.2 are the last 116 of the 182 items of the wardrobe, chased all over the game: 63 pieces of armor that show on the body, 12 weapons and more, each painted once. 0.7 are 66 items from 1.53, which have one picture each for the bag and the body. 0.33 are the artifact weapons (three weapons in four shapes, their auras, a tree each), because they are the last tier of weapon and drawn flames looked clunky. 1.2 are the greater forms of the pets (six poses each, twelve forms), 1.1 the professions, talents, relics and sigils, which were drawn in code before. Past this, first look whether something new was saved too large: paintings are WebP at quality 75, alpha 70.
  // 3.6 more are the opening: a film of 40 seconds for Android and eight pictures of it, which the owner wanted in the game on 3 Jan 2027. The MP4 is only for the website and iPhones.
  expect(sum).toBeLessThan(27.1)
  expect(all.filter(x => x.f.endsWith('.webp') && x.size > 70e3).map(x => x.f)).toEqual([])
})

it('keeps the texts of every language the Android side speaks', () => {
  const kept = [...readFileSync('android/app/build.gradle', 'utf8').match(/localeFilters \+= \[(.*)\]/)![1].matchAll(/'([^']+)'/g)].map(m => m[1])
  for (const d of readdirSync('android/app/src/main/res')) { const l = d.match(/^values-(b\+.+|[a-z]{2}(-r[A-Z]{2})?)$/)?.[1]; if (l) expect(kept, l).toContain(l) }
})
