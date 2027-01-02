import type { DateKey, Habit, Schedule, State } from './types'
import { addDays, lastDays, range, toDate } from './dates'
import { change, isDone, streakOf, firstDay, type Unit } from './streaks'
import { dates, every, monthly } from './rhythm'
import { nextColor, uid } from './store'
import { deedsOn } from '../game/rules/signals'

/** What friends see of each other's days, and taking over their habits. No server in here: friends.ts sends and fetches it. */

/** How the last seven days went, oldest first: how many habits were kept and how many were planned. Numbers only. */
export interface Week { day: DateKey; days: [number, number][] }
/** A habit somebody shows their friends. days: the seven days up to `day`, 1 for kept. Without days it only says what the habit is. */
export interface FriendHabit { name: string; icon: string; color: number; schedule: Schedule; target: number; unit?: string; timer?: boolean; day?: DateKey; days?: string; run?: number; weeks?: boolean; months?: boolean; avoid?: boolean; ends?: DateKey }

/** Nothing is asked of a day that is paused or planned as rest, or of a habit that is skipped: and the one small thing of a first day is no habit. Such a day reads as one without plans, which a shared oath counts as kept. A day a shield saved was missed. */
const rests = (s: State, d: DateKey) => ['pause', 'rest'].includes(s.game.guards[d]?.k ?? '')
export const weekOf = (s: State, today: DateKey): Week => ({ day: today, days: lastDays(7, today).map(d => { const all = deedsOn(s, d).filter(x => !x.small), off = rests(s, d); return [all.filter(x => x.part >= 1).length, all.filter(x => x.part >= 1 || !(x.free || off || x.skip)).length] }) })
/** Whether a habit is only ever ticked by hand. What the phone or a log ticked comes from health data, app use or food, and the privacy policy promises that nobody else learns of that. */
export const byHand = (h: Habit) => h.source.kind === 'manual' && !h.past?.some(p => p.source.kind !== 'manual')
export function showHabit(s: State, h: Habit, today: DateKey): FriendHabit {
  const f: FriendHabit = { name: h.name.slice(0, 40), icon: h.icon, color: h.color, schedule: h.schedule, target: h.target, ...(h.unit && { unit: h.unit.slice(0, 12) }), ...(h.timer && { timer: true }), ...(h.avoid && { avoid: true }) }
  if (!byHand(h)) return f
  const first = firstDay(s, h), at = (d: DateKey) => streakOf(h, x => isDone(s, h, x), first, d), k = at(today); let ends = today
  if (k.current) for (let n = 1; n <= 14; n++) { ends = addDays(today, n); if (at(ends).current < k.current) break }
  return { ...f, day: today, days: lastDays(7, today).map(d => isDone(s, h, d) ? '1' : '0').join(''), run: k.current, ...(k.unit === 'week' && { weeks: true }), ...(k.unit === 'month' && { months: true }), ends }
}
/** Everything this person shows: the week, unless they said no, and the habits they ticked for it. */
export const shownBy = (s: State, today: DateKey): { week: Week | null; habits: FriendHabit[] } => ({ week: s.profile.showWeek === false ? null : weekOf(s, today), habits: s.habits.filter(h => h.share && !h.archived).slice(0, 50).map(h => showHabit(s, h, today)) })

// ---- reading what others sent. It comes from other people's devices, so nothing in it is taken as it is.
const DATE = /^\d{4}-\d\d-\d\d$/, isDay = (x: unknown): x is DateKey => typeof x === 'string' && DATE.test(x) && !isNaN(+toDate(x))
const whole = (x: unknown, lo: number, hi: number, or: number) => { const n = Number(x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : or }
/** One line of text, without anything that could turn the words around or hide something. */
const line = (x: unknown, max: number) => typeof x === 'string' ? x.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, max) : ''
/** Their seven days as the last seven of ours. Days since they last opened the app are null: nobody knows yet. */
const onto = <T,>(day: DateKey, list: T[], today: DateKey): (T | null)[] => {
  if (day >= today) return list // where they live it may be tomorrow already
  const gone = day < addDays(today, -7) ? 7 : range(day, today).length - 1
  return [...list, ...Array.from({ length: gone }, () => null)].slice(-7)
}
export function readWeek(x: unknown, today: DateKey): ([number, number] | null)[] | null {
  const w = x as Partial<Week> | null; if (!w || !isDay(w.day) || !Array.isArray(w.days) || w.days.length !== 7) return null
  return onto(w.day, w.days.map((d): [number, number] => { const of = Math.floor(whole(d?.[1], 0, 200, 0)); return [Math.floor(whole(d?.[0], 0, of, 0)), of] }), today)
}
/** A habit of a friend, ready to show: the days fitted onto ours, and a streak that has run out is gone. */
export interface Theirs extends Pick<FriendHabit, 'name' | 'icon' | 'color' | 'schedule' | 'target' | 'unit' | 'timer' | 'avoid'> { days: (boolean | null)[] | null; run: number; in: Unit }
export function readHabits(x: unknown, today: DateKey): Theirs[] {
  const seen = new Set<string>()
  return (Array.isArray(x) ? x : []).slice(0, 50).flatMap((h: Partial<Record<keyof FriendHabit, unknown>> | null): Theirs[] => {
    const name = line(h?.name, 40); if (!h || !name || seen.has(same(name))) return []
    seen.add(same(name)); const s = h.schedule as { type?: unknown; days?: unknown; times?: unknown; n?: unknown; from?: unknown; dates?: unknown } | undefined, on = Array.isArray(s?.days) ? [...new Set(s.days)].filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) < 7).sort() : [], unit = line(h.unit, 12)
    const days31 = (Array.isArray(s?.dates) ? s.dates : []).filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 31)
    const schedule: Schedule = s?.type === 'weekly' ? { type: 'weekly', times: Math.round(whole(s.times, 1, 6, 1)) } : s?.type === 'monthly' ? monthly(whole(s.times, 1, 27, 1)) : s?.type === 'every' ? every(whole(s.n, 2, 90, 2), isDay(s.from) ? s.from : today) : s?.type === 'dates' && days31.length ? dates(days31) : s?.type === 'days' && on.length ? { type: 'days', days: on } : { type: 'daily' }
    const days = isDay(h.day) && typeof h.days === 'string' && /^[01]{7}$/.test(h.days) ? onto(h.day, [...h.days].map(d => d === '1'), today) : null
    return [{ name, icon: line(h.icon, 20) || 'star', color: Math.round(whole(h.color, 1, 8, 1)), schedule, target: whole(h.target, 1, 100_000, 1), ...(unit && { unit }), ...(h.timer === true && { timer: true }), ...(h.avoid === true && { avoid: true }), days, run: days && isDay(h.ends) && h.ends >= today ? Math.floor(whole(h.run, 0, 36500, 0)) : 0, in: h.months === true ? 'month' : h.weeks === true ? 'week' : 'day' }]
  })
}

// ---- taking habits over
const same = (name: string) => name.trim().toLowerCase()
export const hasHabit = (s: State, name: string) => s.habits.some(h => !h.archived && same(h.name) === same(name))
/** Which of one's own habits would be archived if only these were left. The ones both have go on with their streak. */
export const leaves = (s: State, picked: { name: string }[]) => s.habits.filter(h => !h.archived && !picked.some(p => same(p.name) === same(h.name)))
/**
 * Adds a friend's habits. What one has already stays exactly as it is, and one that was archived comes back with its history. They are never linked to
 * anything and not shown to friends: both are the person's own choice. With `only`, all others are archived, never deleted.
 */
export function takeOver(s: State, picked: Theirs[], today: DateKey, only = false): State {
  const out = only ? new Set(leaves(s, picked).map(h => h.id)) : null; let n: State = out ? { ...s, habits: s.habits.map(h => out.has(h.id) ? { ...h, archived: true } : h) } : s
  for (const p of picked) {
    if (hasHabit(n, p.name)) continue
    const old = n.habits.find(h => h.archived && !out?.has(h.id) && same(h.name) === same(p.name)), like = { schedule: p.schedule.type === 'every' ? every(p.schedule.n, today) : p.schedule, target: p.target, unit: p.unit, timer: p.timer, avoid: p.avoid, source: { kind: 'manual' as const } }
    n = change(n, old ? { ...old, ...like, archived: undefined } : { id: uid(), name: p.name, icon: p.icon, color: nextColor(n.habits), created: today, ...like }, today)
  }
  return n
}
