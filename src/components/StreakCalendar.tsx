import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { DateKey, State } from '../lib/types'
import { addDays, DAY_NAMES, fmt, range, today, weekStart } from '../lib/dates'
import { isDone, ribbon, streak } from '../lib/streaks'
import { HabitIcon } from './ui'
import { num, tr } from '../lib/words'

export function StreakCalendar({ s, onDay }: { s: State; onDay: (d: DateKey) => void }) {
  const t = today()
  const [month, setMonth] = useState(t.slice(0, 7)), [only, setOnly] = useState<string | null>(null)
  const habits = s.habits.filter(h => !h.archived)
  const rows = useMemo(() => habits.map(h => { const k = streak(s, h, t); return { h, k, marks: ribbon(k.runs) } }), [s, t])
  const focus = rows.some(r => r.h.id === only) ? only : null
  const lanes = focus ? rows.filter(r => r.h.id === focus) : rows.slice(0, 7)
  const first = month + '-01', next = addDays(first, 32).slice(0, 7), last = addDays(next + '-01', -1)
  const days = range(weekStart(first), addDays(weekStart(last), 6))
  return (
    <section className="cal" aria-label={tr('Streak calendar')}>
      <header>
        <h2>{fmt(first, { month: 'long', year: 'numeric' })}</h2>
        <div>
          <button className="icon-btn" aria-label={tr('Previous month')} onClick={() => setMonth(addDays(first, -1).slice(0, 7))}><ChevronLeft size={20} /></button>
          <button className="icon-btn" aria-label={tr('Next month')} disabled={next > t.slice(0, 7)} onClick={() => setMonth(next)}><ChevronRight size={20} /></button>
        </div>
      </header>
      <div className="cal-names" aria-hidden>{DAY_NAMES.map(d => <span key={d}>{d}</span>)}</div>
      <div className="cal-grid">
        {days.map(d => {
          const out = d.slice(0, 7) !== month, done = lanes.filter(r => isDone(s, r.h, d))
          return (
            <button key={d} className={'cell' + (out ? ' out' : '') + (d === t ? ' now' : '')} aria-current={d === t ? 'date' : undefined} disabled={d > t} onClick={() => onDay(d)}
              aria-label={`${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}. ${done.length ? tr('{habits} done', { habits: done.map(r => r.h.name).join(', ') }) : tr('Nothing done')}`}>
              <span className="num">{+d.slice(8)}</span>
              <span className={'lanes' + (focus ? ' solo' : '')}>
                {lanes.map(r => { const m = r.marks.get(d); return <i key={r.h.id} className={m ? `rib ${m.state}${m.left ? ' l' : ''}${m.right ? ' r' : ''}` : 'rib'} style={{ ['--c' as string]: `var(--deep-${r.h.color})` }} /> })}
              </span>
            </button>
          )
        })}
      </div>
      <div className="cal-key" role="group" aria-label={tr('Show one habit')}>
        {rows.map(({ h, k }) => (
          <button key={h.id} aria-pressed={focus === h.id} onClick={() => setOnly(focus === h.id ? null : h.id)} style={{ ['--c' as string]: `var(--deep-${h.color})` }}>
            <i /><HabitIcon name={h.icon} size={22} />{h.name}<b>{k.unit === 'month' ? tr('{n} mo@months', { n: k.current }) : k.unit === 'week' ? tr('{n} wk', { n: k.current }) : num(k.current)}</b>
          </button>
        ))}
      </div>
    </section>
  )
}
