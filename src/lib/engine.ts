import type { State } from './types'
import { apply, flatten, KNOWN, print } from './records'
import { noPicks, reconcile } from '../game/rules/game'
import { wipe } from './store'

export interface Row { key: string; data: unknown; edited_at: string; seq: number }
export interface Change { key: string; data: unknown; edited_at: string }
export interface Server { pull(after: number): Promise<Row[]>; push(c: Change[]): Promise<void> }
/** Kept next to the data and always saved in the same write, so the two can never disagree. */
export interface Meta {
  user: string
  cursor: number
  base: Record<string, string> // fingerprint of each record as the account last had it
  dirty: Record<string, { at: number; h: string }> // waiting to be sent. An empty h means deleted.
  v?: number // the FORMAT that read these rows
}
export interface Local { get(): State; meta(): Meta | null; save(s: State, m: Meta): void }
const GONE = ''
/** Raise this with KNOWN. An older app skips kinds of record it does not know, so after an update everything is read again once. */
export const FORMAT = 6
export const freshMeta = (user: string): Meta => ({ user, cursor: 0, base: {}, dirty: {}, v: FORMAT })

/** Notes what changed here since the account last saw it, with the time of the change. */
export function stamp(s: State, m: Meta, now = Date.now()): Meta {
  now = Math.max(now, (s.game.reset ?? 0) + 1) // nothing here is older than the last reset
  const flat = flatten(s), dirty = { ...m.dirty }
  const mark = (k: string, h: string) => {
    if ((m.base[k] ?? GONE) === h) delete dirty[k]
    else if (dirty[k]?.h !== h) dirty[k] = { at: now, h }
  }
  for (const [k, v] of flat) mark(k, print(v))
  for (const k of new Set([...Object.keys(m.base), ...Object.keys(dirty)])) if (!flat.has(k)) mark(k, GONE)
  return { ...m, dirty }
}

const resetIn = (rows: Row[]) => Math.max(0, ...rows.filter(r => r.key === 'reset').map(r => Number(r.data) || 0))
/** Everything starts over here. Whatever the account had is marked as deleted, so the reset reaches it and every other device. */
export const startOver = (s: State, m: Meta | null, at: number): { s: State; m: Meta | null } => { const n = wipe(s, at); return { s: n, m: m && stamp(n, { ...m, dirty: {} }, at) } }
/** For a device that joins an account: only the account's own reset counts, or one made here before signing in would wipe the account. */
export const adopt = (s: State, rows: Row[]): State => rows.length ? { ...s, game: { ...s.game, reset: resetIn(rows) || undefined } } : s

/** Merges rows from the account. The newer edit of each record wins. */
export function merge(s: State, before: Meta, rows: Row[], now = Date.now()): { s: State; m: Meta } {
  // Another device started over: what is here is from before that, even if it was changed later without a connection.
  const reset = Math.max(s.game.reset ?? 0, resetIn(rows)); let left = false
  if (reset > (s.game.reset ?? 0)) { const o = startOver(s, before, reset); s = o.s; before = o.m! }
  const m = stamp(s, before, now), base = { ...m.base }, dirty = { ...m.dirty }, take = new Map<string, unknown>()
  let cursor = m.cursor
  for (const r of rows) {
    cursor = Math.max(cursor, r.seq)
    if (!KNOWN.test(r.key)) continue // from a newer version of the app
    // An older app still adds the hero's look. Leaving it out here means the two versions never keep correcting each other.
    const old = !!reset && r.key !== 'reset' && r.data !== null && (+new Date(r.edited_at) <= reset || r.key === 'hero' && ((r.data as Partial<State['game']>).reset ?? 0) !== reset)
    const mine = dirty[r.key], h = r.data === null ? GONE : print(r.key === 'hero' ? noPicks(r.data as object) : r.data)
    if (h === GONE) delete base[r.key]; else base[r.key] = h
    if (old) { left = true; continue } // sent from before the reset, so it is deleted again below
    if (mine) {
      const usage = r.key.startsWith('usage/')
      const [, p, d] = r.key.split('/')
      if (mine.h === h) { delete dirty[r.key]; continue }
      const theirs = +new Date(r.edited_at)
      if (usage && (s.appUsage[p]?.[d] ?? 0) > Number(r.data ?? 0)) { dirty[r.key] = { ...mine, at: Math.max(mine.at, theirs + 1) }; continue }
      // The fight moves on by itself on every device, so the two are always joined instead of one replacing the other.
      if (r.key === 'hero' && r.data !== null) {
        const both = reconcile(s.game, r.data as Partial<State['game']>), hb = print(both); take.set(r.key, both)
        if (hb === h) delete dirty[r.key]; else dirty[r.key] = { at: Math.max(mine.at, theirs + 1), h: hb }
        continue
      }
      if (!usage && mine.at > theirs) continue
      delete dirty[r.key]
    }
    take.set(r.key, r.data)
  }
  const n = apply(s, take), done = { ...m, cursor, base, dirty }
  return { s: n, m: left ? stamp(n, done, Math.max(now, ...rows.map(r => +new Date(r.edited_at) + 1))) : done }
}

export async function syncOnce(l: Local, server: Server) {
  const was = l.meta(); if (was && (was.v ?? 1) < FORMAT) l.save(l.get(), { ...was, cursor: 0, v: FORMAT })
  for (;;) {
    const m = l.meta(); if (!m) return
    const rows = await server.pull(m.cursor)
    const cur = l.meta(); if (!cur || cur.user !== m.user) return
    const r = merge(l.get(), cur, rows)
    l.save(r.s, r.m)
    if (rows.length < PAGE) break
  }
  for (;;) {
    const m = l.meta(); if (!m) return
    const flat = flatten(l.get()), batch = Object.entries(m.dirty).slice(0, 200)
    if (!batch.length) return
    // Anything edited again since it was stamped keeps its place in the queue for the next round.
    const send = batch.map(([key, d]) => ({ key, data: flat.get(key) ?? null, edited_at: new Date(d.at).toISOString() })).map(c => ({ c, h: c.data === null ? GONE : print(c.data) }))
    await server.push(send.map(x => x.c))
    const cur = l.meta(); if (!cur || cur.user !== m.user) return
    const base = { ...cur.base }, dirty = { ...cur.dirty }
    for (const { c, h } of send) {
      if (h === GONE) delete base[c.key]; else base[c.key] = h
      if (dirty[c.key]?.at === m.dirty[c.key].at) delete dirty[c.key]
    }
    l.save(l.get(), stamp(l.get(), { ...cur, base, dirty }))
  }
}
export const PAGE = 1000

export const hasData = (s: State) => s.habits.length > 0 || s.foods.length > 0 || s.weights.length > 0 || s.workouts.length > 0

/**
 * First sign-in on a device that already has its own data. Habits with the same name become one habit.
 * Where both sides have the same record, the account's copy stays, except that a tick is never lost.
 */
export function combine(s: State, user: string, rows: Row[], now = Date.now()): { s: State; m: Meta } {
  const remote = new Map(rows.map(r => [r.key, r.data])), norm = (n: string) => n.trim().toLowerCase()
  const byName = new Map([...remote].flatMap(([k, v]) => k.startsWith('habit/') && v && !(v as { archived?: boolean }).archived ? [[norm((v as { name: string }).name), k.slice(6)] as const] : []))
  const map = new Map(s.habits.filter(h => !remote.get(`habit/${h.id}`)).flatMap(h => { const to = byName.get(norm(h.name)); return to && to !== h.id ? [[h.id, to] as const] : [] }))
  const used = new Set<string>()
  const local: State = {
    ...s,
    habits: s.habits.map(h => ({ ...h, id: map.get(h.id) ?? h.id })).filter(h => !used.has(h.id) && used.add(h.id)),
    logs: Object.fromEntries(Object.entries(s.logs).map(([d, l]) => {
      const day: Record<string, number> = {}
      for (const [id, v] of Object.entries(l)) { const to = map.get(id) ?? id; day[to] = Math.max(day[to] ?? 0, v) }
      return [d, day]
    })),
    skips: Object.fromEntries(Object.entries(s.skips).map(([d, l]) => [d, Object.fromEntries(Object.keys(l).map(id => [map.get(id) ?? id, 1 as const]))])),
    notes: Object.fromEntries(Object.entries(s.notes).map(([d, l]) => [d, Object.fromEntries(Object.entries(l).map(([id, t]) => [map.get(id) ?? id, t]))])),
    timers: Object.fromEntries(Object.entries(s.timers).map(([id, t]) => [map.get(id) ?? id, t])) // one that runs goes on under the habit it is now
  }
  const m = stamp(local, freshMeta(user), 0)
  for (const k in m.dirty) if (k.startsWith('log/')) { const [, d, id] = k.split('/'); if ((local.logs[d]?.[id] ?? 0) > Number(remote.get(k) ?? 0)) m.dirty[k] = { ...m.dirty[k], at: now } }
  const r = merge(local, m, rows, 0)
  return { s: r.s, m: stamp(r.s, r.m, now) }
}
