import type { DateKey, State } from '../../lib/types'
import { range } from '../../lib/dates'
import { bank, view } from './game'
import { ownedItems, rankOf } from './gear'
import { deedsOn, streaksOf } from './signals'
import { bestStreak } from './standing'

/** What a day of the statistics can hold (the checks on private.days). The middle of all players is what is looked at there, so the few beyond it may stand still. */
const MOST = 1e15

/** One day of one player, for the analytics. Numbers only: how many habits were planned and kept, but never which ones, and no food or weight. */
export interface DayLine {
  day: DateKey; n: number; due: number; done: number; effort: number; flame: number; streak: number; level: number; power: number; wave: number; climb: number
  rank: number; items: number; opened: number; waiting: number; gold: number; app: string; platform: 'web' | 'android' | 'ios' | 'bot'
}
export function dayLine(s: State, day: DateKey, now: number, app: string, platform: DayLine['platform']): DayLine | null {
  if (!s.game.start || day < s.game.start) return null
  const g = bank(s.game, Math.max(now, s.game.at)).game, v = view(g, streaksOf(s, day), day), deeds = deedsOn(s, day), planned = deeds.filter(d => d.part >= 1 || !d.free) // a weekly goal that still has time was not missed
  return {
    day, n: range(s.game.start, day).length, due: planned.length, done: deeds.filter(d => d.part >= 1).length, effort: v.effort, flame: v.flame, streak: bestStreak(s, day).days, level: v.level, power: Math.min(MOST, v.power), wave: v.best, climb: g.climb,
    rank: rankOf(g.worn, g.title).n, items: ownedItems(g).size, opened: Object.keys(g.loot).length, waiting: v.rewards.length, gold: Math.min(MOST, Math.floor(g.gold)), app: app.slice(0, 20), platform
  }
}
