/* All the walks at once, and a look whether any monster is cut off. Prints only what went wrong, or one line each. */
import { spawn } from 'node:child_process'
const run = walk => new Promise(r => { let out = ''; const p = spawn('node', walk === 'foes' ? ['tools/art.mjs', 'foes'] : ['tools/smoke.mjs', '--walk', walk]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { console.log(code ? `\n${walk} failed\n${out}` : out.trim().split('\n').at(-1)); r(code) }) })
process.exit((await Promise.all(['new', 'old', 'android', 'ranks', 'foes'].map(run))).some(Boolean) ? 1 : 0)
