import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REALMS } from '../game/rules/items'
import LOOPS from '../assets/sound/loops.json'
import { fillSound, NAMES, REALM_MUSIC, SOUND, takes } from './sound'
import { migrate } from './store'

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(d, f.name)) : /\.(tsx?|js)$/.test(f.name) && !/\.test\./.test(f.name) ? [join(d, f.name)] : [])
const code = files('src').map(f => readFileSync(f, 'utf8')).join('\n')

describe('sound', () => {
  it('has a recording for everything that can be heard, and a list that names it', () => {
    for (const n of NAMES) expect(takes(n).length, n).toBeGreaterThan(0)
    const said = [...code.matchAll(/(?:sfx|\.ring)(?:\?\.)?\('([a-z-]+\d?)'[,)]/g)].map(m => m[1]), fight = readFileSync('src/game/art/fight.js', 'utf8'), lists = [...fight.matchAll(/^const (?:NOISE|CRY) = \{(.*)\}$/gm)].flatMap(m => [...m[1].matchAll(/: '([\w-]+)'/g)].map(x => x[1]))
    expect(said.length).toBeGreaterThan(30); expect(lists.length).toBeGreaterThan(15); for (const n of [...said, ...lists]) expect(NAMES, n).toContain(n)
  })
  it('plays another track in every realm, and each knows where it starts over', () => {
    expect(new Set(REALM_MUSIC).size).toBe(REALMS.length)
    for (const t of Object.keys(LOOPS)) { for (const kind of ['mp3', 'opus']) expect(existsSync(`src/assets/sound/music-${t}.${kind}`), `${t}.${kind}`).toBe(true); expect(takes('music-' + t)).toHaveLength(1); expect(LOOPS[t as keyof typeof LOOPS]).toBeGreaterThan(40) }
  })
  it('gives old saves a sound, and keeps what was chosen', () => {
    expect(migrate({}).settings.sound).toEqual(SOUND)
    expect(migrate({ settings: { sound: { on: false, music: 0, fx: 99 } } as never }).settings.sound).toEqual({ on: false, music: 0, fx: SOUND.fx, ui: SOUND.ui })
    expect(fillSound({ ui: Number.NaN }).ui).toBe(SOUND.ui)
  })
})
