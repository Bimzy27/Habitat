import { useEffect, useRef } from 'react'
import { Check, ExternalLink, FastForward, Minus, Plus } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { isAuto, isDone, isSkipped, on, stepOf, streak, valueOn, weekCount } from '../lib/streaks'
import { setLog, setSkip } from '../lib/store'
import { today, weekStart } from '../lib/dates'
import { AppUsage, isAndroid } from '../lib/native'
import { HabitIcon, toast } from './ui'
import { TimerButton, useSeconds } from './Timer'
import { isRunning, leftOf, timed } from '../lib/timer'
import { canSkip, useHold } from './Skip'
import { Gives, Hint } from './Hint'
import { Chest } from '../game/ui/bits'
import type { Worth } from '../game/ui/useGame'
import { burst, punch } from './juice'
import { locale, spell, tr } from '../lib/words'
import { sfx } from '../lib/sound'
import type { Go } from '../App'

export const toggle = (s: State, h: Habit, d: DateKey) => {
  const done = isDone(s, h, d), hand = s.logs[d]?.[h.id]
  if (!done) return setLog(d, h.id, on(h, d).target)
  // Clearing a hand-entered tick falls back to synced data; if that also says done, record a clear "no".
  const without = { ...s, logs: { ...s.logs, [d]: Object.fromEntries(Object.entries(s.logs[d] ?? {}).filter(([k]) => k !== h.id)) } }
  setLog(d, h.id, hand !== undefined && !isDone(without, h, d) ? null : 0)
}
export const openApp = async (h: Habit) => {
  if (h.source.kind !== 'app') return
  if (!(await AppUsage.launch({ packageName: h.source.packageName })).opened) toast(tr('{app} is not installed on this phone.', { app: h.source.appName }))
}
export const sourceNote = (h: Habit) => h.source.kind === 'workout' ? tr('From your workouts') : h.source.kind === 'steps' ? tr('From your steps') : tr('From your food log')

/** gives: what it is worth in the game. Only shown for today, where it can still be earned. first: the very first one of a new player, which shows where to tap. go: for the button that opens the log a habit ticks itself from. Food stays open all day, there is more than one meal. */
export function HabitRow({ s, h: habit, d, plain, gives, first, go }: { s: State; h: Habit; d: DateKey; plain?: boolean; gives?: Worth; first?: boolean; go?: Go }) {
  const h = on(habit, d), v = valueOn(s, h, d), done = isDone(s, h, d), k = streak(s, habit), count = h.target > 1, skipped = !plain && isSkipped(s, h, d), hold = useHold(s, habit, !plain && canSkip(s, habit, d))
  // However it was finished, by hand, by a counter or by another app, the ring bursts. Only after the fact, so ticking is never slowed.
  const tick = useRef<HTMLButtonElement>(null), was = useRef({ done, d })
  useEffect(() => { if (done && !was.current.done && was.current.d === d) { sfx('done'); const c = `var(--s-${h.color})`; burst(tick.current, { colors: [c, '#ffd45c', c, '#fff3c0'], n: 18, reach: 44, ring: true, ms: 780, size: 23 }); punch(tick.current?.querySelector('.token') ?? null, 1.42, 520) } else if (!done && was.current.done && was.current.d === d) sfx('undone'); was.current = { done, d } }, [done, d])
  const step = stepOf(h), clock = timed(h) && d === today() && (!done || isRunning(s, h.id)), had = clock ? h.target - leftOf(s, habit) / 60_000 : v
  useSeconds(clock && isRunning(s, h.id))
  const wk = h.schedule.type === 'weekly' ? tr('{k} of {n} this week', { k: weekCount(s, h, weekStart(d)), n: h.schedule.times }) : ''
  // Time in a linked app shows whether it ticks the habit or not.
  const mins = h.source.kind === 'app' ? Math.floor(s.appUsage[h.source.packageName]?.[d] ?? 0) : 0
  const sub = [first ? tr('Tap the icon when done') : skipped ? tr('Skipped today') : '', h.source.kind === 'app' ? mins > 0 ? tr('{n} min in {app}', { n: mins, app: h.source.appName }) : '' : isAuto(s, h, d) ? sourceNote(h) : '', wk, !plain && k.current > 0 ? spell(k.current, k.unit) : !plain && k.best > 2 ? tr('Best {n}', { n: k.best }) : ''].filter(Boolean)
  return (
    <li className={'habit' + (done ? ' done' : first ? ' first' : skipped ? ' skipped' : '')} {...hold.on} style={{ ['--c' as string]: `var(--s-${h.color})` }}>
      <button ref={tick} className="tick" role="checkbox" aria-checked={done} aria-label={h.name} onClick={() => toggle(s, habit, d)}>
        {(count || clock) && !done && <svg className="ring" viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r="24.5" pathLength="100" strokeDasharray={`${Math.min(100, (had / h.target) * 100)} 100`} /></svg>}
        <HabitIcon name={h.icon} size={36} />
        {done && <span className="badge"><Check size={13} strokeWidth={4} /></span>}
      </button>
      <div className="habit-t"><strong>{h.name}</strong>{sub.length > 0 && <small>{sub.map(x => <span key={x}>{x}</span>)}</small>}</div>
      {hold.sheet}{skipped ? <button className="btn small" aria-label={tr('Undo') + ', ' + h.name} onClick={() => setSkip(d, h.id, false)}>{tr('Undo')}</button> : clock ? <TimerButton s={s} h={habit} /> : count ? (
        <div className="stepper">
          <button aria-label={tr('Less, {name}', { name: h.name })} disabled={v <= 0} onClick={() => setLog(d, h.id, Math.max(0, v - step))}><Minus size={16} /></button>
          <span aria-live="polite"><b>{(h.timer ? Math.floor(v) : v).toLocaleString(locale)}</b>/{h.target.toLocaleString(locale)}{plain && h.unit ? ` ${h.unit}` : ''}</span>
          <button aria-label={tr('More, {name}', { name: h.name })} onClick={() => { sfx('logged'); setLog(d, h.id, v + step) }}><Plus size={16} /></button>
        </div>
      ) : h.source.kind === 'app' && isAndroid && !done && d === today() ? <button className="btn small" onClick={() => openApp(h)}>{tr('Open {app}', { app: h.source.appName })}<ExternalLink size={14} /></button>
        : go && (h.source.kind === 'food' || h.source.kind === 'workout' && !done) ? <button className="btn small" aria-label={h.source.kind === 'food' ? tr('Log food') : tr('Log workout')} onClick={() => h.source.kind === 'food' ? go('food') : go('body', 'workout')}>{tr('Log')}</button> : null}
      {gives && !skipped && <Hint className={'worth' + (done ? ' got' : '')} say={tr(done ? '{name}, gave {xp} XP' : '{name}, gives {xp} XP', { name: h.name, xp: gives.xp })} title={tr(done ? '{name} gave' : '{name} gives', { name: h.name })} tip={<Gives list={[
        { art: <HabitIcon name="star" size={44} />, big: tr('+{n} XP', { n: gives.xp }) }, { art: <FastForward size={44} strokeWidth={0} fill="currentColor" />, big: tr('+{n} h', { n: gives.hours < 1 ? Math.round(gives.hours * 10) / 10 : Math.round(gives.hours) }), small: tr('of fighting') }, { art: <Chest grade="chest" size={48} />, big: `+${gives.chest}%`, small: tr('next chest') }]} />}>
        {done ? <Check size={14} strokeWidth={4} /> : '+'}{tr('{n} XP', { n: gives.xp })}</Hint>}
    </li>
  )
}
