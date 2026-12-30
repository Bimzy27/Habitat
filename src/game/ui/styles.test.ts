import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** The stylesheet of a page stays loaded after the page is closed. When it styles a name that another sheet uses too, without saying where, it changes that other page as well:
    the Long March once laid what stays over what an ascension brings. Say where it belongs (.ground .keep), or take another name. */
const DIR = 'src/game/ui', everywhere = ['game.css', 'ranks.css'], strip = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const sheets = [...readdirSync(DIR).filter(f => f.endsWith('.css')).map(f => `${DIR}/${f}`), 'src/styles.css', 'src/habits.css', 'src/bound.css'].map(f => ({ f: f.split('/').at(-1)!, css: strip(f) }))

/** Parts that pages share on purpose, or that have lived side by side for long. A new line here needs a look at every page that uses the name. */
const shared: Record<string, string> = { 'dungeons.css': 'delve edges tap outcome', 'march.css': 'order', 'signs.css': 'signs', 'stances.css': 'mid stars', 'store.css': 'soon own care', 'trades.css': 'spot found haul gauge says stars', 'tree.css': 'link helps risen' }

it.each(sheets.filter(s => s.f !== 'styles.css' && s.f !== 'habits.css' && s.f !== 'bound.css' && !everywhere.includes(s.f)))('$f styles nothing another sheet uses', ({ f, css }) => {
  const loose = new Set([...css.matchAll(/(?:^|[{}])\s*([^{}@]+)(?=\{)/g)].flatMap(m => m[1].split(',')).flatMap(one => one.trim().match(/^\.([\w-]+)$/)?.[1] ?? []))
  const fine = shared[f]?.split(' ') ?? []
  expect([...loose].filter(name => !fine.includes(name)).flatMap(name => sheets.filter(s => s.f !== f && new RegExp(`\\.${name}(?![\\w-])`).test(s.css)).map(s => `.${name}, also in ${s.f}`))).toEqual([])
})
