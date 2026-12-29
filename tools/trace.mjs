/* npm run trace -- 1.31.80 open-Bx1.js:12:345 …   which line of the source a place in an error report is. The version and the places are in Grafana.
   Add --play when the report came from the Google Play version. It builds that version again beside this copy, which gives the same code, and looks the
   places up in its source maps. Nothing here is changed. */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [version, ...places] = process.argv.slice(2).filter(a => a !== '--play'), play = process.argv.includes('--play'), root = process.cwd()
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: 'utf8', ...o }); if (r.status) { console.error((r.stdout ?? '') + (r.stderr ?? '')); throw Error(`${cmd} ${a[0]} did not work`) } return r.stdout }
if (!/^\d+\.\d+\.\d+$/.test(version ?? '') || !places.length || places.some(p => !/^[\w.-]+:\d+:\d+$/.test(p))) { console.error('npm run trace -- <version> <file.js:line:column> … [--play]'); process.exit(1) }
const dir = mkdtempSync(join(tmpdir(), 'trace-')), at = join(dir, 'app')
try {
  run('git', ['fetch', '-q', 'origin', 'tag', `v${version}`, '--no-tags']); run('git', ['worktree', 'add', '-q', '--detach', at, `v${version}`])
  // The same packages as then, or the files get other names.
  if (run('git', ['diff', '--name-only', `v${version}`, '--', 'package-lock.json']).trim()) run('npm', ['ci', '--silent'], { cwd: at }); else symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'))
  run('node', ['node_modules/vite/bin/vite.js', 'build', '--sourcemap', 'hidden'], { cwd: at, env: { ...process.env, APP_VERSION: version, ...(play ? { STORE: 'play' } : {}) } })
  const assets = join(at, 'dist/assets')
  // The code comes out the same letter for letter, but the eight letters at the end of a file's name may not, so the first part of it decides.
  const stem = f => f.replace(/-[\w-]{8}\.js(\.map)?$/, ''), maps = readdirSync(assets).filter(f => f.endsWith('.js.map'))
  for (const p of places) {
    const [file, line, column] = p.split(':'), like = maps.filter(f => stem(f) === stem(file)), map = maps.includes(file + '.map') ? file + '.map' : like.length === 1 ? like[0] : null
    if (!map) { console.log(`${p}  ${like.length ? 'several files are called that' : 'this version has no such file'}`); continue }
    const e = new SourceMap(JSON.parse(readFileSync(join(assets, map), 'utf8'))).findEntry(line - 1, column - 1)
    console.log(`${p}  ${e.originalSource ? `${e.originalSource.replace(/^(\.\.\/)+/, '')}:${e.originalLine + 1}:${e.originalColumn + 1}${e.name ? ` (${e.name})` : ''}` : 'not from our source'}`)
  }
} finally { spawnSync('git', ['worktree', 'remove', '--force', at]); rmSync(dir, { recursive: true, force: true }) }
