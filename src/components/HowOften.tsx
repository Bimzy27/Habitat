import { useState } from 'react'
import type { Schedule } from '../lib/types'
import { DAY_NAMES, fmt, friendly, today } from '../lib/dates'
import { dates, every, isGoal, monthly, nextDays } from '../lib/rhythm'
import { Field, Num, Pick } from './ui'
import { list, tr } from '../lib/words'

type Way = 'daily' | 'set' | 'times' | 'every'
const wayOf = (x: Schedule): Way => x.type === 'daily' || x.type === 'every' ? x.type : isGoal(x) ? 'times' : 'set'

/** The answer to how often: four ways, and two of them for a week or a month. Something to leave out is for every day or for set days of the week. */
export function HowOften({ value: x, avoid, onChange }: { value: Schedule; avoid?: boolean; onChange: (x: Schedule) => void }) {
  const way = wayOf(x), t = today(), [n, setN] = useState(x.type === 'every' ? x.n : 2), ahead = x.type === 'every' || x.type === 'dates' && x.dates.length ? nextDays(x, t, 3) : []
  const go = (w: Way) => onChange(w === 'daily' ? { type: 'daily' } : w === 'set' ? { type: 'days', days: [0, 1, 2, 3, 4] } : w === 'times' ? { type: 'weekly', times: 3 } : every(n, t)), month = x.type === 'monthly' || x.type === 'dates'
  return <>
    <div className="ways"><Pick label={tr('How often')} value={way} options={[{ v: 'daily', label: tr('Every day') }, { v: 'set', label: tr('Set days') }, ...(avoid ? [] : [{ v: 'times' as const, label: tr('A few times') }, { v: 'every' as const, label: tr('Every few days') }])]} onChange={go} /></div>
    {(way === 'set' || way === 'times') && !avoid && <Pick label={tr('In a week or a month')} value={month ? 'month' : 'week'} options={[{ v: 'week', label: way === 'set' ? tr('Of the week') : tr('A week') }, { v: 'month', label: way === 'set' ? tr('Of the month') : tr('A month') }]}
      onChange={v => onChange(way === 'set' ? v === 'week' ? { type: 'days', days: [0, 1, 2, 3, 4] } : dates([1]) : v === 'week' ? { type: 'weekly', times: 3 } : monthly(2))} />}
    {x.type === 'days' && <div className="days">{DAY_NAMES.map((d, i) => <button type="button" key={d} aria-pressed={x.days.includes(i)} onClick={() => onChange({ type: 'days', days: x.days.includes(i) ? x.days.filter(y => y !== i) : [...x.days, i].sort() })}>{d}</button>)}</div>}
    {x.type === 'dates' && <><div className="days month-days" role="group" aria-label={tr('Days of the month')}>{Array.from({ length: 31 }, (_, i) => i + 1).map(d => <button type="button" key={d} aria-pressed={x.dates.includes(d)} onClick={() => onChange(dates(x.dates.includes(d) ? x.dates.filter(y => y !== d) : [...x.dates, d]))}>{d}</button>)}</div>
      {x.dates.some(d => d > 28) && <p className="note">{tr('In a shorter month its last day stands in.')}</p>}</>}
    {x.type === 'weekly' && <Pick label={tr('Times a week')} value={x.times} options={[1, 2, 3, 4, 5, 6].map(v => ({ v, label: String(v) }))} onChange={times => onChange({ type: 'weekly', times })} />}
    {x.type === 'monthly' && <><Pick label={tr('Times a month')} value={x.times} options={[...new Set([1, 2, 3, 4, 6, 8, x.times])].sort((a, b) => a - b).map(v => ({ v, label: String(v) }))} onChange={times => onChange(monthly(times))} /><p className="note">{tr('Any day will do. It only counts as open when the month runs short.')}</p></>}
    {x.type === 'every' && <div className="two-fields"><Field label={tr('Days apart')}><Num value={x.n} min={2} max={90} step={1} onChange={v => { const to = Math.round(v ?? 2); setN(to); onChange(every(to, nextDays(x, t, 1)[0])) }} /></Field>
      <Field label={tr('Next time')}><input type="date" min={t} value={nextDays(x, t, 1)[0]} onChange={e => e.target.value && onChange(every(x.n, e.target.value))} /></Field></div>}
    {ahead.length > 0 && <p className="note">{tr('Next: {days}', { days: list(ahead.map(d => d === t ? friendly(d) : fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }))) })}</p>}
  </>
}
