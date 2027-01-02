import type { ReactNode } from 'react'

/**
 * What the app has to say in passing, one after the other, so that none is wiped out by the next. Shown by `Toasts` in components/ui.tsx.
 * game: news of the game, such as a find. It lets answers to a tap go first, waits until the ticking of habits has stopped for a moment, and in the calm view until the game is open.
 */
export interface Note { id: number; says?: string; undo?: () => void; card?: (close: () => void) => ReactNode; game?: boolean; /** When it came up. */ at?: number }
const MOST = 8
/** How long each stays: alone, and while others wait. What can be undone stays long enough to be read and reached either way. */
export const staysFor = (n: Note, crowd: boolean) => n.undo ? crowd ? 6000 : 10_000 : n.card ? crowd ? 4000 : 6000 : crowd ? 2500 : 3500
let list: Note[] = [], count = 0, busy = -1e9
const ears = new Set<() => void>(), tell = (l: Note[]) => { list = l; ears.forEach(f => f()) }
export const notes = () => list
export const onNotes = (f: () => void) => { ears.add(f); return () => { ears.delete(f) } }
/** Adds one. An answer to what was just done goes before news of the game that is still waiting, and the same words are not said twice in a row. */
export function push(n: Omit<Note, 'id' | 'at'>) {
  if (n.says && list.some(x => x.says === n.says && !x.undo && !n.undo)) return
  const all = [...list], at = n.game ? -1 : all.findIndex(x => x.game && !x.at); all.splice(at < 0 ? all.length : at, 0, { ...n, id: ++count })
  while (all.length > MOST) { const i = all.findIndex(x => !x.at && !x.undo); if (i < 0) break; all.splice(i, 1) }
  tell(all)
}
export const drop = (id: number) => tell(list.filter(x => x.id !== id))
/** A habit was just ticked: news of the game waits until that is over. */
export const holdNews = () => { busy = Date.now() }
export const holds = (now = Date.now()) => Math.max(0, busy + 1500 - now)
/** The one to show now: the one that is up already, or else the first that may. */
export const nextNote = (l: Note[], news: boolean) => l.find(x => x.at) ?? l.find(x => !x.game || news)
/** For tests, and when everything was wiped. */
export const hush = () => { busy = -1e9; tell([]) }
