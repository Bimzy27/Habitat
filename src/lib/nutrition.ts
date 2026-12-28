import type { DateKey, FoodItem, Profile, State } from './types'
import { num, tr } from './words'

export const latestWeight = (s: State) => s.weights.length ? s.weights.reduce((a, b) => (b.date >= a.date ? b : a)).kg : null

/** Resting burn per day, Mifflin–St Jeor. */
export const bmr = (sex: 'male' | 'female', kg: number, cm: number, age: number) =>
  10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161)

export const ACTIVITY = [
  { v: 1.2, label: tr('Mostly sitting') },
  { v: 1.375, label: tr('Lightly active') },
  { v: 1.55, label: tr('Active most days') },
  { v: 1.725, label: tr('Very active') }
]
const KCAL_PER_KG = 7700
/** Lowest daily target the app will suggest without a clinician involved. */
export const FLOOR = { male: 1500, female: 1200 }

export interface Plan {
  target: number | null
  resting: number | null
  maintain: number | null
  weeks: number | null
  notes: string[]
  custom: boolean
}
export function plan(p: Profile, kg: number | null): Plan {
  const none: Plan = { target: p.manualTarget, resting: null, maintain: null, weeks: null, notes: [], custom: p.manualTarget !== null }
  if (!p.sex || !p.age || !p.heightCm || !kg) return none
  if (p.age < 18) return { ...none, notes: [tr('Calorie targets here are worked out for adults. If you are under 18, a doctor or dietitian can set one that fits.')] }
  const resting = bmr(p.sex, kg, p.heightCm, p.age)
  const maintain = resting * p.activity
  const notes: string[] = []
  let goal = p.goalKg
  const healthyMin = 18.5 * (p.heightCm / 100) ** 2
  if (goal && goal < healthyMin && goal < kg) {
    notes.push(tr('That goal is below the healthy range for your height, so the plan stops at {kg} kg.', { kg: num(healthyMin, 1) }))
    goal = Math.min(kg, healthyMin)
  }
  const diff = goal ? goal - kg : 0
  let target = maintain, weeks: number | null = null
  if (Math.abs(diff) >= 0.5) {
    const pace = Math.min(p.pace, kg * 0.01)
    const wanted = maintain + Math.sign(diff) * (pace * KCAL_PER_KG) / 7
    target = Math.max(wanted, FLOOR[p.sex])
    if (target > wanted) notes.push(tr('This pace would push your target too low, so it is set at a safer minimum. Reaching your goal will take a little longer.'))
    const perWeek = Math.abs(maintain - target) * 7 / KCAL_PER_KG
    const right = Math.sign(target - maintain) === Math.sign(diff)
    weeks = right && perWeek > 0.05 ? Math.ceil(Math.abs(diff) / perWeek) : null
  }
  return {
    target: p.manualTarget ?? Math.round(target / 10) * 10,
    resting: Math.round(resting), maintain: Math.round(maintain),
    weeks: p.manualTarget ? null : weeks, notes, custom: p.manualTarget !== null
  }
}

export const sum = (items: FoodItem[]) => items.reduce(
  (a, f) => ({ kcal: a.kcal + f.kcal, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }),
  { kcal: 0, protein: 0, carbs: 0, fat: 0 })
export const eatenOn = (s: State, d: DateKey) => sum(s.foods.filter(f => f.date === d)).kcal

/** Active calories: phone or watch total when there is one, otherwise synced workouts, plus anything logged by hand. */
export function activeOn(s: State, d: DateKey) {
  const w = s.workouts.filter(x => x.date === d)
  const part = (from: string) => w.filter(x => x.from === from).reduce((a, x) => a + x.kcal, 0)
  return Math.round((s.daily[d]?.activeKcal ?? part('health')) + part('manual'))
}

export const WORKOUTS = [
  { type: 'gym', group: 'gym', label: tr('Gym, weights'), met: 5 },
  { type: 'stretch', group: 'stretch', label: tr('Stretching'), met: 2.3 },
  { type: 'walk', group: 'cardio', label: tr('Walk'), met: 3.5 },
  { type: 'run', group: 'cardio', label: tr('Run'), met: 9 },
  { type: 'cycle', group: 'cardio', label: tr('Cycling'), met: 7 },
  { type: 'swim', group: 'cardio', label: tr('Swim'), met: 6 },
  { type: 'class', group: 'gym', label: tr('Gym class or HIIT'), met: 7.5 },
  { type: 'yoga', group: 'stretch', label: tr('Yoga'), met: 2.5 },
  { type: 'sport', group: 'cardio', label: tr('Sport'), met: 7 }
] as const
/** Calories above resting for an activity, from its MET value. */
export const workoutKcal = (met: number, minutes: number, kg: number | null) => Math.round((met - 1) * (kg ?? 75) * minutes / 60)
/** The commonest kinds that Health Connect reports. The rest go by the English name they came with. */
const KINDS_OF: Record<string, string> = {
  running: tr('Run'), runningTreadmill: tr('Treadmill'), walking: tr('Walk'), hiking: tr('Hike'), cycling: tr('Cycling'), biking: tr('Cycling'), bikingStationary: tr('Exercise bike'), swimming: tr('Swim'), swimmingPool: tr('Swim'), swimmingOpenWater: tr('Swim'),
  strengthTraining: tr('Strength training'), traditionalStrengthTraining: tr('Strength training'), functionalStrengthTraining: tr('Strength training'), weightlifting: tr('Weightlifting'), highIntensityIntervalTraining: tr('Interval training'), calisthenics: tr('Bodyweight training'), crossTraining: tr('Cross training'), exerciseClass: tr('Fitness class'),
  yoga: tr('Yoga'), pilates: tr('Pilates'), stretching: tr('Stretching'), flexibility: tr('Stretching'), elliptical: tr('Elliptical trainer'), rowing: tr('Rowing'), rowingMachine: tr('Rowing machine'), stairClimbing: tr('Stairs'), stairClimbingMachine: tr('Stairs'), jumpRope: tr('Jump rope'),
  dance: tr('Dance'), dancing: tr('Dance'), boxing: tr('Boxing'), martialArts: tr('Martial arts'), climbing: tr('Climbing'), rockClimbing: tr('Climbing'), soccer: tr('Football@soccer'), basketball: tr('Basketball'), volleyball: tr('Volleyball'), tennis: tr('Tennis'), tableTennis: tr('Table tennis'), badminton: tr('Badminton'), golf: tr('Golf'), skiing: tr('Skiing'), snowboarding: tr('Snowboarding'), skating: tr('Skating'), meditation: tr('Meditation@exercise'), other: tr('Workout')
}
/** A workout keeps the name of the day it was logged, which may be in another language, so its kind decides what is shown. */
export const nameOfWorkout = (w: { type: string; label: string }) => WORKOUTS.find(x => x.type === w.type)?.label ?? KINDS_OF[w.type] ?? w.label
