import { way } from '../lib/trail'
import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, LayoutGrid } from 'lucide-react'
import type { DateKey, State } from '../lib/types'
import { addDays, fmt, friendly, lastDays, today, weekStart } from '../lib/dates'
import { isDone, streak, weekCount } from '../lib/streaks'
import { activeOn, eatenOn, latestWeight, plan } from '../lib/nutrition'
import { tracks, type Extra } from '../lib/extras'
import { set, WIDGETS } from '../lib/store'
import { isAndroid, isPhone } from '../lib/native'
import { HEALTH } from '../lib/update'
import { StreakCalendar } from '../components/StreakCalendar'
import { HabitRow, openApp } from '../components/HabitRow'
import { Bars, Line, type Point } from '../components/Charts'
import { Back, HabitIcon, Pick, Sheet } from '../components/ui'
import { Safe } from '../game/ui/bits'
import { LateGain } from '../game/ui/Late'
import { Holds, Kept, Weekdays, Weeks } from './Going'
import type { Go } from '../App'
import { locale, num, tr, spell } from '../lib/words'

/** Whether this device can fill the charts by itself. */
const reads = isAndroid && HEALTH

const pts = (n: number, f: (d: DateKey) => number | null): Point[] =>
  lastDays(n).map(d => ({ key: d, label: friendly(d), short: fmt(d, n > 31 ? { day: 'numeric', month: 'short' } : { day: 'numeric' }), value: f(d) }))
export const Card = ({ title, big, children, action, wide, art }: { title: string; art?: string; big?: ReactNode; children?: ReactNode; action?: ReactNode; wide?: boolean }) => (
  <section className={'card' + (wide ? ' wide' : '')}><header><h2>{art && <HabitIcon name={art} size={34} />}{title}</h2>{action}</header>{big && <p className="big">{big}</p>}{children}</section>
)

const Eaten = ({ s }: { s: State }) => {
  const t = plan(s.profile, latestWeight(s)).target, p = pts(14, d => eatenOn(s, d) || null), logged = p.filter(x => x.value)
  return <Card title={tr('Calories eaten')} big={logged.length ? <>{Math.round(logged.reduce((a, x) => a + x.value!, 0) / logged.length).toLocaleString(locale)}<span> {tr('a day on logged days')}</span></> : undefined}>
    <Bars title={tr('Calories eaten, last 14 days')} points={p} unit={tr('kcal')} color="var(--s-2)" target={t ? { value: t, label: tr('Target') } : undefined} empty={tr('Meals you log will build up here, next to your target.')} />
  </Card>
}
const Burned = ({ s, go }: { s: State; go: Go }) => {
  const resting = plan(s.profile, latestWeight(s)).resting
  return <Card title={tr('Calories burned')} big={<>{activeOn(s, today()).toLocaleString(locale)}<span> {tr('moving today')}</span></>}>
    <Bars title={tr('Calories burned moving, last 14 days')} points={pts(14, d => activeOn(s, d) || null)} unit={tr('kcal')} color="var(--s-8)"
      empty={<><p>{reads ? tr('Connect Health Connect, or log a workout, to see what you burn.') : tr('Log a workout to see what you burn.')}</p><button className="btn small" onClick={() => go(reads ? 'settings' : 'body')}>{reads ? tr('Connect') : tr('Log a workout')}</button></>} />
    {resting && <p className="note">{tr('Your body also uses about {n} a day at rest.', { n: resting })}</p>}
  </Card>
}
const Gym = ({ s, go }: { s: State; go: Go }) => {
  const h = s.habits.find(x => !x.archived && x.source.kind === 'workout' && x.source.group === 'gym') ?? s.habits.find(x => !x.archived && /gym/i.test(x.name))
  if (!h) return <Card art="gym" title={tr('Gym visits')}><div className="empty"><p>{tr('Add a gym habit to count your visits each week.')}</p><button className="btn small" onClick={() => go('habits')}>{tr('Add a habit')}</button></div></Card>
  const w0 = weekStart(today()), goal = h.schedule.type === 'weekly' ? h.schedule.times : null
  const points = Array.from({ length: 8 }, (_, i) => addDays(w0, (i - 7) * 7)).map(w => ({ key: w, label: w === w0 ? tr('This week') : tr('Week of {date}', { date: fmt(w, { day: 'numeric', month: 'short' }) }), short: fmt(w, { day: 'numeric', month: 'numeric' }), value: weekCount(s, h, w) }))
  const month = lastDays(+today().slice(8)).filter(d => isDone(s, h, d)).length
  return <Card art="gym" title={tr('Gym visits')} big={<>{weekCount(s, h, w0)}<span> {goal ? tr('of {n} this week, {k} this month', { n: goal, k: month }) : tr('this week, {k} this month', { k: month })}</span></>}>
    <Bars title={tr('Gym days per week')} points={points} unit={tr('days')} color={`var(--s-${h.color})`} target={goal ? { value: goal, label: tr('Goal') } : undefined} height={130} empty={tr('Tick off a gym day or log a workout and your weeks will show here.')} />
  </Card>
}
/** Minutes in the apps someone linked to a habit, one app at a time. */
const LinkedApps = ({ s, go }: { s: State; go: Go }) => {
  const linked = s.habits.flatMap(h => !h.archived && h.source.kind === 'app' ? [{ h, id: h.source.packageName, name: h.source.appName }] : []).filter((x, i, all) => all.findIndex(y => y.id === x.id) === i), [pick, setPick] = useState('')
  const now = linked.find(x => x.id === pick) ?? linked[0]
  if (!now) return null
  const { h, id, name } = now, k = streak(s, h)
  return <Card art={h.icon} title={name} action={isAndroid && <button className="btn small" onClick={() => openApp(h)}>{tr('Open {app}', { app: name })}</button>} big={<>{k.current}<span> {k.unit === 'month' ? tr('month in a row, best {best}|months in a row, best {best}', { n: k.current, best: k.best }) : k.unit === 'week' ? tr('week in a row, best {best}|weeks in a row, best {best}', { n: k.current, best: k.best }) : tr('day in a row, best {best}|days in a row, best {best}', { n: k.current, best: k.best })}</span></>}>
    {linked.length > 1 && <Pick label={tr('App')} value={id} options={linked.map(x => ({ v: x.id, label: x.name }))} onChange={setPick} />}
    <Bars title={tr('Minutes in {app}, last 14 days', { app: name })} points={pts(14, d => s.appUsage[id]?.[d] ?? null)} unit={tr('min')} color={`var(--s-${h.color})`} height={130}
      empty={isAndroid ? <><p>{tr('Let Streakbound see how long {app} is open to fill this chart.', { app: name })}</p><button className="btn small" onClick={() => go('settings')}>{tr('Set up')}</button></> : tr('Your phone counts the minutes. Sign in with the same account there and here to see them.')} />
  </Card>
}
const WeightCard = ({ s, go }: { s: State; go: Go }) => {
  const w = latestWeight(s), goal = s.profile.goalKg
  return <Card title={tr('Weight')} action={<button className="btn small" onClick={() => go('body', 'weight')}>{tr('Log weight')}</button>} big={w ? <>{num(w, 1)}<span> {goal ? tr('kg, goal {n}', { n: goal }) : tr('kg')}</span></> : undefined}>
    <WeightChart s={s} />
  </Card>
}
export const WeightChart = ({ s, days = 60 }: { s: State; days?: number }) => {
  const by = new Map(s.weights.map(w => [w.date, w.kg])), g = s.profile.goalKg
  return <Line title={tr('Weight, last {n} days', { n: days })} points={pts(days, d => by.get(d) ?? null)} unit={tr('kg')} color="var(--s-1)" target={g ? { value: g, label: tr('Goal') } : undefined} empty={tr('Log your weight now and then to see where it is heading.')} />
}
const Steps = ({ s, go }: { s: State; go: Go }) => {
  const h = s.habits.find(x => !x.archived && x.source.kind === 'steps'), v = s.daily[today()]?.steps
  return <Card art="steps" title={tr('Steps')} big={v !== undefined ? <>{v.toLocaleString(locale)}<span> {tr('today')}</span></> : undefined}>
    <Bars title={tr('Steps, last 14 days')} points={pts(14, d => s.daily[d]?.steps ?? null)} unit={tr('steps')} color="var(--s-3)" target={h ? { value: h.target, label: tr('Goal') } : undefined} height={130}
      empty={!HEALTH && isPhone ? tr('Steps that another device on your account reads show up here.') : isAndroid ? <><p>{tr('Steps come from Health Connect.')}</p><button className="btn small" onClick={() => go('settings')}>{tr('Connect')}</button></> : tr('Your phone reads steps through Health Connect. Sign in with the same account there and here to see them.')} />
  </Card>
}

// Habits first: what somebody opens this page for.
const CHARTS: Record<string, (p: { s: State; go: Go }) => ReactNode> = { kept: Kept, weeks: Weeks, holds: Holds, weekdays: Weekdays, eaten: Eaten, burned: Burned, gym: Gym, bend: LinkedApps, weight: WeightCard, steps: Steps }
/** Charts of what not everybody keeps track of: one of these is enough. */
const ABOUT: Record<string, Extra[]> = { eaten: ['food'], burned: ['food', 'workouts'], gym: ['workouts'], weight: ['weight'] }
/** A chart that could only ever be empty is left out: no app is linked, or nothing counts the steps. */
const has = (s: State, id: string) => id === 'bend' ? s.habits.some(h => !h.archived && h.source.kind === 'app') : id !== 'steps' || s.habits.some(h => !h.archived && h.source.kind === 'steps') || Object.values(s.daily).some(d => d.steps)
const fits = (s: State, id: string) => id in CHARTS && has(s, id) && (!ABOUT[id] || ABOUT[id].some(x => tracks(s, x)))
/** The charts, in the person's own order. The list also holds parts of older versions, which stay where they are. */
function Arrange({ s, onClose }: { s: State; onClose: () => void }) {
  const list = s.widgets.filter(w => fits(s, w.id))
  const move = (i: number, by: number) => set(x => { const w = [...x.widgets], a = w.findIndex(y => y.id === list[i].id), b = w.findIndex(y => y.id === list[i + by].id); [w[a], w[b]] = [w[b], w[a]]; return { ...x, widgets: w } })
  return <Sheet title={tr('Arrange charts')} onClose={onClose}>
    <ul className="arrange">{list.map((w, i) => <li key={w.id}>
      <label><input type="checkbox" checked={w.on} onChange={() => set(x => ({ ...x, widgets: x.widgets.map(y => y.id === w.id ? { ...y, on: !y.on } : y) }))} />{WIDGETS[w.id]}</label>
      <button className="icon-btn" aria-label={tr('Move {what} up', { what: WIDGETS[w.id] })} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
      <button className="icon-btn" aria-label={tr('Move {what} down', { what: WIDGETS[w.id] })} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
    </li>)}</ul>
  </Sheet>
}

export function Trends({ s, go }: { s: State; go: Go }) {
  const [arrange, setArrange] = useState(false)
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Trends')}</h1></div><button className="icon-btn" aria-label={tr('Arrange charts')} onClick={() => setArrange(true)}><LayoutGrid size={21} /></button></header>
    <div className="board">{s.widgets.filter(w => w.on && fits(s, w.id)).map(w => { const Chart = CHARTS[w.id]; return <div key={w.id} className="w"><Chart s={s} go={go} /></div> })}</div>
    {arrange && <Arrange s={s} onClose={() => setArrange(false)} />}
  </>
}

const Streaks = ({ s }: { s: State }) => {
  const rows = s.habits.filter(h => !h.archived).map(h => ({ h, k: streak(s, h) })).sort((a, b) => b.k.current * b.k.per - a.k.current * a.k.per)
  if (!rows.length) return null
  return <Card art="star" title={tr('Streaks')}>
    <ul className="streaks">{rows.map(({ h, k }) => (
      <li key={h.id} style={{ ['--c' as string]: `var(--s-${h.color})` }}>
        <span><HabitIcon name={h.icon} size={26} />{h.name}</span>
        <b>{spell(k.current, k.unit)}</b>
        <div className="track" role="img" aria-label={tr('Current {n}, best {best}', { n: k.current, best: k.best })}><i style={{ width: `${k.best ? (k.current / k.best) * 100 : 0}%` }} /></div>
        <small>{k.current > 0 && k.current >= k.best ? tr('Your best yet') : tr('Best {n}', { n: k.best })}</small>
      </li>))}</ul>
  </Card>
}
export function Calendar({ s, go }: { s: State; go: Go }) {
  const [day, setDay] = useState<DateKey | null>(null)
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Calendar')}</h1></div></header>
    <div className="board plain"><div className="w"><StreakCalendar s={s} onDay={setDay} /></div><div className="w"><Streaks s={s} /></div></div>
    {day && <Sheet title={friendly(day)} onClose={() => setDay(null)}>
      <ul className="habits">{s.habits.filter(h => !h.archived).map(h => <HabitRow key={h.id} s={s} h={h} d={day} plain />)}</ul>
      {day < today() && <Safe quiet><LateGain s={s} /></Safe>}
      {!s.habits.length && <p className="note">{tr('Add a habit first, then you can fill in past days here.')}</p>}
      {tracks(s, 'food') && <p className="note">{tr('{n} kcal eaten, {k} burned moving', { n: eatenOn(s, day), k: activeOn(s, day) })}</p>}
    </Sheet>}
  </>
}
