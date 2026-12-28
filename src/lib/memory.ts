import type { FoodItem, Scan, State } from './types'
import type { Estimate } from './ai'
import { likeness } from './look'
import { nameKey, parseFood, stem, type Index, type Parsed } from './parseFood'
import { set, uid } from './store'
import { inEnglish } from './foodWords'

const KEEP = 250
const FILLER = new Set('i ive im had have having ate eaten eating drank drink for my the of on in also just about around roughly maybe breakfast lunch dinner snack today this morning tonight afternoon evening was it some to at from then a an 1'.split(' '))
const NUMBERS: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', half: '0.5', quarter: '0.25' }
/** "I had two eggs and toast" and "toast, 2 eggs" are the same meal. Words such as fried or large still count. */
export const textKey = (t: string) => inEnglish(t).toLowerCase().replace(/[’']/g, '').split(/[,;\n]|\.(?!\d)|\b(?:and|with|plus)\b/)
  .map(p => p.replace(/(\d)(\p{L})/gu, '$1 $2').replace(/[^\p{L}\p{M}\p{N}. ]/gu, ' ').split(/\s+/).map(w => NUMBERS[w] ?? stem(w)).filter(w => w && !FILLER.has(w)).join(' '))
  .filter(Boolean).sort().join(' | ')

/** Everything the person has logged with a weight, by name, using their own corrected numbers. */
export function myFoods(s: State): Index {
  const m: Index = new Map()
  for (const f of s.foods) if (f.grams > 0 && f.name.trim()) {
    const k = 100 / f.grams
    m.set(nameKey(f.name), { label: f.name, row: [f.name, f.grams, f.kcal * k, f.protein * k, f.carbs * k, f.fat * k] })
  }
  m.delete('')
  return m
}

/** Answers a description without AI when it can: an earlier meal, or foods that are all known. */
export function recall(s: State, text: string): { items: Parsed[]; scan?: Scan } | null {
  const key = textKey(text), hit = key && s.scans.find(x => x.key === key)
  if (hit) return { items: hit.items.map(i => ({ ...i, known: true })), scan: hit }
  const items = parseFood(text, myFoods(s))
  return items.length && items.every(i => i.known) ? { items } : null
}
// Measured on 300 food photos with a memory of 40 meals: 0.83 offers about 8 in 10 repeat meals, and asks
// needlessly for about 1 new meal in 4. A needless question costs one tap and no tokens.
const SIMILAR = 0.83, SAME = 0.97
export const lookAlikes = (s: State, sig: string) => s.scans.filter(x => x.sig).map(scan => ({ scan, like: likeness(sig, scan.sig) }))
  .filter(x => x.like >= (x.scan.saved ? SIMILAR : SAME)).sort((a, b) => b.like - a.like).slice(0, 3).map(x => x.scan)

/** Uses the person's own numbers for foods they have logged before. */
export function applyMine(s: State, e: Estimate): Estimate {
  const mine = myFoods(s), r = (n: number) => Math.round(n * 10) / 10
  return { ...e, items: e.items.map(i => {
    const row = mine.get(nameKey(i.name))?.row
    if (!row || !i.grams) return i
    const k = i.grams / 100
    return { ...i, kcal: Math.round(row[2] * k), protein: r(row[3] * k), carbs: r(row[4] * k), fat: r(row[5] * k) }
  }) }
}

const bare = (i: FoodItem): FoodItem => ({ name: i.name, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat })
/** Stores an estimate, or updates it once the person has checked and saved it. */
export function remember(p: { id?: string; key?: string; sig?: string; thumb?: string; items: FoodItem[]; saved: boolean }): string {
  const id = p.id ?? uid()
  set(s => {
    const old = s.scans.find(x => x.id === id || (p.key && x.key === p.key) || (p.sig && x.sig === p.sig))
    const scan: Scan = { id: old?.id ?? id, key: p.key ?? old?.key ?? '', sig: p.sig ?? old?.sig ?? '', thumb: p.thumb ?? old?.thumb, items: p.items.map(bare), at: Date.now(), uses: old?.uses ?? 0, saved: p.saved || !!old?.saved }
    const rest = s.scans.filter(x => x.id !== scan.id)
    if (rest.length >= KEEP) rest.sort((a, b) => a.at - b.at).splice(0, rest.length - KEEP + 1)
    return { ...s, scans: [...rest, scan] }
  })
  return id
}
export const reused = (id: string) => set(s => ({ ...s, scans: s.scans.map(x => x.id === id ? { ...x, at: Date.now(), uses: x.uses + 1 } : x) }))
export const forgetMeals = () => set(s => ({ ...s, scans: [] }))

const month = () => new Date().toISOString().slice(0, 7)
export const useNow = (s: State) => s.settings.aiUse.month === month() ? s.settings.aiUse : { month: month(), calls: 0, usd: 0, free: 0 }
export const countUse = (p: { usd?: number; free?: boolean }) => set(s => {
  const u = useNow(s)
  return { ...s, settings: { ...s.settings, aiUse: { ...u, calls: u.calls + (p.free ? 0 : 1), usd: u.usd + (p.usd ?? 0), free: u.free + (p.free ? 1 : 0) } } }
})
