/* npm run words: what is not translated yet or no longer said, for each language. It also throws out the texts nobody says any more, puts the rest in the order
   of the app and writes what Android says about the widget. Add a language id to see its missing texts in full: npm run words -- de */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { androidFile, androidXml, keys, SRC } from './keys.mjs'

const said = [...keys()].sort((a, b) => a[1][0] < b[1][0] ? -1 : a[1][0] > b[1][0] ? 1 : 0), dir = join(SRC, 'words'), show = process.argv[2]
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const lang = f.slice(0, -5), book = JSON.parse(readFileSync(join(dir, f), 'utf8')), missing = said.filter(([k]) => !book[k]), gone = Object.keys(book).filter(k => !said.some(s => s[0] === k))
  writeFileSync(join(dir, f), JSON.stringify(Object.fromEntries(said.filter(([k]) => book[k]).map(([k]) => [k, book[k]])), null, 1) + '\n')
  mkdirSync(dirname(androidFile(lang)), { recursive: true }); writeFileSync(androidFile(lang), androidXml(book))
  console.log(`${lang}: ${missing.length ? `${missing.length} missing` : 'complete'}${gone.length ? `, ${gone.length} thrown out` : ''}`)
  if (show === lang) for (const [k, at] of missing) console.log(`  ${JSON.stringify(k)}  (${at[0]})`)
}
