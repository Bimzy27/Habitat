import type { DateKey, State } from '../../lib/types'
import { addDays, midnight } from '../../lib/dates'
import { firstDay, isDone, streakOf } from '../../lib/streaks'
import { markAt } from './deeds'
import { bank, view } from './game'
import { ITEM, slotsFor } from './items'
import { raceOf, readRace, type RaceId, type Side } from './races'
import { streaksOf } from './signals'
import { type Arm, isArm } from './stances'
import { readArtifact } from './artifact'
import { readOath } from './oath'
import { lookOf } from './wardrobe'
import { plateOf, readPlate } from './invite'
import { readSigil, sigilOf } from './weekly'
import { frameOf, readFrame } from './war'
import { bondOf, readBond } from './bond'
import type { Look, Slot } from './types'

/** What other players see of a hero. Game facts only: no habit names, no food, no weight. */
export interface Standing { /** The day the hero or the first habit began. No streak can be longer, and the server holds it against its own clock. Nobody else gets to see it. */ since?: DateKey; race: RaceId; level: number; power: number; wave: number; streak: number; best: number; ends: string; worn: Look; book: number } // book: the highest mark in the Book of Deeds, in percent
/** A player as the leaderboard shows them. */
export interface Player extends Omit<Standing, 'ends'> { name: string; side: Side; renown: number; place: number | null; joined: string; me: boolean; listed?: boolean; bot?: boolean }

/** The longest streak that is running now, in days, and when it breaks if nothing more is done. A week that was kept counts as seven days. */
export function bestStreak(s: State, today: DateKey) {
  let days = 0, best = 0, ends = today
  for (const h of s.habits) {
    if (h.archived) continue
    const first = firstDay(s, h), at = (d: DateKey) => streakOf(h, x => isDone(s, h, x), first, d), k = at(today), each = k.unit === 'week' ? 7 : 1; best = Math.max(best, k.best * each)
    if (!k.current || k.current * each < days) continue
    let end = today; for (let n = 1; n <= 14; n++) { end = addDays(today, n); if (at(end).current < k.current) break }
    if (k.current * each > days || end > ends) { days = k.current * each; ends = end }
  }
  return { days, best, ends }
}
/** The day this player's story began, by the hero or by the oldest thing ticked. */
export const sinceOf = (s: State, today: DateKey): DateKey => [s.game.start ?? today, ...s.habits.map(h => firstDay(s, h))].reduce((a, b) => b < a ? b : a, today)
/** Before there were stances the way of fighting stood beside the name. The server still asks for one and older apps still show it, so everyone sends this. */
const STYLE = 'heavy'
export function standing(s: State, today: DateKey, now: number): Standing & { style: string } {
  const g = bank(s.game, Math.max(now, s.game.at)).game, v = view(g, streaksOf(s), today), k = bestStreak(s, today), sigil = sigilOf(g), plate = plateOf(g), frame = frameOf(g), bond = bondOf(g)
  // A day of grace: a habit that ticks itself is only seen the next time the app opens.
  return { race: raceOf(g.race).id, style: STYLE, level: v.level, power: Math.min(MOST, v.power), wave: v.wave, streak: k.days, best: k.best, ends: midnight(addDays(k.ends, k.days ? 1 : 0)).toISOString(), worn: { ...lookOf(g), ...(sigil && { sigil }), ...(plate && { plate }), ...(frame && { frame: String(frame) }), ...(bond && { bond }) }, book: g.deeds ?? 0, since: sinceOf(s, today) }
}

/** The most Power the server takes (the check on `power`): a greater number would be refused, and with it everything else about him. */
export const MOST = 1e36
/** The same sum as private.renown in the database: evenly rising with real strength, plus 1% for each day of the streak, up to 100. */
export const renownOf = (power: number, streak: number) => Math.round(100 * Math.cbrt(Math.max(0, power) / 100) * (1 + Math.min(100, Math.max(0, streak)) / 100))

const count = (x: unknown) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? n : 0 }
/** Somebody else's outfit, with only what exists in it. */
export function readWorn(from: unknown): Look {
  const worn: Look = {}, x = (from ?? {}) as Record<string, unknown>
  for (const [k, id] of Object.entries(x)) if (typeof id === 'string' && Object.hasOwn(ITEM, id)) { if (slotsFor(ITEM[id]).includes(k as Slot)) worn[k as Slot] = id; else if (k === 'weapon' && isArm(ITEM[id].slot)) worn[ITEM[id].slot as Arm] ??= id } // older apps have one place for every weapon
  const oath = readOath(x.oath); if (oath) worn.oath = oath
  const artifact = readArtifact(x.artifact); if (artifact) worn.artifact = artifact
  const sigil = readSigil(x.sigil); if (sigil) worn.sigil = sigil
  const plate = readPlate(x.plate); if (plate) worn.plate = plate
  const frame = readFrame(x.frame); if (frame) worn.frame = frame
  const bond = readBond(x.bond); if (bond) worn.bond = bond
  if (x.as === 'm' || x.as === 'f') worn.as = x.as
  return worn
}
/** Entries come from other people's devices, so nothing in them is taken as it is. */
export function readPlayer(x: Record<string, unknown> | null | undefined): Player | null {
  if (!x || typeof x.name !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(x.name)) return null
  const race = readRace(x.race, x.side), worn = readWorn(x.worn)
  return { name: x.name, race: race.id, side: race.side, level: count(x.level) || 1, power: count(x.power), wave: count(x.wave) || 1, streak: count(x.streak), best: count(x.best), renown: count(x.renown), place: count(x.place) || null, joined: String(x.joined ?? ''), me: x.me === true, listed: x.listed !== false, bot: x.bot === true, worn, book: markAt(count(x.book)) }
}
