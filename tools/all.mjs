/* All the walks at once, the one on a pretend phone also in the version for Google Play, and a look whether any monster is cut off. Prints only what went wrong, or one line each. */
import { spawn } from 'node:child_process'
const run = (walk, ...more) => new Promise(r => { let out = ''; const p = spawn('node', walk === 'foes' ? ['tools/art.mjs', 'foes'] : ['tools/smoke.mjs', '--walk', walk, ...more]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { console.log(code ? `\n${walk} failed\n${out}` : out.trim().split('\n').at(-1)); r(code) }) })
// Measured on its own, because the others would slow it down.
const fast = await run('speed')
process.exit((await Promise.all(['new', 'old', 'android', 'ranks', 'google', 'habits', 'lab', 'store', 'foes'].map(w => run(w)).concat(run('menus', '--narrow', '--big'), run('store', '--narrow', '--big'), run('android', '--play'), run('android', '--still'),
  // A made-up language shows what is still only said in English, a real one with long words shows what does not fit.
  run('words', '--lang', 'xx'), run('words-game', '--lang', 'xx'), run('words', '--lang', 'ru', '--narrow', '--big'), run('words-game', '--lang', 'de', '--narrow', '--big')))).concat(fast).some(Boolean) ? 1 : 0)
