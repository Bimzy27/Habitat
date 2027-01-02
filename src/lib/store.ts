import { useSyncExternalStore } from 'react'
import type { DateKey, Habit, State } from './types'
import type { Meta } from './engine'
import { today } from './dates'
import { change } from './streaks'
import { forgetOld, isOurs, oldSave } from './before'
import { LAB, labelled } from './lab'
import { blankGame, fillGame } from '../game/rules/game'
import { tr } from './words'
import { fillSound, SOUND } from './sound'
import { isIOS } from './native'
import { readCopy, writeCopy } from './safe'

export const WIDGETS: Record<string, string> = {
  kept: tr('This month'), weeks: tr('Week by week'), holds: tr('Habit by habit'), weekdays: tr('Your week'),
  hero: tr('Your hero'), today: tr("Today's habits"), calendar: tr('Streak calendar'), calories: tr('Calories today'), eaten: tr('Calories eaten'),
  streaks: tr('Streaks'), gym: tr('Gym visits'), bend: tr('Linked apps'), burned: tr('Calories burned'), weight: tr('Weight'), steps: tr('Steps')
}
export const blank = (): State => ({
  version: 1, onboarded: false,
  profile: { sex: null, age: null, heightCm: null, activity: 1.375, goalKg: null, pace: 0.5, manualTarget: null },
  habits: [], logs: {}, skips: {}, notes: {}, timers: {}, foods: [], scans: [], weights: [], workouts: [], daily: {}, appUsage: {},
  widgets: Object.keys(WIDGETS).map(id => ({ id, on: true })), game: blankGame(),
  settings: { provider: 'none', claudeKey: '', claudeModel: 'claude-haiku-5-5', geminiKey: '', aiCap: 2, aiUse: { month: '', calls: 0, usd: 0, free: 0 }, health: false, theme: 'auto', call: null, motion: true, sound: SOUND, battle: false, touch: true, lastBackup: null, lastSync: null }
})
/** Everything gone, as on a new phone. Settings and keys stay. The moment is kept, so that no other device brings the old life back. */
export const wipe = (s: State, at: number): State => ({ ...blank(), settings: s.settings, game: { ...blankGame(), reset: at } })
/** What stands first on a list that has never heard of it: how the habits go. */
const FIRST = ['kept', 'weeks', 'holds', 'weekdays', 'hero']
/** Adds widgets that a saved list does not know yet. Habits go on top, anything else at the end. */
export const allWidgets = (saved: State['widgets'], known: State['widgets']) => { const miss = known.filter(w => !saved.some(x => x.id === w.id)); return [...miss.filter(w => FIRST.includes(w.id)), ...saved, ...miss.filter(w => !FIRST.includes(w.id))] }
/** Fills in anything a newer app version added, so old data and backups keep working. */
export function migrate(raw: Partial<State>): State {
  const b = blank()
  const widgets = allWidgets((raw.widgets ?? []).filter(w => w.id in WIDGETS), b.widgets)
  return { ...b, ...raw, version: 1, profile: { ...b.profile, ...raw.profile }, settings: { ...b.settings, ...raw.settings, sound: fillSound(raw.settings?.sound) }, widgets, game: fillGame(raw.game) }
}

const open = (name = labelled('streakbound')) => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open(name, 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  // A browser may close it by itself, mostly after a long time in the background. Whoever asks next opens it again.
  r.onsuccess = () => { r.result.onclose = () => { dbp = null }; ok(r.result) }
  r.onerror = () => no(r.error)
})
let dbp: Promise<IDBDatabase> | null = null
const db = () => (dbp ??= open().catch(e => { dbp = null; throw e }))
/** iPhones also lose the connection without a word: then everything that is asked of it fails, for good. So it is opened anew, once, before anybody hears of it. */
const held = <T,>(f: (d: IDBDatabase) => Promise<T>) => db().then(f).catch(() => { dbp?.then(d => d.close(), () => {}); dbp = null; return db().then(f) })
const read = () => held(d => new Promise<{ s?: Partial<State>; m: Meta | null }>((ok, no) => { const t = d.transaction('kv'), o = t.objectStore('kv'), s = o.get('state'), m = o.get('meta'); t.oncomplete = () => ok({ s: s.result, m: m.result ?? null }); t.onerror = () => no(t.error); t.onabort = () => no(t.error) }))
// Data and sync notes go in one transaction. If they ever disagreed, a sync could mistake missing data for a deletion.
const write = (s: State, m: Meta | null) => held(d => new Promise<void>((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(s, 'state'); t.objectStore('kv').put(m, 'meta'); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); t.commit?.() /* or a page that goes away now takes it along */ }))

let state = blank(), meta: Meta | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const chan = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(labelled('streakbound'))
let timer: ReturnType<typeof setTimeout> | undefined, dirty = false, last = 0
let onSaveError: (e: unknown) => void = () => {}
export const setSaveErrorHandler = (f: typeof onSaveError) => { onSaveError = f }

export async function flush() {
  clearTimeout(timer)
  if (!dirty) return
  dirty = false; last = Date.now()
  try { await write(state, meta); chan?.postMessage(1); keepCopy() } catch (e) { dirty = true; onSaveError(e) }
}
/** The first change after a while is written at once, because a page that is closed right after a tick has no time left for it. Of many in a row only every so often one is. */
const soon = () => { clearTimeout(timer); const ago = Date.now() - last; if (ago < 0 || ago > 200) queueMicrotask(flush); else timer = setTimeout(flush, 200) }
/** The second copy (safe.ts), at most twice a minute, and at once when the app goes out of sight. */
const EVERY = 30_000
let copyTimer: ReturnType<typeof setTimeout> | undefined
function keepCopy() {
  if (!isIOS || LAB) return
  const go = () => { clearTimeout(copyTimer); copyTimer = undefined; writeCopy({ ...state, settings: { ...state.settings, claudeKey: '', geminiKey: '' } }, meta).catch(() => {}) }
  if (document.hidden) go(); else copyTimer ??= setTimeout(go, EVERY)
}
export async function load() {
  let raw = await read()
  if (!LAB) {
    if (raw.s) forgetOld()
    else {
      const old = await oldSave()
      if (old) { raw = old as typeof raw; await write(migrate(raw.s!), raw.m) }
      else if (isIOS) { const c = await readCopy(); if (c) { raw = { s: c.s as Partial<State>, m: c.m as Meta | null }; await write(migrate(raw.s!), raw.m) } }
    }
  }
  if (raw.s) state = migrate(raw.s)
  meta = raw.m
  navigator.storage?.persist?.().catch(() => {})
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush().then(() => { if (copyTimer) keepCopy() }) })
  addEventListener('pagehide', () => flush())
  if (chan) chan.onmessage = async () => { if (dirty) return; const was = state, r = await read(); if (r.s && !dirty && state === was /* or a tick made meanwhile would be gone */) { state = migrate(r.s); meta = r.m; emit() } }
  emit()
}
export const get = () => state
/** For the test lab: a copy of the real data, which is only read. Keys, sync and phone data stay behind. */
export async function readReal(): Promise<State | null> {
  const d = await open('streakbound'), raw = await new Promise<Partial<State> | undefined>((ok, no) => { const r = d.transaction('kv').objectStore('kv').get('state'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }); d.close()
  if (!raw?.onboarded) return null
  const s = migrate(raw); return { ...s, settings: { ...blank().settings, theme: s.settings.theme, motion: s.settings.motion, sound: s.settings.sound, touch: s.settings.touch } }
}
export const getMeta = () => meta
/** Saves data and sync notes together. */
export function setBoth(s: State, m: Meta | null) {
  const changed = s !== state
  state = s; meta = m; dirty = true; if (changed) emit()
  soon()
}
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function set(f: (s: State) => State) {
  state = f(state); dirty = true; emit()
  soon()
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, get, get)
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

/** null clears the hand-entered value so synced data decides again. */
export const setLog = (d: DateKey, id: string, v: number | null) => set(s => {
  const day = { ...s.logs[d] }
  if (v === null) delete day[id]; else day[id] = v
  // Whoever writes the day down by hand is done with its timer.
  const { [id]: t, ...timers } = s.timers
  return { ...s, logs: { ...s.logs, [d]: day }, ...(t?.d === d ? { timers } : {}) }
})
/** Leaves a habit out for one day, or takes that back. */
export const setSkip = (d: DateKey, id: string, on: boolean) => set(s => { const { [id]: _, ...rest } = s.skips[d] ?? {}; return { ...s, skips: { ...s.skips, [d]: on ? { ...rest, [id]: 1 } : rest } } })
/** A line about a habit on one day. An empty one takes it away. */
export const setNote = (d: DateKey, id: string, text: string) => set(s => { const { [id]: _, ...rest } = s.notes[d] ?? {}, t = text.trim(); return { ...s, notes: { ...s.notes, [d]: t ? { ...rest, [id]: t } : rest } } })
export const saveHabit = (h: Habit) => set(s => change(s, h))
const without = <T,>(days: Record<DateKey, Record<string, T>>, id: string) => Object.fromEntries(Object.entries(days).map(([d, l]) => { const { [id]: _, ...rest } = l; return [d, rest] }))
/** Takes a habit and everything ticked for it away. What it earned in the game stays. */
export const dropHabit = (id: string) => set(s => ({ ...s, habits: s.habits.filter(h => h.id !== id), logs: without(s.logs, id), skips: without(s.skips, id), notes: without(s.notes, id) }))
export const nextColor = (hs: Habit[]) => { for (let i = 1; i <= 8; i++) if (!hs.some(h => !h.archived && h.color === i)) return i; return (hs.length % 8) + 1 }
export const patchSettings = (p: Partial<State['settings']>) => set(s => ({ ...s, settings: { ...s.settings, ...p } }))

type T = Omit<Habit, 'id' | 'created' | 'color'>
/** Ideas to start from. None of them is linked to anything outside this app: a link is always the person's own choice, made afterwards. The bots use the first eight by their place, so new ones go at the end. */
export const TEMPLATES: T[] = [
  { name: tr('Stretch'), icon: 'stretch', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Gym'), icon: 'gym', schedule: { type: 'weekly', times: 3 }, target: 1, source: { kind: 'manual' } },
  { name: tr('Log my food'), icon: 'food', schedule: { type: 'daily' }, target: 1, source: { kind: 'food' } },
  { name: tr('Drink water'), icon: 'water', schedule: { type: 'daily' }, target: 8, unit: tr('glasses'), source: { kind: 'manual' } },
  { name: tr('Walk'), icon: 'steps', schedule: { type: 'daily' }, target: 30, unit: tr('minutes'), source: { kind: 'manual' } },
  { name: tr('Read'), icon: 'book', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Sleep by 11'), icon: 'moon', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Meditate'), icon: 'calm', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Journal'), icon: 'pen', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Take vitamins'), icon: 'pill', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Practise music'), icon: 'music', schedule: { type: 'daily' }, target: 20, unit: tr('minutes'), timer: true, source: { kind: 'manual' } },
  { name: tr('Time outside'), icon: 'sun', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Bike ride'), icon: 'bike', schedule: { type: 'weekly', times: 2 }, target: 1, source: { kind: 'manual' } },
  { name: tr('Draw'), icon: 'brush', schedule: { type: 'weekly', times: 3 }, target: 1, source: { kind: 'manual' } },
  { name: tr('Run@habit'), icon: 'steps', schedule: { type: 'weekly', times: 2 }, target: 1, source: { kind: 'manual' } },
  { name: tr('Eat vegetables'), icon: 'leaf', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Cook at home'), icon: 'food', schedule: { type: 'weekly', times: 4 }, target: 1, source: { kind: 'manual' } },
  { name: tr('No phone in bed'), icon: 'moon', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  { name: tr('Learn a language'), icon: 'code', schedule: { type: 'daily' }, target: 15, unit: tr('minutes'), timer: true, source: { kind: 'manual' } },
  { name: tr('Study'), icon: 'book', schedule: { type: 'days', days: [0, 1, 2, 3, 4] }, target: 30, unit: tr('minutes'), timer: true, source: { kind: 'manual' } },
  { name: tr('Tidy up'), icon: 'broom', schedule: { type: 'daily' }, target: 10, unit: tr('minutes'), timer: true, source: { kind: 'manual' } },
  { name: tr('Call someone'), icon: 'horn', schedule: { type: 'weekly', times: 1 }, target: 1, source: { kind: 'manual' } },
  { name: tr('Plan the day'), icon: 'pen', schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' } },
  // To leave out. Never anything about eating less or weight: that is no game.
  { name: tr('No cigarettes'), icon: 'chain', schedule: { type: 'daily' }, target: 1, avoid: true, source: { kind: 'manual' } },
  { name: tr('No alcohol'), icon: 'water', schedule: { type: 'daily' }, target: 1, avoid: true, source: { kind: 'manual' } },
  { name: tr('No social media'), icon: 'calm', schedule: { type: 'daily' }, target: 1, avoid: true, source: { kind: 'manual' } },
  { name: tr('No impulse buys'), icon: 'purse', schedule: { type: 'daily' }, target: 1, avoid: true, source: { kind: 'manual' } }
]
const [stretch, gym, foodLog, water, walk, reading, sleep, calm, journal, vitamins, music, outside, bike, draw, run, greens, cook, bed, language, study, tidy, call, planning, smoke, drink, feeds, spree] = TEMPLATES
/** The ideas that are a workout. */
export const TRAINING = [gym, run, bike]
/** The same ideas, by what part of life they are for. */
export const AREAS: { name: string; ideas: T[] }[] = [
  { name: tr('Move@area of life'), ideas: [walk, stretch, gym, run, bike] },
  { name: tr('Eat and drink'), ideas: [water, greens, cook, foodLog, vitamins] },
  { name: tr('Rest@area of life'), ideas: [sleep, bed, calm, outside] },
  { name: tr('Learn@area of life'), ideas: [reading, language, study] },
  { name: tr('Create@area of life'), ideas: [music, draw, journal] },
  { name: tr('Home and people'), ideas: [tidy, call, planning] },
  { name: tr('Leave out@area of life'), ideas: [smoke, drink, feeds, spree] }
]
/** Whether someone already has a habit like this one, also under a longer name such as "Evening walk". */
export const hasLike = (hs: Habit[], t: { name: string }) => hs.some(h => !h.archived && ` ${h.name.toLowerCase()} `.includes(` ${t.name.toLowerCase()} `))
/** The picture that goes with a name someone typed, if one of the ideas is in it. */
export const likely = (name: string) => TEMPLATES.find(t => hasLike([{ name } as Habit], t))?.icon
export const fromTemplate = (t: T, color: number): Habit => ({ ...t, id: uid(), color, created: today() })

export function exportJson() {
  const s = get()
  // API keys stay on this device.
  return JSON.stringify({ app: 'streakbound', exported: new Date().toISOString(), state: { ...s, timers: {}, settings: { ...s.settings, claudeKey: '', geminiKey: '' } } })
}
export function importJson(text: string) {
  const j = JSON.parse(text)
  if (!isOurs(j?.app) || !Array.isArray(j.state?.habits)) throw new Error(tr('That file is not a Streakbound backup.'))
  set(s => { const n = migrate(j.state); return { ...n, game: { ...n.game, reset: s.game.reset }, settings: { ...n.settings, claudeKey: s.settings.claudeKey, geminiKey: s.settings.geminiKey, aiUse: s.settings.aiUse, health: false } } })
}
