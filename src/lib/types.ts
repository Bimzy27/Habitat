import type { Game } from '../game/rules/types'
export type DateKey = string // YYYY-MM-DD, always the phone's local date
export type Schedule =
  | { type: 'daily' }
  | { type: 'days'; days: number[] } // 0 = Monday … 6 = Sunday
  | { type: 'weekly'; times: number }
  // The days in these three are only for older versions (lib/rhythm.ts, which also makes them).
  | { type: 'monthly'; times: number; days: number[] }
  | { type: 'every'; n: number; from: DateKey; days: number[] } // every n days, counted from one of them
  | { type: 'dates'; dates: number[]; days: number[] } // days of the month, 1 to 31
export type WorkoutGroup = 'gym' | 'stretch' | 'cardio' | 'any'
export type Source =
  | { kind: 'manual' }
  | { kind: 'app'; packageName: string; appName: string; minMinutes: number; watch?: boolean } // watch: only show the minutes, never tick
  | { kind: 'workout'; group: WorkoutGroup }
  | { kind: 'steps' }
  | { kind: 'food' }
/** What a habit asked for. Kept for the days before it was changed, so a change never rewrites the past. */
export interface Rules { schedule: Schedule; target: number; source: Source }
export interface Habit {
  id: string
  name: string
  icon: string
  color: number // categorical slot 1–8
  schedule: Schedule
  target: number // 1 for a simple tick
  unit?: string
  timer?: boolean // the target is minutes, and a timer counts them (lib/timer.ts)
  source: Source
  reminder?: string // HH:MM
  created: DateKey
  archived?: boolean
  share?: boolean // friends may see it and take it over. Nobody else, and only when it was ticked for them (lib/together.ts)
  avoid?: boolean // something to leave out. The person says in the evening how it went, and 0 in the log is a slip they told (components/Avoid.tsx)
  eased?: DateKey // when it was asked whether this habit should be smaller. That is asked once (lib/easier.ts)
  past?: (Rules & { to: DateKey })[] // earlier rules, oldest first, each up to and including a day. Read through on() in streaks.ts
}
/** since: when it was started. held: paused after midnight, still for the day before. */
export interface Timer { d: DateKey; since?: number; held?: number }
export type Meal = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'
export interface FoodItem { name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number }
export interface FoodEntry extends FoodItem {
  id: string
  date: DateKey
  meal: Meal
  via: 'photo' | 'voice' | 'text' | 'manual'
  thumb?: string
}
export interface Workout {
  id: string
  date: DateKey
  type: string
  group: WorkoutGroup
  label: string
  minutes: number
  kcal: number
  km?: number // from the phone, when the workout covered a distance
  from: 'manual' | 'health'
  app?: string
  dev?: string // the phone that synced it
}
/** An estimate worth reusing, so the same meal never has to be paid for twice. */
export interface Scan {
  id: string
  key: string // tidied description, empty for photos
  sig: string // look of the photo, empty for text
  thumb?: string
  items: FoodItem[]
  at: number
  uses: number
  saved: boolean // logged by the person, so its numbers were checked
}
/** What AI estimates cost on this device in one calendar month. */
export interface AiUse { month: string; calls: number; usd: number; free: number }
export interface Weight { date: DateKey; kg: number; from: 'manual' | 'health' }
export interface Profile {
  sex: 'male' | 'female' | null
  age: number | null
  heightCm: number | null
  activity: number
  goalKg: number | null
  pace: number // kg per week
  manualTarget: number | null
  /** False: friends and clans do not see how many habits were kept this week. */
  showWeek?: boolean
  /** True: Today is a plain list of habits, without the fight or anything else of the game. Read it through isCalm() in extras.ts */
  calm?: boolean
  /** What the person chose to keep track of beside habits, or not to. Read it through tracks() in extras.ts */
  tracks?: Partial<Record<'food' | 'weight' | 'workouts', boolean>>
}
/** On, and how loud each part is from 0 to 10. fx: the fight, chests and rewards. ui: menus and buttons. */
export interface Sound { on: boolean; music: number; fx: number; ui: number }
export interface Settings {
  provider: 'none' | 'claude' | 'gemini'
  claudeKey: string
  claudeModel: string
  geminiKey: string
  aiCap: number | null // US dollars a month
  aiUse: AiUse
  health: boolean
  /** 'auto' is what nobody has touched. It means dark, whatever the phone does. */
  theme: 'auto' | 'light' | 'dark'
  call: string | null // the evening reminder for the whole day (call.ts): its time, empty for no, null until it was offered. Stays on this device
  motion: boolean // whether the hero moves
  sound: Sound
  battle: boolean // whether the phone says when the clan's battle is fought (battlecall.ts). Stays on this device
  touch: boolean // whether the phone buzzes (lib/touch.ts)
  lastBackup: string | null
  lastSync: string | null
}
export interface WidgetPref { id: string; on: boolean }
export interface State {
  version: 1
  onboarded: boolean
  profile: Profile
  habits: Habit[]
  logs: Record<DateKey, Record<string, number>> // hand-entered values, which win over synced ones
  skips: Record<DateKey, Record<string, 1>> // habits left out for a day on purpose. They hold a streak, and count for nothing else
  notes: Record<DateKey, Record<string, string>> // a line about a habit on a day, for nobody but the person
  timers: Record<string, Timer> // running ones by habit. They stay on this device, only the minutes sync
  foods: FoodEntry[]
  scans: Scan[]
  weights: Weight[]
  workouts: Workout[]
  daily: Record<DateKey, { steps?: number; activeKcal?: number }>
  appUsage: Record<string, Record<DateKey, number>>
  widgets: WidgetPref[]
  game: Game
  settings: Settings
}
