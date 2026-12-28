/* Finds every text the app says: whatever stands inside tr('…') and tx('…'), here and in the drawings of the fight. */
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSync } from 'vite'

export const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')
const files = d => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(d, f.name)) : /(?<!test|\.d)\.(tsx?|js)$/.test(f.name) && !/words\.ts$/.test(f.name) ? [join(d, f.name)] : [])
const RES = join(SRC, '../android/app/src/main/res')
export const android = () => Object.fromEntries([...readFileSync(join(RES, 'values/strings.xml'), 'utf8').matchAll(/<string name="(widget_\w+)">([^<]+)</g)].map(m => [m[1], m[2]]))
/** Text to the files it is in, in the order of the app. */
export function keys() {
  const out = new Map()
  for (const file of files(SRC)) {
    const src = readFileSync(file, 'utf8'); if (!/\bt[rx]\(/.test(src)) continue
    const add = n => {
      if (n?.type === 'Literal' && typeof n.value === 'string') out.set(n.value, [...new Set([...(out.get(n.value) ?? []), file.slice(SRC.length + 1)])])
      else if (n?.type === 'ConditionalExpression') { add(n.consequent); add(n.alternate) }
    }
    const walk = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && /^t[rx]$/.test(n.callee.name)) add(n.arguments[0]); for (const k in n) if (k !== 'type') walk(n[k]) }
    walk(parseSync(file, src).program)
  }
  // The foods the app knows. A translation may hold more ways to say one, with / between them.
  for (const m of readFileSync(join(SRC, 'lib/foods.ts'), 'utf8').matchAll(/\['([^'|]+)/g)) out.set(`${m[1]}@food`, ['lib/foods.ts'])
  // What Android itself says about the widget before the app was opened.
  for (const text of Object.values(android())) out.set(text, [...(out.get(text) ?? []), 'widget/android'])
  return out
}

const FOLDER = { id: 'in', 'pt-BR': 'pt', 'zh-CN': 'zh', 'zh-TW': 'b+zh+Hant' }
export const androidFile = lang => join(RES, `values-${FOLDER[lang] ?? lang}`, 'strings.xml')
export const androidXml = book => `<?xml version='1.0' encoding='utf-8'?>\n<!-- Written by npm run words from src/words. -->\n<resources>\n${Object.entries(android()).map(([k, en]) => `    <string name="${k}">${(book[en] ?? en).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(['"])/g, '\\$1')}</string>\n`).join('')}</resources>\n`
