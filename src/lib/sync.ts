import { Health, type HealthDataType } from '@capgo/capacitor-health'
import type { State, Workout, WorkoutGroup } from './types'
import { addDays, keyOf, midnight, today } from './dates'
import { AppUsage, isAndroid } from './native'
import { flush, get, set } from './store'
import { HEALTH } from './update'
import { tr } from './words'

/** Tells this phone's workouts apart from another phone's on the same account. */
const DEV = (() => { try { return (localStorage.streakboundDevice ??= crypto.randomUUID().slice(0, 8)) as string } catch { return 'phone' } })()
const READ: HealthDataType[] = ['workouts', 'steps', 'calories', 'distance', 'weight']
const GYM = /strength|weightlift|crossTraining|functional|highIntensity|bootCamp|calisthenics|core|press|deadlift|curl|squat|lunge|crunch|plank|raise|extension|pull|burpee|exerciseClass|elliptical|rowingMachine|stairClimbingMachine|gymnastics/i
const STRETCH = /stretch|flexib|yoga|pilates|barre|mindAndBody|cooldown|preparationAndRecovery/i
export const groupOf = (t: string): WorkoutGroup => STRETCH.test(t) ? 'stretch' : GYM.test(t) ? 'gym' : 'cardio'
const title = (t: string) => { const s = t.replace(/([A-Z])/g, ' $1').toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1) }

export async function connectHealth(): Promise<string | null> {
  const a = await Health.isAvailable()
  if (!a.available) return tr('Health Connect is not available on this phone. On Android 13 and older, install "Health Connect" from the Play Store first.')
  const r = await Health.requestAuthorization({ read: READ, write: [], requestHistoryAccess: false })
  if (!r.readAuthorized.length) return tr('No access was given. You can allow it in Health Connect, under App permissions.')
  set(s => ({ ...s, settings: { ...s.settings, health: true } }))
  await syncAll()
  return null
}

/** After a reset the phone still remembers earlier days. They stay out, or old streaks would be back at once. */
const since = (d: string) => { const r = get().game.reset, day = r ? keyOf(new Date(r)) : d; return day > d ? day : d }

async function syncHealth() {
  const life = get().game.reset, from = since(addDays(today(), -29)), startDate = midnight(from).toISOString(), endDate = new Date().toISOString()
  const ok = new Set((await Health.checkAuthorization({ read: READ, write: [] })).readAuthorized)
  // Buckets are 24 h long, so nudge past any daylight-saving shift before naming the day.
  const day = (iso: string) => keyOf(new Date(+new Date(iso) + 2 * 3600e3))
  const agg = async (dataType: HealthDataType) => ok.has(dataType) ? (await Health.queryAggregated({ dataType, startDate, endDate, bucket: 'day', aggregation: 'sum' })).samples : []
  const [steps, active] = [await agg('steps'), await agg('calories')]
  const weights = ok.has('weight') ? (await Health.readSamples({ dataType: 'weight', startDate, endDate, limit: 200, ascending: true })).samples : []
  const sessions = ok.has('workouts') ? (await Health.queryWorkouts({ startDate, endDate, limit: 200, ascending: true })).workouts : null
  set(s => {
    if (s.game.reset !== life) return s
    const daily = { ...s.daily }
    for (const x of steps) daily[day(x.startDate)] = { ...daily[day(x.startDate)], steps: Math.round(x.value) }
    for (const x of active) daily[day(x.startDate)] = { ...daily[day(x.startDate)], activeKcal: Math.round(x.value) }
    const synced = sessions?.map((w): Workout => ({
      id: 'hc-' + (w.platformId ?? w.startDate), date: keyOf(new Date(w.startDate)), type: w.workoutType, group: groupOf(w.workoutType),
      label: title(w.workoutType), minutes: Math.round(w.duration / 60), kcal: Math.round(w.totalEnergyBurned ?? 0), from: 'health', ...(w.totalDistance && w.totalDistance >= 100 ? { km: Math.round(w.totalDistance / 100) / 10 } : {}), app: w.sourceName ?? w.sourceId, dev: DEV
    }))
    const byDay = new Map(weights.map(w => [keyOf(new Date(w.startDate)), Math.round(w.value * 10) / 10]))
    const kept = s.weights.filter(w => w.from === 'manual' || !byDay.has(w.date))
    const added = [...byDay].filter(([d]) => !kept.some(w => w.date === d)).map(([date, kg]) => ({ date, kg, from: 'health' as const }))
    return {
      ...s, daily,
      workouts: synced ? [...s.workouts.filter(w => w.from === 'manual' || w.date < from || (w.dev && w.dev !== DEV)), ...synced] : s.workouts,
      weights: [...kept, ...added].sort((a, b) => a.date.localeCompare(b.date))
    }
  })
}

const packages = (s: State) => [...new Set(s.habits.flatMap(h => !h.archived && h.source.kind === 'app' ? [h.source.packageName] : []))]
async function syncApps() {
  const names = packages(get()), life = get().game.reset, from = since('')
  if (!names.length || !(await AppUsage.hasAccess()).granted) return
  const { usage } = await AppUsage.dailyMinutes({ packageNames: names, days: 7 })
  set(s => {
    if (s.game.reset !== life) return s
    const appUsage = { ...s.appUsage }
    for (const p of names) {
      appUsage[p] = { ...appUsage[p] }
      // Android forgets old usage, so a day never goes down once recorded.
      for (const [d, m] of Object.entries(usage[p] ?? {})) if (d >= from) appUsage[p][d] = Math.max(appUsage[p][d] ?? 0, Math.round(m * 10) / 10)
    }
    return { ...s, appUsage }
  })
}

let running: Promise<string[]> | null = null
/** Returns a list of problems, empty when everything synced. */
export function syncAll(): Promise<string[]> {
  if (!isAndroid) return Promise.resolve([])
  return (running ??= (async () => {
    const errors: string[] = []
    const run = async (name: string, f: () => Promise<void>) => { try { await f() } catch (e) { errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`) } }
    await run(tr('App usage'), syncApps)
    if (HEALTH && get().settings.health) await run(tr('Health Connect'), syncHealth)
    if (!errors.length) set(s => ({ ...s, settings: { ...s.settings, lastSync: new Date().toISOString() } }))
    await flush()
    return errors
  })().finally(() => { running = null }))
}
