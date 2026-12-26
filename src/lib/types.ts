export type DateKey = string // YYYY-MM-DD, always the phone's local date
export type Schedule =
  | { type: 'daily' }
  | { type: 'days'; days: number[] } // 0 = Monday … 6 = Sunday
  | { type: 'weekly'; times: number }
export type WorkoutGroup = 'gym' | 'stretch' | 'cardio' | 'any'
export type Source =
  | { kind: 'manual' }
  | { kind: 'app'; packageName: string; appName: string; minMinutes: number }
  | { kind: 'workout'; group: WorkoutGroup }
  | { kind: 'steps' }
  | { kind: 'food' }
export interface Habit {
  id: string
  name: string
  icon: string
  color: number // categorical slot 1–8
  schedule: Schedule
  target: number // 1 for a simple tick
  unit?: string
  source: Source
  reminder?: string // HH:MM
  created: DateKey
  archived?: boolean
}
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
  from: 'manual' | 'health'
  app?: string
  dev?: string // the phone that synced it
}
export interface Weight { date: DateKey; kg: number; from: 'manual' | 'health' }
export interface Profile {
  sex: 'male' | 'female' | null
  age: number | null
  heightCm: number | null
  activity: number
  goalKg: number | null
  pace: number // kg per week
  manualTarget: number | null
}
export interface Settings {
  provider: 'none' | 'claude' | 'gemini'
  claudeKey: string
  claudeModel: string
  geminiKey: string
  health: boolean
  theme: 'auto' | 'light' | 'dark'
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
  foods: FoodEntry[]
  weights: Weight[]
  workouts: Workout[]
  daily: Record<DateKey, { steps?: number; activeKcal?: number }>
  appUsage: Record<string, Record<DateKey, number>>
  widgets: WidgetPref[]
  settings: Settings
}
