import type { DateKey, Habit } from '../lib/types'
import type { RaceId } from '../game/rules/races'
import { TEMPLATES } from '../lib/store'
import { every, monthly } from '../lib/rhythm'

/**
 * The bots: pretend players with habits of their own, who play by the real rules (play.ts). They fill the leaderboard while the game is tested,
 * and show whether habits and progress fit together (report.ts). The database marks every one of them, so they are never mistaken for people.
 * To add one, add a line. Never change the id of one that plays already. Changing how it lives only changes the days still to come.
 */
type T = Omit<Habit, 'id' | 'created' | 'color'>
const own = (name: string, icon: string, schedule: Habit['schedule'], target = 1, unit?: string): T => ({ name, icon, schedule, target, unit, source: { kind: 'manual' } })
const [stretch, lift, food, water, stroll, read, sleep, calm] = TEMPLATES
/** The same three with something linked to them, by the person's own choice. */
const gym: T = { ...lift, source: { kind: 'workout', group: 'gym' } }
const bend: T = { ...stretch, name: 'Stretch with Bend', source: { kind: 'app', packageName: 'com.bowerydigital.bend', appName: 'Bend', minMinutes: 3 } }, walk: T = { ...stroll, target: 8000, unit: 'steps', source: { kind: 'steps' } }
const run: T = { name: 'Run', icon: 'bike', schedule: { type: 'weekly', times: 2 }, target: 1, source: { kind: 'workout', group: 'cardio' } }
const study = own('Study', 'book', { type: 'days', days: [0, 1, 2, 3, 4] }), guitar = own('Guitar', 'book', { type: 'daily' }), pages = own('Read 20 pages', 'book', { type: 'daily' }, 20, 'pages')
const plants = own('Water the plants', 'water', every(3, '2026-12-01')), parents = own('Call my parents', 'heart', monthly(4)), smoke: T = { ...own('No cigarettes', 'star', { type: 'daily' }), avoid: true }
/** The same habit, ticked by hand by someone without the Android app. */
const hand = (t: T): T => ({ ...t, source: { kind: 'manual' } })

export interface Bot {
  id: string; name: string; race: RaceId
  as?: 'f' // a woman. Dark elves among them are anyway
  who: string // what kind of player this is, in a few words
  before: number // days between their first day and LAUNCH, so the board starts with old and new players
  habits: T[]
  keep: number // the chance that a planned habit gets done
  weekend?: number // times this on Saturday and Sunday
  life?: (n: number) => number // times this on their n-th day. 0 means they do not open the app at all
  hours: number[] // when they open the app
  late?: number // the share of ticks they only remember the next morning
  opens?: 'all' | 'never' // chests
  spends?: 'well' | 'gear' | 'never' // everything there is to spend on, only the best outfit, or nothing
  climbs?: boolean // sets out again when the game suggests it
  vows?: string[] // always under these, instead of trying them all
  artifact?: 'axe' | 'bow' | 'staff' // the artifact weapon they take. Without one it follows from their id
  edits?: { on: number; i: number; to: Partial<T> | null }[] // changes habit i on the n-th day, makes it if there is none, or deletes it with null
}
/** The day the bots went live. */
export const LAUNCH: DateKey = '2026-12-28'
const away = (from: number, to: number) => (n: number) => n >= from && n <= to ? 0 : 1

export const BOTS: Bot[] = [
  { id: 'steady', name: 'Halvard', race: 'human', who: 'Steady, five habits', before: 40, habits: [bend, gym, food, water, walk], keep: .92, hours: [7.5, 13, 20.5], climbs: true },
  { id: 'perfect', name: 'NeverMissed', race: 'stoneborn', who: 'Never misses anything', before: 45, habits: [bend, gym, food, water, walk], keep: 1, hours: [6.5, 12.5, 21] },
  { id: 'perfect-climber', name: 'Ashka_Vey', race: 'ogre', who: 'Never misses, sets out again', before: 45, habits: [bend, gym, food, water, walk], keep: 1, hours: [6.5, 12.5, 21], climbs: true },
  { id: 'half', name: 'Tomkin', race: 'human', who: 'Keeps about half', before: 40, habits: [bend, gym, food, water, walk], keep: .5, hours: [9, 21] },
  { id: 'third', name: 'Wrenna', race: 'elf', as: 'f', who: 'Keeps about a third', before: 30, habits: [bend, food, water, walk], keep: .33, hours: [21.5] },
  { id: 'idle', name: 'Snorri', race: 'dwarf', who: 'Opens the app, does no habits', before: 30, habits: [bend, food, read], keep: 0, hours: [9, 20] },
  { id: 'one', name: 'OneThing', race: 'orc', who: 'A single habit', before: 35, habits: [hand(read)], keep: .9, hours: [22] },
  { id: 'eight', name: 'Zikka', race: 'goblin', as: 'f', who: 'Eight habits at once', before: 35, habits: [bend, gym, food, water, walk, read, sleep, calm], keep: .9, hours: [7, 12.5, 18, 22.5], climbs: true },
  { id: 'too-many', name: 'Brakk', race: 'minotaur', who: 'Starts nine habits, burns out', before: 32, habits: [bend, gym, food, water, walk, read, sleep, calm, run], keep: .95, life: n => Math.max(.15, 1 - n * .04), hours: [7, 13, 21] },
  { id: 'gym-only', name: 'Morgath', race: 'orc', who: 'Only the gym, 3 times a week', before: 35, habits: [gym], keep: .95, hours: [19] },
  { id: 'runner', name: 'Lirael_S', race: 'elf', as: 'f', who: 'Runs and walks, weekly goals', before: 28, habits: [run, walk, bend], keep: .85, hours: [7, 19.5] },
  { id: 'student', name: 'Pip', race: 'goblin', who: 'Busy on weekdays, off at weekends', before: 25, habits: [study, guitar, sleep], keep: .9, weekend: .35, hours: [8, 17.5, 22] },
  { id: 'weekend', name: 'Sable', race: 'hollow', as: 'f', who: 'Best at weekends', before: 25, habits: [gym, walk, food, guitar], keep: .45, weekend: 2, hours: [10, 20] },
  { id: 'holiday', name: 'Corwin', race: 'human', who: 'Strong, then ten days away', before: 38, habits: [bend, food, water, walk], keep: .92, life: away(22, 31), hours: [8, 21] },
  { id: 'fading', name: 'Yrsa', race: 'dwarf', as: 'f', who: 'Starts well, slowly stops', before: 30, habits: [bend, water, walk, calm], keep: .95, life: n => n > 40 ? 0 : 1 - n / 45, hours: [8, 21] },
  { id: 'growing', name: 'Kestrel', race: 'thornwood', as: 'f', who: 'Starts weak, gets better', before: 35, habits: [bend, water, read, sleep], keep: .95, life: n => Math.min(1, .3 + n * .02), hours: [8, 22] },
  { id: 'quit', name: 'Gribble', race: 'troll', who: 'Quits after four days', before: 20, habits: [bend, food, water], keep: .8, life: n => n > 4 ? 0 : 1, hours: [12, 21] },
  { id: 'late', name: 'Oshrak', race: 'hollow', who: 'Ticks things off the next morning', before: 22, habits: [hand(bend), water, read, sleep], keep: .88, late: .5, hours: [8, 20] },
  { id: 'hoarder', name: 'Dagny', race: 'stoneborn', as: 'f', who: 'Never opens a chest', before: 20, habits: [bend, food, water, walk], keep: .88, opens: 'never', spends: 'never', hours: [9, 21] },
  { id: 'casual-gear', name: 'Mirelle', race: 'ogre', who: 'Wears the best, ignores upgrades', before: 30, habits: [bend, gym, food, water, walk], keep: .92, spends: 'gear', hours: [7.5, 20.5] },
  { id: 'web', name: 'Alden', race: 'human', who: 'Ticks everything by hand', before: 14, habits: [hand(bend), hand(gym), hand(food), water], keep: .85, hours: [8, 13, 21] },
  { id: 'reader', name: 'Quillon', race: 'thornwood', who: 'Focus habits only', before: 14, habits: [pages, calm, guitar], keep: .9, hours: [7, 22] },
  { id: 'tinkerer', name: 'Maren', race: 'whisker', as: 'f', who: 'Makes own habits and keeps changing them', before: 30, habits: [stretch, pages, water], keep: .93, hours: [8, 13, 21], edits: [
    { on: 6, i: 0, to: bend }, { on: 10, i: 3, to: own('Cold shower', 'water', { type: 'daily' }) }, { on: 13, i: 1, to: { target: 30 } }, { on: 17, i: 0, to: hand(stretch) }, { on: 20, i: 2, to: null }, { on: 22, i: 4, to: guitar }, { on: 25, i: 3, to: { schedule: { type: 'weekly', times: 3 } } }] },
  { id: 'rhythms', name: 'Ilvane', race: 'elf', who: 'Every third day, four times a month, and no cigarettes', before: 28, habits: [smoke, plants, parents], keep: .88, hours: [8, 20.5], climbs: true },
  { id: 'new-keen', name: 'Rukka', race: 'minotaur', as: 'f', who: 'New and keen', before: 2, habits: [bend, food, water, walk], keep: .93, hours: [7, 12, 21], climbs: true },
  { id: 'new-average', name: 'Thessaly', race: 'whisker', as: 'f', who: 'New, average', before: 0, habits: [bend, water, read], keep: .7, hours: [9, 21.5] },
  { id: 'new-shaky', name: 'Fizzwick', race: 'troll', who: 'New, not sure yet', before: 0, habits: [gym, food, walk], keep: .55, hours: [20.5] }
]
