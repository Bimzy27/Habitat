import type { DateKey } from '../../lib/types'
import type { Game, Rivals, Worn } from './types'
import { addDays } from '../../lib/dates'
import type { Haul } from './dungeon'
import { weekOf } from './dungeon'
import { raceOf, type RaceId, type Side } from './races'
import { type Crew, goods, store } from './trades'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Rivals, the third goal for the weeks after everything has opened. Six champions of the other side, one after the other. Every Sunday there is a duel, and the habits of that week decide it:
 * it is won with one full day less than the person usually has, so it asks for a usual week and not for a perfect one. Three wins beat a rival, who leaves a trophy.
 * A week without a win takes nothing away, and a duel that was won waits until it is fought. Weeks and results are read from the days that are saved already.
 */
const R = T.rivals
export interface Rival { id: string; /** Which of the six, and with that the place they fight in. */ at: number; name: string; says: string; race: RaceId; worn: Worn }
const kit = (weapon: string, head: string, body: string, back: string, set: [string, string, string, string, string, string]): Worn => ({ weapon, head, body, back, shoulder: `sh-${set[0]}`, hands: `ha-${set[1]}`, wrist: `wr-${set[2]}`, waist: `wa-${set[3]}`, legs: `le-${set[4]}`, feet: `fe-${set[5]}` })
/** What the six wear, from a brawler to a crowned one. Both sides share the outfits, but never the people in them. */
const KITS: Worn[] = [
  kit('cleaver', 'viking', 'wolf', 'traveller', ['hide', 'hide', 'hide', 'hide', 'hide', 'hide']), kit('soul', 'hood', 'shadow', 'twin', ['rune', 'rune', 'rune', 'iron', 'rune', 'rune']), kit('jaw', 'skull', 'nomad', 'banner', ['dust', 'dust', 'dust', 'dust', 'dust', 'dust']),
  kit('maul', 'rotcap', 'spore', 'jar', ['gloam', 'giant', 'gloam', 'gloam', 'gloam', 'gloam']), kit('dragon', 'dragonhelm', 'scales', 'wings', ['dragon', 'cinder', 'cinder', 'champ', 'cinder', 'cinder']), kit('black', 'crown', 'paladin', 'royal', ['lion', 'lion', 'eclipse', 'eclipse', 'lion', 'eclipse'])
]
const WHO: Record<Side, [string, RaceId, string][]> = {
  maw: [
    [tr('Skarn'), 'orc', tr('At last, somebody. I was bored.')], [tr('Nixit'), 'goblin', tr('I bet my last tooth that you forget Thursday.')], [tr('Veska'), 'ogre', tr('Such a pretty promise. Shall we see it break?')],
    [tr('Grummok'), 'orc', tr('Big words. Show me a week.')], [tr('Snikkit'), 'goblin', tr('Small steps. Big knife.')], [tr('Morrowen'), 'ogre', tr('Kneel, or keep your word.')]
  ],
  dawn: [
    [tr('Dunna'), 'dwarf', tr('My wall has outlasted better than you.')], [tr('Aldrick'), 'human', tr('One promise a day. Can you match it?')], [tr('Syllane'), 'elf', tr('I have waited for centuries. You cannot wait until Sunday.')],
    [tr('Hobrand'), 'dwarf', tr('Loud boots, soft will.')], [tr('Roswyn'), 'human', tr('Show me one good week first.')], [tr('Aurelin'), 'elf', tr('The sun remembers who kept their word.')]
  ]
}
/** The trophies, the same for both sides. */
export const TROPHIES = [tr('Split Warhelm'), tr('Snapped Dagger'), tr('Torn Banner'), tr('Broken Mace'), tr('Cracked Scale Shield'), tr('Bent Crown')]
const other = (s: Side): Side => s === 'dawn' ? 'maw' : 'dawn'
/** The six he meets: always the other side of the one he is on. */
export const rivalsOf = (race?: string): Rival[] => WHO[other(raceOf(race).side)].map(([name, race, says], i) => ({ id: `rival-${i}`, at: i, name, race, says, worn: KITS[i] }))
export const rivalNow = (g: Game) => rivalsOf(g.race)[(g.rivals?.beat ?? 0) % KITS.length]

export const monday = (d: DateKey): DateKey => weekOf(Date.parse(d + 'T12:00:00Z'))
export const rivalsOpen = (effort: number, days: number) => { const full = effort / T.fullDay; return full >= R.opens || days >= R.weeks[0] * 7 && full >= R.weeks[1] }
/** The first duel is about the week he is in. */
export const firstRivals = (day: DateKey): Rivals => ({ seen: addDays(monday(day), -7), beat: 0, wins: 0 })

/** Full days in the week that begins on this Monday. A day counts as one at most, so nobody makes up for a week in a day. */
export const weekDays = (g: Game, week: DateKey) => Array.from({ length: 7 }, (_, i) => Math.min(1, (g.days[addDays(week, i)]?.e ?? 0) / T.fullDay))
export const weekSum = (g: Game, week: DateKey) => { const n = weekDays(g, week).reduce((a, x) => a + x, 0); return Math.round(n * 100) / 100 }
/** What it takes to win: one full day less than usual, going by the three weeks before. Somebody who had none starts with one. */
export const needIn = (g: Game, week: DateKey) => { const usual = [1, 2, 3].reduce((a, i) => a + weekSum(g, addDays(week, -7 * i)), 0) / 3; return Math.max(R.least, Math.min(R.most, Math.round(usual) - R.less)) }
export interface DuelView { rival: Rival; wins: number; /** this week */ sum: number; need: number; enough: boolean; /** the week of a duel that can be fought now */ ready: DateKey | null; /** days until Sunday, 0 on the day itself */ days: number; /** this week is fought already */ over: boolean }
export function duelOf(g: Game, today: DateKey): DuelView | null {
  const r = g.rivals; if (!r) return null
  const week = monday(today), sum = weekSum(g, week), need = needIn(g, week), days = Math.max(0, Math.round((Date.parse(addDays(week, 6)) - Date.parse(today)) / 86400e3)); let ready: DateKey | null = null
  for (let w = addDays(r.seen, 7), i = 0; w <= week && i < 60; w = addDays(w, 7), i++) if ((w < week || days === 0) && weekSum(g, w) >= needIn(g, w)) { ready = w; break }
  return { rival: rivalNow(g), wins: r.wins, sum, need, enough: sum >= need, ready, days, over: r.seen >= week }
}
/** Fights the duel that waits. It is won already, by the habits of its week. */
export function duel(f: Crew, rate: number, today: DateKey, now: number): { g: Game; rival: Rival; beaten: boolean; trophy: number; wins: number; haul: Haul } | null {
  const { g } = f, v = duelOf(g, today), r = g.rivals; if (!v?.ready || !r) return null
  const wins = r.wins + 1, beaten = wins >= R.wins, hours = beaten ? R.beaten : R.won, haul: Haul = { gold: Math.round(rate * hours), mats: goods(f, hours) }
  return { rival: v.rival, beaten, trophy: r.beat % KITS.length, wins, haul, g: { ...g, gold: g.gold + haul.gold, trades: store(g, haul.mats), rivals: { ...r, seen: v.ready, wins: beaten ? 0 : wins, beat: r.beat + (beaten ? 1 : 0), ...(beaten && { won: [...r.won ?? [], now] }) } } }
}
export function duelAll(f: Crew, rate: number, today: DateKey, now: number): Game { let g = f.g; for (let i = 0; i < 60; i++) { const x = duel({ ...f, g }, rate, today, now); if (!x) break; g = x.g } return g }
/** Two devices: whichever got further. */
export function joinRivals(a: Rivals | null | undefined, b: Rivals | null | undefined): Rivals | null {
  if (!a || !b) return a ?? b ?? null
  return (b.beat - a.beat || b.wins - a.wins || b.seen.localeCompare(a.seen)) > 0 ? b : a
}
