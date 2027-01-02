import type { DateKey } from '../../lib/types'
import type { Game, Weekly } from './types'
import { addDays } from '../../lib/dates'
import { monday, weekSum } from './rivals'
import { TUNING as T } from './tuning'
import { stepOf } from './weeklevel'
import { tr } from '../../lib/words'

/**
 * The weekly challenge, asked for by the owner: a theme each week from Monday to Sunday, the same one for everybody, with a sigil for the nameplate as its prize. What it gives is a level (weeklevel.ts) with small bonuses, never Power at once.
 * How much a goal asks follows from the person's own last three weeks, so it is never more than they usually do. A week that is missed costs nothing, and its theme comes round again.
 * A sigil won again turns bronze, then silver, then gold. Everything is read from days and rewards that are saved already, so only what was won has to be kept.
 */
const W = T.weekly
type Aim = 'full' | 'row' | 'weekend' | 'days' | 'chests' | 'daily' | 'runs'
export interface Theme { id: string; name: string; aim: Aim }
/** In the order they come. Neighbours ask for different things. Ids are saved, so only ever add to the end: then only the weeks still to come move. */
export const THEMES: Theme[] = [
  { id: 'wolf', name: tr('The Wolf'), aim: 'row' }, { id: 'anvil', name: tr('The Anvil'), aim: 'full' }, { id: 'axes', name: tr('The Twin Axes'), aim: 'weekend' }, { id: 'serpent', name: tr('The Serpent'), aim: 'runs' },
  { id: 'stag', name: tr('The Stag'), aim: 'days' }, { id: 'dragon', name: tr('The Dragon'), aim: 'daily' }, { id: 'crown', name: tr('The Crown'), aim: 'chests' }, { id: 'comet', name: tr('The Comet'), aim: 'row' },
  { id: 'moon', name: tr('Sun and Moon'), aim: 'weekend' }, { id: 'skull', name: tr('The Black Skull'), aim: 'runs' }, { id: 'tower', name: tr('The Watchtower'), aim: 'days' }, { id: 'oak', name: tr('The Oak'), aim: 'full' }
]
const FIRST = '2026-12-28', weeksTo = (w: DateKey) => Math.round((Date.parse(w) - Date.parse(FIRST)) / (7 * 86400e3)), N = THEMES.length
export const themeOf = (week: DateKey) => THEMES[(weeksTo(week) % N + N) % N]
/** How many weeks until a theme comes round, 0 for the one that is on. */
export const weeksUntil = (id: string, today: DateKey) => ((THEMES.findIndex(x => x.id === id) - weeksTo(monday(today))) % N + N) % N

export const firstWeekly = (day: DateKey): Weekly => ({ from: monday(day), won: {} })

const week = (w: DateKey) => Array.from({ length: 7 }, (_, i) => addDays(w, i)), did = (g: Game, d: DateKey) => (g.days[d]?.e ?? 0) > 0
const active = (g: Game, w: DateKey) => week(w).filter(d => did(g, d)).length
/** What the last three weeks usually held, rounded down and within bounds. Weeks before the game began do not count against anyone. */
function usual(g: Game, w: DateKey, count: (g: Game, w: DateKey) => number, most: number) {
  const l = [1, 2, 3].map(i => addDays(w, -7 * i)).filter(x => !!g.start && addDays(x, 6) >= g.start).map(x => count(g, x))
  return Math.max(W.least, Math.min(most, Math.floor(l.reduce((a, x) => a + x, 0) / (l.length || 1))))
}
/** The longest run of full days. A day on which nothing was due does not break it, and does not count either. */
function longest(g: Game, w: DateKey) { let n = 0, best = 0; for (const d of week(w)) { const x = g.days[d]; if ((x?.e ?? 0) >= T.fullDay) best = Math.max(best, ++n); else if (!x?.r) n = 0 } return best }
const inWeek = (at: number, w: DateKey) => { const from = Date.parse(w + 'T00:00:00'); return at >= from && at < Date.parse(addDays(w, 7) + 'T00:00:00') }
const loot = (g: Game, name: string, is: (id: string, at: number) => boolean) => Object.entries(g.loot).filter(([id, l]) => id.startsWith(name) && is(id, l.at)).length

export interface Goal { theme: Theme; week: DateKey; aim: Aim; says: string; n: number; need: number; done: boolean }
const SAYS: Record<Aim, (n: number) => string> = {
  full: n => tr('{n} full day of habits|{n} full days of habits', { n }), row: n => tr('{n} full day in a row|{n} full days in a row', { n }), weekend: () => tr('Habits on Saturday and Sunday'), days: n => tr('Habits on {n} day|Habits on {n} different days', { n }),
  chests: n => tr('Open {n} chest from your habits|Open {n} chests from your habits', { n }), daily: n => tr('Open {n} daily chest|Open {n} daily chests', { n }), runs: n => tr('{n} dungeon run|{n} dungeon runs', { n })
}
/** What a week asks for and how far he is. Dungeons that were still shut in that week ask for full days instead. */
export function goalOf(g: Game, w: DateKey): Goal {
  const theme = themeOf(w), aim: Aim = theme.aim === 'runs' && (!g.delve || g.weekly?.shut === w) ? 'full' : theme.aim, full = (most: number) => usual(g, w, weekSum, most); let n = 0, need = 0
  switch (aim) {
    case 'full': need = full(W.most); n = Math.floor(weekSum(g, w)); break
    case 'row': need = full(W.row); n = longest(g, w); break
    case 'days': need = usual(g, w, active, W.most); n = active(g, w); break
    // A day of rest is kept as well, but a week with nothing in it is not.
    case 'weekend': need = 2; n = Math.min(active(g, w), [5, 6].filter(i => { const d = addDays(w, i); return did(g, d) || !!g.days[d]?.r }).length); break
    case 'daily': need = full(W.daily); n = loot(g, 'daily-', id => monday(id.slice(6)) === w); break
    case 'chests': need = Math.max(1, Math.floor(full(W.most) * T.fullDay / T.effortPerChest)); n = loot(g, 'chest-', (_, at) => inWeek(at, w)); break
    case 'runs': need = full(W.runs); n = (g.delve?.runs ?? []).filter(r => inWeek(r.at, w)).length
  }
  const done = n >= need || !!g.weekly?.won[theme.id]?.includes(w)
  return { theme, week: w, aim, says: SAYS[aim](need), n: done ? need : n, need, done }
}
/** The challenge of this week. days: how many are left, today included. */
export const weeklyOf = (g: Game, today: DateKey) => { const w = monday(today); return { ...goalOf(g, w), days: 7 - Math.round((Date.parse(today) - Date.parse(w)) / 86400e3) } }

const count = (x: Weekly) => Object.values(x.won).reduce((a, l) => a + l.length, 0)
/** Writes down what was won, this week and in the last ones, because a phone may only bring in its steps on Monday. The first sigil goes on by itself. Called with noteDeed(), returns the same object when there is nothing new. */
export function noteWeek(g: Game, today: DateKey): Game {
  if (!g.weekly) return g
  let x = g.weekly; const now = monday(today)
  if (!g.delve && themeOf(now).aim === 'runs' && x.shut !== now) x = { ...x, shut: now }
  for (let i = W.back; i >= 0; i--) { const w = addDays(now, -7 * i); if (w < x.from) continue; const t = themeOf(w).id, had = x.won[t] ?? []; if (!had.includes(w) && goalOf({ ...g, weekly: x }, w).done) x = { ...x, won: { ...x.won, [t]: [...had, w] }, wear: x.wear ?? t } }
  return x === g.weekly ? g : { ...g, weekly: x }
}
/** Won, but not looked at yet. */
export const freshSigil = (g: Game) => !!g.weekly && count(g.weekly) > (g.weekly.seen ?? 0)
export const lookAtSigils = (g: Game): Game => freshSigil(g) ? { ...g, weekly: { ...g.weekly!, seen: count(g.weekly!) } } : g
export const hasSigil = (g: Game, id: string) => !!g.weekly?.won[id]?.length
/** Puts a sigil on the nameplate, or takes it off when it is there. */
export const wearSigil = (g: Game, id: string): Game => !hasSigil(g, id) ? g : { ...g, weekly: { ...g.weekly!, wear: g.weekly!.wear === id ? '' : id } }

/** What a step is called, from bronze on. Always said as a word too, never by the colour alone. */
export const METALS = ['', '', tr('Bronze@rank'), tr('Silver@rank'), tr('Gold@rank')]
/** As it is drawn and as others get it: "wolf", then "wolf-2" in bronze, "wolf-3" in silver and "wolf-4" in gold. */
export const formOf = (g: Game, id: string) => { const n = stepOf(g, id); return n > 1 ? `${id}-${n}` : id }
export const sigilOf = (g: Game) => { const id = g.weekly?.wear; return id && hasSigil(g, id) ? formOf(g, id) : '' }
const split = (s: unknown) => { const m = typeof s === 'string' ? /^([a-z]{1,12})(-[234])?$/.exec(s) : null, t = m && THEMES.find(x => x.id === m[1]); return t ? { t, form: t.id + (m![2] ?? '') } : null }
/** Other people's come from their devices, so only what exists gets through. */
export const readSigil = (s: unknown) => split(s)?.form ?? ''
export const sigilName = (s?: string) => { const x = split(s), m = METALS[+(x?.form.split('-')[1] ?? 0)]; return !x ? '' : m ? `${x.t.name}, ${m}` : x.t.name }

/** Two devices: everything either of them won. What is worn follows the one used last. */
export function joinWeekly(own: Weekly | null | undefined, other: Weekly | null | undefined): Weekly | null {
  if (!own || !other) return own ?? other ?? null
  const ids = [...new Set([...Object.keys(own.won), ...Object.keys(other.won)])].sort(), shut = [own.shut, other.shut].filter(Boolean).sort().at(-1), wear = own.wear ?? other.wear, seen = Math.max(own.seen ?? 0, other.seen ?? 0)
  return { from: own.from < other.from ? own.from : other.from, won: Object.fromEntries(ids.map(id => [id, [...new Set([...own.won[id] ?? [], ...other.won[id] ?? []])].sort()])), ...(shut && { shut }), ...(wear !== undefined && { wear }), ...(seen && { seen }) }
}
