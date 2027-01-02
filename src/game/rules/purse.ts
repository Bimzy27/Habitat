import type { DateKey, Habit, State } from '../../lib/types'
import { addDays, range, weekStart } from '../../lib/dates'
import { firstDay, isDone, isDue, isGuarded, streakOf } from '../../lib/streaks'
import type { Deed, Entry, Game, Guard, Reward } from './types'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The purse: gems, streak shields and streak pauses. Tokens keep a streak alive, and a shield also starts the skill tree over (tree.ts), as a pause changes people or side (become in game.ts). They never reach Power, chests or the
 * leaderboard (purse.test.ts holds them to that), and chests are only ever earned. Gems are only earned too, because jewels.ts makes them help in the game.
 * What is owned is never saved as a number. It is added up from what came in and what was spent, so two devices always agree.
 */
export type Token = 'shield' | 'pause'
const KEY = { shield: 's', pause: 'p' } as const
const sum = (g: Game, k: 'g' | 's' | 'p') => Object.values(g.ledger).reduce((a, e) => a + (e[k] ?? 0), 0)
export const gemsOf = (g: Game) => Math.max(0, sum(g, 'g') + Object.values(g.loot).reduce((a, l) => a + (l.gems ?? 0), 0))
const used = (g: Game, t: Token) => { const l = Object.values(g.guards); return t === 'shield' ? l.filter(x => x.k === 'shield').length : new Set(l.flatMap(x => x.k === 'pause' ? [x.from] : [])).size }
export const tokensOf = (g: Game, t: Token) => Math.max(0, sum(g, KEY[t]) - used(g, t))

// ---- the daily chest
/** What counts for a day: every habit that was done or could no longer wait. */
export const askedOf = (deeds: Deed[]) => deeds.filter(d => !d.small && (d.part >= 1 || !d.free))
/** A day counts once everything it asked for is done. A weekly goal that still has time asks for nothing, and a day of rest has no chest. */
export function fullDay(deeds: Deed[]) { const asked = askedOf(deeds); return asked.length > 0 && asked.every(d => d.part >= 1) }
/** One chest for each full day. It waits as long as a late tick still counts, so an evening without the app costs nothing. */
export const dailyChests = (g: Game, deedsOn: (d: DateKey) => Deed[], today: DateKey): Reward[] => !g.start ? [] : range([addDays(today, -T.backfillDays), g.start].sort()[1], today)
  .filter(d => !g.loot[`daily-${d}`] && fullDay(deedsOn(d))).map(d => ({ id: `daily-${d}`, grade: 'daily' as const, title: tr('Daily chest'), why: d === today ? tr('Every habit of today is done') : tr('For a day with every habit done') }))
const opened = (g: Game) => Object.keys(g.loot).filter(id => id.startsWith('daily-')).length
/** How many daily chests are left up to the big one, that one included. */
export const toBig = (g: Game) => T.gems.every - opened(g) % T.gems.every
/** Nothing in it is left to chance. */
export const gemsIn = (_: Reward, g: Game) => toBig(g) === 1 ? T.gems.big : T.gems.daily

// ---- buying
export const canBuy = (g: Game, t: Token): 'yes' | 'full' | 'poor' => tokensOf(g, t) >= T[t].hold ? 'full' : gemsOf(g) < T[t].price ? 'poor' : 'yes'
export const buy = (g: Game, t: Token, id: string, now: number): Game => canBuy(g, t) !== 'yes' ? g : { ...g, ledger: { ...g.ledger, [`buy-${id}`]: { g: -T[t].price, [KEY[t]]: 1, at: now } as Entry } }

// ---- earning tokens
interface Line { h: Habit; first: DateKey; done: (d: DateKey) => boolean }
const linesOf = (s: State): Line[] => s.habits.filter(h => !h.archived).map(h => { const m = new Map<DateKey, boolean>(); return { h, first: firstDay(s, h), done: d => { let x = m.get(d); if (x === undefined) m.set(d, x = isDone(s, h, d)); return x } } })
const run = (l: Line, day: DateKey, kept: (d: DateKey) => boolean) => { const k = streakOf(l.h, l.done, l.first, day, kept); return k.current * (k.unit === 'week' ? 7 : 1) }
/** The longest running streak, in days. A week that was kept counts as seven. Only the longest earns tokens, so more habits never mean more of them. */
const leadOf = (lines: Line[], s: State, day: DateKey) => Math.max(0, ...lines.map(l => run(l, day, d => isGuarded(s, d))))
export const lead = (s: State, day: DateKey) => leadOf(linesOf(s), s, day)
/** Writes down the tokens a streak has earned: one each time the longest one passes another week, or another month. Returns the same object when there is nothing new. */
export function credit(s: State, today: DateKey, now: number): Game {
  const g = s.game; if (!g.start) return g
  const lines = linesOf(s), days = range(addDays(today, -T.backfillDays - 1), today), l = days.map(d => leadOf(lines, s, d)); let ledger = g.ledger
  for (const t of ['shield', 'pause'] as const) {
    const n = T[t].every, name = `streak-${t}-`, had = Object.keys(ledger).filter(k => k.startsWith(name)).map(k => k.slice(name.length)); let marks = days.filter((_, i) => i > 0 && l[i] > l[i - 1] && Math.floor(l[i] / n) > Math.floor(l[i - 1] / n))
    // A streak from before there were tokens, or one that ticked itself for weeks, has earned its first one too, also when it broke a moment ago.
    if (!marks.length && !had.length && Math.max(...l) >= n) marks = [today]
    // A late tick can move the day a streak passed the mark. That is still the same mark.
    const near = Math.max(n - T.backfillDays, Math.floor(n / 2))
    for (const day of marks) if (!had.some(d => range(...([d, day].sort() as [DateKey, DateKey])).length - 1 <= near)) { had.push(day); ledger = { ...ledger, [name + day]: { [KEY[t]]: 1, at: now } as Entry } }
  }
  return ledger === g.ledger ? g : { ...g, ledger }
}

// ---- spending tokens
export interface Rescue { days: DateKey[]; name: string; streak: number; unit: 'day' | 'week' }
/** A streak that broke in the last few days, and the days that need a shield to bring it back. The longest one, when there are several: a shield covers every habit of its day. */
export function rescue(s: State, today: DateKey): Rescue | null {
  let best: Rescue | null = null, most = 0
  for (const l of linesOf(s)) {
    const week = l.h.schedule.type === 'weekly', days: DateKey[] = [], now = run(l, today, d => isGuarded(s, d))
    for (let d = addDays(today, -1); d >= addDays(today, -T.backfillDays) && d >= l.first; d = addDays(d, -1)) {
      if (l.done(d) || isGuarded(s, d) || (week ? weekStart(d) === weekStart(today) : !isDue(l.h, d))) continue
      days.push(d); const k = streakOf(l.h, l.done, l.first, today, x => isGuarded(s, x) || days.includes(x)), gain = k.current * (week ? 7 : 1) - now
      if (gain < T.rescue) continue
      if (gain > most) { most = gain; best = { days: [...days].reverse(), name: l.h.name, streak: k.current, unit: k.unit } }
      break
    }
  }
  return best
}
const guard = (g: Game, days: DateKey[], x: Guard): Game => ({ ...g, guards: { ...g.guards, ...Object.fromEntries(days.map(d => [d, x])) } })
export const useShields = (g: Game, days: DateKey[]): Game => { const open = days.filter(d => !g.guards[d]); return !open.length || tokensOf(g, 'shield') < open.length ? g : guard(g, open, { k: 'shield' }) }
export const pauseDays = (from: DateKey) => range(from, addDays(from, T.pause.days - 1))
export const pause = (g: Game, from: DateKey): Game => tokensOf(g, 'pause') < 1 || pauseDays(from).some(d => g.guards[d]) ? g : guard(g, pauseDays(from), { k: 'pause', from })
/** The last day of a pause that is running or about to start, or null. */
export const pausedTo = (g: Game, today: DateKey): { from: DateKey; to: DateKey } | null => { const x = Object.entries(g.guards).filter(([d, x]) => d >= today && x.k === 'pause').map(([d]) => d).sort(); return x.length ? { from: x[0], to: x[x.length - 1] } : null }
