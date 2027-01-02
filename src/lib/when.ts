import type { Habit } from './types'
import { addDays, midnight, today } from './dates'
import { locale, tr } from './words'

/** A time the way the person reads a clock. */
export const clock = (at: string) => { const [h, m] = at.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) }
export const momentOf = (day: string, at: string) => { const d = midnight(day), [h, m] = at.split(':').map(Number); d.setHours(h, m); return d }
/** What somebody can answer to "When will you do it?". */
export const TIMES = [{ id: 'morning', at: '08:00', name: tr('Morning'), icon: 'sun' }, { id: 'midday', at: '12:30', name: tr('Midday'), icon: 'tab-today' }, { id: 'evening', at: '20:00', name: tr('Evening'), icon: 'moon' }] as const
/** The next time a clock shows this, in words. */
export const nextAt = (at: string, now = new Date()) => +momentOf(today(), at) <= +now ? tr('Tomorrow, {time}', { time: clock(at) }) : +at.slice(0, 2) >= 17 ? tr('Tonight, {time}', { time: clock(at) }) : tr('Today, {time}', { time: clock(at) })
/** The time somebody chose for a habit, while it is still to come today. fresh: nothing was ever ticked, so the first time may also be tomorrow. */
export const planned = (h: Pick<Habit, 'reminder'>, fresh = false, now = new Date()) => h.reminder && (fresh || +momentOf(today(), h.reminder) > +now) ? nextAt(h.reminder, now) : ''
/** The first day from tomorrow on for which this holds, within two weeks. */
export const firstDayFrom = (is: (day: string) => boolean) => { for (let i = 1; i <= 14; i++) { const d = addDays(today(), i); if (is(d)) return d } return null }
