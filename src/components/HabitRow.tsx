import { useEffect, useRef } from 'react'
import { Check, ExternalLink, Minus, Plus } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { isAuto, isDone, streak, valueOn, weekCount } from '../lib/streaks'
import { setLog } from '../lib/store'
import { today, weekStart } from '../lib/dates'
import { AppUsage, isAndroid } from '../lib/native'
import { HabitIcon, toast } from './ui'
import { burst, punch } from './juice'

export const toggle = (s: State, h: Habit, d: DateKey) => {
  const done = isDone(s, h, d), hand = s.logs[d]?.[h.id]
  if (!done) return setLog(d, h.id, h.target)
  // Clearing a hand-entered tick falls back to synced data; if that also says done, record a clear "no".
  const without = { ...s, logs: { ...s.logs, [d]: Object.fromEntries(Object.entries(s.logs[d] ?? {}).filter(([k]) => k !== h.id)) } }
  setLog(d, h.id, hand !== undefined && !isDone(without, h, d) ? null : 0)
}
export const openApp = async (h: Habit) => {
  if (h.source.kind !== 'app') return
  if (!(await AppUsage.launch({ packageName: h.source.packageName })).opened) toast(`${h.source.appName} is not installed on this phone.`)
}
export const sourceNote = (h: Habit) => h.source.kind === 'app' ? `Seen in ${h.source.appName}` : h.source.kind === 'workout' ? 'From your workouts' : h.source.kind === 'steps' ? 'From your steps' : 'From your food log'

export function HabitRow({ s, h, d, plain, xp }: { s: State; h: Habit; d: DateKey; plain?: boolean; xp?: number }) {
  const v = valueOn(s, h, d), done = isDone(s, h, d), k = streak(s, h), count = h.target > 1
  // However it was finished, by hand, by a counter or by another app, the ring bursts. Only after the fact, so ticking is never slowed.
  const tick = useRef<HTMLButtonElement>(null), was = useRef({ done, d })
  useEffect(() => { if (done && !was.current.done && was.current.d === d) { const c = `var(--s-${h.color})`; burst(tick.current, { colors: [c, '#ffd45c', c, '#fff3c0'], n: 18, reach: 44, ring: true, ms: 780, size: 23 }); punch(tick.current?.querySelector('.token') ?? null, 1.42, 520) } was.current = { done, d } }, [done, d])
  const step = h.target >= 1000 ? 500 : h.target >= 100 ? 10 : 1
  const wk = h.schedule.type === 'weekly' ? `${weekCount(s, h, weekStart(d))} of ${h.schedule.times} this week` : ''
  const sub = [isAuto(s, h, d) ? sourceNote(h) : '', wk, !plain && k.current > 0 ? `${k.current} ${k.unit}${k.current > 1 ? 's' : ''} in a row` : '', xp && !done ? `+${xp} XP` : ''].filter(Boolean)
  return (
    <li className={'habit' + (done ? ' done' : '')} style={{ ['--c' as string]: `var(--s-${h.color})` }}>
      <button ref={tick} className="tick" role="checkbox" aria-checked={done} aria-label={h.name} onClick={() => toggle(s, h, d)}>
        {count && !done && <svg className="ring" viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r="24.5" pathLength="100" strokeDasharray={`${Math.min(100, (v / h.target) * 100)} 100`} /></svg>}
        <HabitIcon name={h.icon} size={36} />
        {done && <span className="badge"><Check size={13} strokeWidth={4} /></span>}
      </button>
      <div className="habit-t"><strong>{h.name}</strong>{sub.length > 0 && <small>{sub.map(x => <span key={x}>{x}</span>)}</small>}</div>
      {count ? (
        <div className="stepper">
          <button aria-label={`Less, ${h.name}`} disabled={v <= 0} onClick={() => setLog(d, h.id, Math.max(0, v - step))}><Minus size={16} /></button>
          <span><b>{v.toLocaleString()}</b> / {h.target.toLocaleString()}{h.unit ? ` ${h.unit}` : ''}</span>
          <button aria-label={`More, ${h.name}`} onClick={() => setLog(d, h.id, v + step)}><Plus size={16} /></button>
        </div>
      ) : h.source.kind === 'app' && isAndroid && !done && d === today() ? <button className="btn small" onClick={() => openApp(h)}>Open {h.source.appName}<ExternalLink size={14} /></button> : null}
    </li>
  )
}
