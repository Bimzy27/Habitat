import type { DateKey, Habit, State } from '../../lib/types'
import { addDays, range, today as now } from '../../lib/dates'
import { firstDay, type Hold, holds, isDone, isDue, streakOf, type Unit } from '../../lib/streaks'
import { isGoal, spanOf } from '../../lib/rhythm'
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
const run = (l: Line, day: DateKey, kept: (d: DateKey) => Hold) => { const k = streakOf(l.h, l.done, l.first, day, kept); return k.current * k.per }
/** What was paid for with a token. Rest and skipped days are free, so they hold only the number a person sees: they open no door and earn no token. */
const paid = (s: State, d: DateKey): Hold => { const k = s.game.guards[d]?.k; return k === 'half' ? k : k === 'shield' || k === 'pause' }
/** The longest running streak, in days. A week that was kept counts as seven, a month as StreakInfo says. Only the longest earns tokens, so more habits never mean more of them. */
const leadOf = (lines: Line[], s: State, day: DateKey) => Math.max(0, ...lines.map(l => run(l, day, d => paid(s, d))))
export const lead = (s: State, day: DateKey) => leadOf(linesOf(s), s, day)
/** The same as the person sees it, with rest and skipped days. */
export const longestShown = (s: State, day = now()) => Math.max(0, ...linesOf(s).map(l => run(l, day, d => holds(s, l.h, d))))
const GIFT = 'start-shield', TOLD = 'shields-told'
/** The shields everybody begins with, until it was said. */
export const freshGift = (g: Game) => !!g.ledger[GIFT] && !g.ledger[TOLD]
export const toldGift = (g: Game, now: number): Game => freshGift(g) ? { ...g, ledger: { ...g.ledger, [TOLD]: { at: now } } } : g
/** Writes down the tokens a streak has earned: one each time the longest one passes another week, or another month. Returns the same object when there is nothing new. */
export function credit(s: State, today: DateKey, now: number): Game {
  const g = s.game; if (!g.start) return g
  const lines = linesOf(s), days = range(addDays(today, -T.backfillDays - 1), today), l = days.map(d => leadOf(lines, s, d)); let ledger = g.ledger
  // Two shields to begin with, so that the first bad day costs nothing. They come with the second day that was kept.
  if (!ledger[GIFT] && (Math.max(...l) >= 2 || Object.values(g.days).filter(d => d.e).length >= 2)) ledger = { ...ledger, [GIFT]: { s: T.shield.start, at: now } }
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
/** id: the habit. */
export interface Rescue { id: string; days: DateKey[]; name: string; streak: number; unit: Unit; per: number }
/** A streak that broke in the last few days, and the days that need a shield to bring it back. The longest one, when there are several: a shield covers every habit of its day. */
export function rescue(s: State, today: DateKey): Rescue | null {
  let best: Rescue | null = null, most = 0
  for (const l of linesOf(s)) {
    const goal = l.h.schedule, days: DateKey[] = [], now = run(l, today, d => holds(s, l.h, d))
    for (let d = addDays(today, -1); d >= addDays(today, -T.backfillDays) && d >= l.first; d = addDays(d, -1)) {
      if (l.done(d) || holds(s, l.h, d) || (isGoal(goal) ? spanOf(goal, d)[0] === spanOf(goal, today)[0] : !isDue(l.h, d))) continue
      days.push(d); const k = streakOf(l.h, l.done, l.first, today, x => holds(s, l.h, x) || days.includes(x)), gain = k.current * k.per - now
      if (gain < T.rescue) continue
      if (gain > most) { most = gain; best = { id: l.h.id, days: [...days].reverse(), name: l.h.name, streak: k.current, unit: k.unit, per: k.per } }
      break
    }
  }
  return best
}
/**
 * What the shields can do about it. One lies on each missed day, the latest first. When they do not reach back to the streak, each day without one costs half of it, so it goes on shorter.
 * Null when there is no shield, or when nothing worth having would be left.
 */
export interface Mend { shields: DateKey[]; halves: DateKey[]; streak: number }
export function mend(s: State, r: Rescue, today: DateKey): Mend | null {
  const l = linesOf(s).find(l => l.h.id === r.id), n = Math.min(r.days.length, tokensOf(s.game, 'shield')); if (!l || !n) return null
  const shields = r.days.slice(-n), halves = r.days.slice(0, -n), k = streakOf(l.h, l.done, l.first, today, x => shields.includes(x) || (halves.includes(x) ? 'half' : holds(s, l.h, x)))
  return halves.length && k.current * r.per - run(l, today, d => holds(s, l.h, d)) < T.rescue ? null : { shields, halves, streak: k.current }
}
export const useMend = (g: Game, m: Mend): Game => { const n = useShields(g, m.shields); return n === g ? g : guard(n, m.halves.filter(d => !n.guards[d]), { k: 'half' }) }
/** A streak that broke too long ago for a shield, in the last month: its habit and how long it was. */
export function outOfReach(s: State, today: DateKey): { id: string; name: string; end: DateKey } | null {
  for (const l of linesOf(s)) {
    const k = streakOf(l.h, l.done, l.first, today, d => holds(s, l.h, d)), r = k.runs[k.runs.length - 1], end = r?.[r.length - 1]
    if (!k.current && r && r.length >= T.rescue && end < addDays(today, -T.backfillDays - 1) && end >= addDays(today, -30)) return { id: l.h.id, name: l.h.name, end }
  }
  return null
}
const guard = (g: Game, days: DateKey[], x: Guard): Game => ({ ...g, guards: { ...g.guards, ...Object.fromEntries(days.map(d => [d, x])) } })
export const useShields = (g: Game, days: DateKey[]): Game => { const open = days.filter(d => !g.guards[d]); return !open.length || tokensOf(g, 'shield') < open.length ? g : guard(g, open, { k: 'shield' }) }
export const pauseDays = (from: DateKey) => range(from, addDays(from, T.pause.days - 1))
export const pause = (g: Game, from: DateKey): Game => tokensOf(g, 'pause') < 1 || pauseDays(from).some(d => g.guards[d]) ? g : guard(g, pauseDays(from), { k: 'pause', from })
/** The last day of a pause that is running or about to start, or null. */
export const pausedTo = (g: Game, today: DateKey): { from: DateKey; to: DateKey } | null => { const x = Object.entries(g.guards).filter(([d, x]) => d >= today && x.k === 'pause').map(([d]) => d).sort(); return x.length ? { from: x[0], to: x[x.length - 1] } : null }

// ---- planned rest
/** It costs nothing and gives nothing: streaks wait, reminders stay quiet, and habits done anyway count as ever. A day with a shield or a pause on it keeps that. */
export const restLeft = (g: Game, year: string) => Math.max(0, T.rest - Object.entries(g.guards).filter(([d, x]) => x.k === 'rest' && d.slice(0, 4) === year).length)
export const restDays = (g: Game, from: DateKey, to: DateKey) => range(from, to).filter(d => !g.guards[d])
export const canRest = (g: Game, from: DateKey, to: DateKey) => { const l = restDays(g, from, to); return l.length > 0 && [from, to].every(x => l.filter(d => d.slice(0, 4) === x.slice(0, 4)).length <= restLeft(g, x.slice(0, 4))) }
/** From yesterday at the earliest, because nobody plans to fall ill. */
export const rest = (g: Game, from: DateKey, to: DateKey, today: DateKey): Game => from < addDays(today, -1) || !canRest(g, from, to) ? g : guard(g, restDays(g, from, to), { k: 'rest', from })
/** The rest that is running, or else the next one. */
export const restingTo = (g: Game, today: DateKey): { from: DateKey; to: DateKey } | null => { const l = Object.entries(g.guards).filter(([d, x]) => d >= today && x.k === 'rest').sort(([a], [b]) => a < b ? -1 : 1), x = l[0]?.[1], from = x && 'from' in x ? x.from : null; return from ? { from, to: l.filter(([, x]) => 'from' in x && x.from === from).pop()![0] } : null }
/** Back earlier than planned. The days that are left go back into the year. */
export const endRest = (g: Game, today: DateKey): Game => { const r = restingTo(g, today); return r ? { ...g, guards: Object.fromEntries(Object.entries(g.guards).filter(([d, x]) => d < today || x.k !== 'rest' || x.from !== r.from)) } : g }
