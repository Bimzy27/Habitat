import { describe, expect, it } from 'vitest'
import type { Habit, State } from './types'
import { apply, flatten } from './records'
import { blank, fromTemplate, migrate, TEMPLATES } from './store'
import { tracks, type Extra } from './extras'

const habit = (name: string, more: Partial<Habit> = {}): Habit => ({ ...fromTemplate(TEMPLATES.find(t => t.name === name)!, 1), id: name, ...more })
const state = (more: Partial<State> = {}): State => ({ ...blank(), onboarded: true, ...more })
const on = (s: State) => (['food', 'weight', 'workouts'] as Extra[]).filter(x => tracks(s, x))
const pick = (t: Partial<Record<Extra, boolean>>) => ({ ...blank().profile, tracks: t })
const meal = { id: 'f', date: '2026-03-01', meal: 'Lunch' as const, via: 'text' as const, name: 'Egg', grams: 50, kcal: 70, protein: 6, carbs: 0, fat: 5 }

describe('what is kept track of beside habits', () => {
  it('is nothing, until someone asks for it', () => { expect(on(state())).toEqual([]); expect(on(state({ habits: [habit('Read'), habit('Walk'), habit('Stretch')] }))).toEqual([]) })
  it('comes with a habit that needs it, whatever was chosen before', () => {
    expect(on(state({ habits: [habit('Log my food')], profile: pick({ food: false }) }))).toEqual(['food'])
    expect(on(state({ habits: [habit('Walk', { source: { kind: 'workout', group: 'any' } })], profile: pick({ workouts: false }) }))).toEqual(['workouts'])
    expect(on(state({ habits: [habit('Log my food', { archived: true })] }))).toEqual([])
  })
  it('offers workouts only to who has one among the habits, and lets them say no', () => {
    for (const n of ['Gym', 'Run', 'Bike ride']) expect(on(state({ habits: [habit(n)] }))).toEqual(['workouts'])
    expect(on(state({ habits: [habit('Gym')], profile: pick({ workouts: false }) }))).toEqual([]); expect(on(state({ profile: pick({ workouts: true }) }))).toEqual([])
  })
  it('stays for who used it before there was a choice, until they switch it off', () => {
    const old = migrate({ onboarded: true, foods: [meal], weights: [{ date: '2026-03-01', kg: 80, from: 'manual' }], workouts: [{ id: 'w', date: '2026-03-01', type: 'gym', group: 'gym', label: 'Gym', minutes: 40, kcal: 200, from: 'manual' }] })
    expect(on(old)).toEqual(['food', 'weight', 'workouts']); expect(on({ ...old, profile: pick({ food: false, weight: false, workouts: false }) })).toEqual([])
  })
  it('goes along to another device', () => expect(on(apply(blank(), flatten(state({ profile: pick({ food: true, weight: true }) }))))).toEqual(['food', 'weight']))
})
