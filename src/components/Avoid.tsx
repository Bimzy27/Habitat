import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { today } from '../lib/dates'
import { isDone, slipped } from '../lib/streaks'
import { setLog } from '../lib/store'
import { momentOf } from '../lib/when'
import { drop, notes } from '../lib/notes'
import { toast } from './ui'
import { tr } from '../lib/words'

/* Something to leave out, such as cigarettes. A day without it only shows at its end, so nobody is asked before the evening, and nothing ticks by itself: the person says how it went. */

const EVENING = '18:00'
/** Whether the day is far enough along to say so. A reminder that comes earlier asks earlier. */
export const asksNow = (h: Habit, d: DateKey, now = new Date()) => d < today() || +now >= +momentOf(d, h.reminder && h.reminder < EVENING ? h.reminder : EVENING)
/** The same for a row on the screen, which begins to ask when its hour comes. */
export function useAsks(h: Habit, d: DateKey) {
  const [, beat] = useState(0), asks = !h.avoid || asksNow(h, d)
  useEffect(() => { if (asks) return; const t = setInterval(() => { if (asksNow(h, d)) beat(n => n + 1) }, 30_000); return () => clearInterval(t) }, [asks, h, d])
  return asks
}
export const tooSoon = () => toast(tr('The day is not over yet. Say so this evening.'))
/** Kind, and still written down as what it was. */
const noted = () => tr('Noted. The days you held out still count.'), unsay = () => notes().filter(n => n.says === noted()).forEach(n => drop(n.id))
export const slip = (s: State, h: Habit, d: DateKey) => { const was = s.logs[d]?.[h.id] ?? null; setLog(d, h.id, 0); toast(noted(), () => setLog(d, h.id, was)) }

/** The answers on its row. plain: on its own page and in the calendar, where a slip can be written down at any hour. */
export function Answer({ s, h, d, asks, plain, onYes }: { s: State; h: Habit; d: DateKey; asks: boolean; plain?: boolean; onYes: () => void }) {
  if (isDone(s, h, d)) return null
  if (slipped(s, h, d)) return <button className="btn small" aria-label={tr('Undo, {name}', { name: h.name })} onClick={() => { unsay(); setLog(d, h.id, null) }}>{tr('Undo')}</button>
  return asks || plain ? <span className="answer" role="group" aria-label={tr('Did you hold out?')}>{asks && <button className="btn small solid" onClick={onYes}><Check size={16} aria-hidden />{tr('Yes')}</button>}<button className="btn small" onClick={() => slip(s, h, d)}>{tr('Slipped')}</button></span> : null
}
