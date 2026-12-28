import type { FoodItem } from './types'
import { FOODS, type FoodRow } from './foods'
import { inEnglish, localName, LOCAL } from './foodWords'
import { lang } from './words'

export interface Parsed extends FoodItem { known: boolean }

export const stem = (w: string) =>
  w.length <= 3 ? w.replace(/^(\w\w)s$/, '$1')
    : /(ss|us)$/.test(w) ? w
      : /ies$/.test(w) ? w.slice(0, -3) + 'y'
        : /(ch|sh|x|oe)s$/.test(w) || /(ch|sh|x|o)es$/.test(w) ? w.replace(/es$/, '')
          : w.replace(/s$/, '')
const norm = (t: string) => inEnglish(t).toLowerCase().replace(/[’']/g, '').replace(/-/g, ' ')
  .replace(/(\d)\s*\/\s*(\d)/g, (_, a, b) => String(+a / +b))
  .replace(/(\d)(\p{L})/gu, '$1 $2').replace(/[^\p{L}\p{M}\p{N}.,;\n ]/gu, ' ')
  .replace(/([,;\n])/g, ' $1 ').replace(/\.(?!\d)/g, ' , ')
const words = (t: string) => norm(t).split(/\s+/).filter(Boolean)

export type Index = Map<string, { label: string; row: FoodRow }>
/** The form that names are compared in: no capitals, plurals or punctuation. */
export const nameKey = (t: string) => words(t).map(stem).join(' ')
const INDEX: Index = new Map()
let LONGEST = 1
for (const row of FOODS) for (const name of row[0].split('|')) {
  const w = name.replace(/-/g, ' ').split(' ').map(stem)
  LONGEST = Math.max(LONGEST, w.length)
  INDEX.set(w.join(' '), { label: name, row })
}

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, half: 0.5, quarter: 0.25, couple: 2, few: 3, some: 1, double: 2 }
const GRAMS: Record<string, number> = { g: 1, gram: 1, gm: 1, kg: 1000, kilo: 1000, ml: 1, millilitre: 1, milliliter: 1, l: 1000, litre: 1000, liter: 1000, oz: 28.35, ounce: 28.35, tbsp: 15, tablespoon: 15, tsp: 5, teaspoon: 5, cup: 0, glass: 250, handful: 30, can: 375, bottle: 500, mug: 300 }
const SERVES = new Set(['slice', 'piece', 'bowl', 'plate', 'serve', 'serving', 'scoop', 'bit', 'portion', 'rasher', 'fillet', 'bar', 'packet'])
const SIZE: Record<string, number> = { small: 0.75, large: 1.35, big: 1.35, huge: 1.6, medium: 1 }
const SKIP = new Set('i had have ate eaten eating drank drink for my the of with and on in plus also then just about around roughly maybe breakfast lunch dinner snack today this morning tonight afternoon evening was it some to at from after before like grilled fried baked roasted steamed boiled cooked raw fresh plain hot cold iced toasted homemade side extra little bit more topped top served followed by while watching home work'.split(' '))
const BREAK = new Set([',', ';', '\n', 'and', 'with', 'plus', 'then'])

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Works offline: finds known foods in a sentence and reads the amounts in front of them. `mine` holds foods from the person's own log, which come first. */
export function parseFood(text: string, mine?: Index): Parsed[] {
  const raw = words(text), w = raw.map(stem), out: Parsed[] = []
  let qty: number | null = null, unit: string | null = null, size = 1, unknown: string[] = []
  const reset = () => { qty = null; unit = null; size = 1 }
  const flush = () => {
    if (unknown.length) { out.push({ name: cap(unknown.join(' ')), grams: Math.round(unit && GRAMS[unit] ? (qty ?? 1) * GRAMS[unit] : 0), kcal: 0, protein: 0, carbs: 0, fat: 0, known: false }); reset() }
    unknown = []
  }
  for (let i = 0; i < w.length; i++) {
    let hit: { label: string; row: FoodRow } | undefined, n = Math.min(mine?.size ? 8 : LONGEST, w.length - i)
    for (; n > 0; n--) { const k = w.slice(i, i + n).join(' '); if ((hit = mine?.get(k) ?? INDEX.get(k))) break }
    if (hit) {
      unknown = [] // an odd word right before a known food is a description of it
      // "Rice 150 g" or "eggs 2": an amount after the food, with nothing else before the next comma.
      if (qty === null && unit === null) {
        let j = i + n
        const num = (x?: string) => x === undefined ? null : /^\d*\.?\d+$/.test(x) ? +x : NUM[x] ?? null
        const q = num(w[j])
        if (q !== null) {
          const u = w[j + 1] in GRAMS ? w[++j] : null
          if (j + 1 >= w.length || BREAK.has(w[j + 1])) { qty = q; unit = u; w.splice(i + n, j + 1 - i - n); raw.splice(i + n, j + 1 - i - n) }
        }
      }
      const [, serve, kcal, p, c, f] = hit.row
      const cup = kcal < 100 && serve >= 230 ? 250 : Math.min(serve, 180)
      const grams = (unit && unit in GRAMS ? (qty ?? 1) * (unit === 'cup' ? cup : GRAMS[unit]) : (qty ?? 1) * serve) * size
      const r = (x: number) => Math.round(x * grams / 10) / 10
      out.push({ name: cap(FOODS.includes(hit.row) ? localName(hit) : hit.label), grams: Math.round(grams), kcal: Math.round(kcal * grams / 100), protein: r(p), carbs: r(c), fat: r(f), known: true })
      reset(); i += n - 1; continue
    }
    const t = w[i]
    if (BREAK.has(t)) { flush(); if (t !== 'and' && t !== 'with') reset(); continue }
    if (/^\d*\.?\d+$/.test(t)) { qty = +t; continue }
    if (t in NUM) { qty = t === 'dozen' || t === 'half' ? (qty && qty !== 1 && t === 'dozen' ? qty * 12 : NUM[t]) : (qty === 0.5 || qty === 0.25) && NUM[t] === 1 ? qty : t === 'couple' || t === 'few' ? NUM[t] : NUM[t]; continue }
    if (t in GRAMS || SERVES.has(t)) { unit = t; continue }
    if (t in SIZE) { size = SIZE[t]; continue }
    if (SKIP.has(raw[i]) || SKIP.has(t)) continue
    unknown.push(raw[i])
  }
  flush()
  return out
}
export const searchFoods = (q: string, n = 6) => {
  const t = q.trim().toLowerCase()
  if (t.length < (/^zh|ja|ko/.test(lang) ? 1 : 2)) return []
  return (LOCAL ?? FOODS.map(r => r[0].split('|'))).flatMap(names => { const m = names.find(x => x.toLowerCase().includes(t)); return m ? [{ m }] : [] })
    .sort((a, b) => a.m.indexOf(t) - b.m.indexOf(t) || a.m.length - b.m.length).slice(0, n).flatMap(x => parseFood(x.m)[0] ?? [])
}
