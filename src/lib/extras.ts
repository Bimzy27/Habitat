import type { Habit, State } from './types'
import { hasLike, TRAINING } from './store'

/** What can be kept track of beside habits. Nobody has to: each shows up only for who asked for it. */
export type Extra = 'food' | 'weight' | 'workouts'
const live = (s: State) => s.habits.filter(h => !h.archived)
/** Whether a habit is a workout, so that it makes sense to write one down. */
export const isWorkout = (h: Habit) => h.source.kind === 'workout' || h.icon === 'gym' || h.icon === 'bike' || TRAINING.some(t => hasLike([h], t))
/** The habit that ticks itself from this log and so cannot do without it. */
export const needs = (s: State, x: Extra) => x === 'weight' ? undefined : live(s).find(h => h.source.kind === (x === 'food' ? 'food' : 'workout'))
/** Workouts are only offered to who has one among the habits, or has logged some before. */
export const offered = (s: State, x: Extra) => x !== 'workouts' || live(s).some(isWorkout) || s.workouts.length > 0
/** Whether to show it. Until somebody has chosen, what was used before stays, so nobody loses sight of anything. */
export const tracks = (s: State, x: Extra): boolean => !!needs(s, x) || offered(s, x) && (s.profile.tracks?.[x] ?? (x === 'food' ? s.foods.length > 0 : x === 'weight' ? s.weights.length > 0 : true))
/** The calm view: Today is a plain list of habits. The game goes on without it and stays behind its own tab. */
export const isCalm = (s: State) => !!s.profile.calm
