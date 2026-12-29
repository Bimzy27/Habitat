/* All the walks at once, the one on a pretend phone also in the version for Google Play, and a look whether any monster is cut off. Prints only what went wrong, or one line each. */
import { spawn } from 'node:child_process'
const run = (walk, ...more) => new Promise(r => { let out = ''; const p = spawn('node', walk === 'foes' ? ['tools/art.mjs', 'foes'] : ['tools/smoke.mjs', '--walk', walk, ...more]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { console.log(code ? `\n${walk} failed\n${out}` : out.trim().split('\n').at(-1)); r(code) }) })
// Measured on its own, because the others would slow it down.
const fast = await run('speed')
// Eight at a time, the longest first: with all of them at once a small computer is too busy to answer in time, and a walk fails that has nothing wrong.
const left = [
  // A made-up language shows what is still only said in English, a real one with long words shows what does not fit.
  ['words-game', '--lang', 'xx'], ['words-game', '--lang', 'de', '--narrow', '--big'], ['new'], ['old'], ['words', '--lang', 'xx'], ['words', '--lang', 'ru', '--narrow', '--big'], ['lab'], ['menus', '--narrow', '--big'],
  ['chapters'], ['chapters', '--narrow', '--big'], ['boss'], ['boss', '--narrow', '--big'], ['pets'], ['pets', '--narrow', '--big'], ['ranks'], ['sound'], ['dungeons'], ['dungeons', '--narrow', '--big'], ['store'], ['store', '--narrow', '--big'], ['habits'], ['google'], ['android'], ['android', '--play'], ['android', '--still'], ['foes']
]
let failed = fast
const next = async () => { while (left.length) failed = await run(...left.shift()) || failed }
await Promise.all(Array.from({ length: 8 }, next))
process.exit(failed ? 1 : 0)
