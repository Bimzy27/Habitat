import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, LayoutGrid } from 'lucide-react'
import type { DateKey, State } from '../lib/types'
import { addDays, fmt, friendly, lastDays, today, weekStart } from '../lib/dates'
import { isDone, streak, weekCount } from '../lib/streaks'
import { activeOn, eatenOn, latestWeight, plan } from '../lib/nutrition'
import { set, WIDGETS } from '../lib/store'
import { isAndroid } from '../lib/native'
import { HEALTH } from '../lib/update'
import { StreakCalendar } from '../components/StreakCalendar'
import { HabitRow, openApp } from '../components/HabitRow'
import { Bars, Line, type Point } from '../components/Charts'
import { Back, HabitIcon, Pick, Sheet } from '../components/ui'
import type { Go } from '../App'

/** Whether this device can fill the charts by itself. */
const reads = isAndroid && HEALTH

const pts = (n: number, f: (d: DateKey) => number | null): Point[] =>
  lastDays(n).map(d => ({ key: d, label: friendly(d), short: fmt(d, n > 31 ? { day: 'numeric', month: 'short' } : { day: 'numeric' }), value: f(d) }))
export const Card = ({ title, big, children, action, wide, art }: { title: string; art?: string; big?: ReactNode; children?: ReactNode; action?: ReactNode; wide?: boolean }) => (
  <section className={'card' + (wide ? ' wide' : '')}><header><h2>{art && <HabitIcon name={art} size={34} />}{title}</h2>{action}</header>{big && <p className="big">{big}</p>}{children}</section>
)

const Eaten = ({ s }: { s: State }) => {
  const t = plan(s.profile, latestWeight(s)).target, p = pts(14, d => eatenOn(s, d) || null), logged = p.filter(x => x.value)
  return <Card title="Calories eaten" big={logged.length ? <>{Math.round(logged.reduce((a, x) => a + x.value!, 0) / logged.length).toLocaleString()}<span> a day on logged days</span></> : undefined}>
    <Bars title="Calories eaten, last 14 days" points={p} unit="kcal" color="var(--s-2)" target={t ? { value: t, label: 'Target' } : undefined} empty="Meals you log will build up here, next to your target." />
  </Card>
}
const Burned = ({ s, go }: { s: State; go: Go }) => {
  const resting = plan(s.profile, latestWeight(s)).resting
  return <Card title="Calories burned" big={<>{activeOn(s, today()).toLocaleString()}<span> moving today</span></>}>
    <Bars title="Calories burned moving, last 14 days" points={pts(14, d => activeOn(s, d) || null)} unit="kcal" color="var(--s-8)"
      empty={<><p>{reads ? 'Connect Health Connect, or log a workout, to see what you burn.' : 'Log a workout to see what you burn.'}</p><button className="btn small" onClick={() => go(reads ? 'settings' : 'body')}>{reads ? 'Connect' : 'Log a workout'}</button></>} />
    {resting && <p className="note">Your body also uses about {resting.toLocaleString()} a day at rest.</p>}
  </Card>
}
const Gym = ({ s, go }: { s: State; go: Go }) => {
  const h = s.habits.find(x => !x.archived && x.source.kind === 'workout' && x.source.group === 'gym') ?? s.habits.find(x => !x.archived && /gym/i.test(x.name))
  if (!h) return <Card art="gym" title="Gym visits"><div className="empty"><p>Add a gym habit to count your visits each week.</p><button className="btn small" onClick={() => go('habits')}>Add a habit</button></div></Card>
  const w0 = weekStart(today()), goal = h.schedule.type === 'weekly' ? h.schedule.times : null
  const points = Array.from({ length: 8 }, (_, i) => addDays(w0, (i - 7) * 7)).map(w => ({ key: w, label: w === w0 ? 'This week' : `Week of ${fmt(w, { day: 'numeric', month: 'short' })}`, short: fmt(w, { day: 'numeric', month: 'numeric' }), value: weekCount(s, h, w) }))
  const month = lastDays(+today().slice(8)).filter(d => isDone(s, h, d)).length
  return <Card art="gym" title="Gym visits" big={<>{weekCount(s, h, w0)}<span>{goal ? ` of ${goal}` : ''} this week, {month} this month</span></>}>
    <Bars title="Gym days per week" points={points} unit="days" color={`var(--s-${h.color})`} target={goal ? { value: goal, label: 'Goal' } : undefined} height={130} empty="Tick off a gym day or log a workout and your weeks will show here." />
  </Card>
}
/** Minutes in the apps someone linked to a habit, one app at a time. */
const LinkedApps = ({ s, go }: { s: State; go: Go }) => {
  const linked = s.habits.flatMap(h => !h.archived && h.source.kind === 'app' ? [{ h, id: h.source.packageName, name: h.source.appName }] : []).filter((x, i, all) => all.findIndex(y => y.id === x.id) === i), [pick, setPick] = useState('')
  const now = linked.find(x => x.id === pick) ?? linked[0]
  if (!now) return <Card art="star" title="Linked apps"><div className="empty"><p>Link an app to a habit and the minutes you spend in it show here.</p><button className="btn small" onClick={() => go('habits')}>Your habits</button></div></Card>
  const { h, id, name } = now, k = streak(s, h)
  return <Card art={h.icon} title={name} action={isAndroid && <button className="btn small" onClick={() => openApp(h)}>Open {name}</button>} big={<>{k.current}<span> {k.unit}{k.current === 1 ? '' : 's'} in a row, best {k.best}</span></>}>
    {linked.length > 1 && <Pick label="App" value={id} options={linked.map(x => ({ v: x.id, label: x.name }))} onChange={setPick} />}
    <Bars title={`Minutes in ${name}, last 14 days`} points={pts(14, d => s.appUsage[id]?.[d] ?? null)} unit="min" color={`var(--s-${h.color})`} height={130}
      empty={isAndroid ? <><p>Let Streakbound see how long {name} is open to fill this chart.</p><button className="btn small" onClick={() => go('settings')}>Set up</button></> : 'Your phone counts the minutes. Sign in with the same account there and here to see them.'} />
  </Card>
}
const WeightCard = ({ s, go }: { s: State; go: Go }) => {
  const w = latestWeight(s), goal = s.profile.goalKg
  return <Card title="Weight" action={<button className="btn small" onClick={() => go('body', 'weight')}>Log weight</button>} big={w ? <>{w}<span> kg{goal ? `, goal ${goal}` : ''}</span></> : undefined}>
    <WeightChart s={s} />
  </Card>
}
export const WeightChart = ({ s, days = 60 }: { s: State; days?: number }) => {
  const by = new Map(s.weights.map(w => [w.date, w.kg])), g = s.profile.goalKg
  return <Line title={`Weight, last ${days} days`} points={pts(days, d => by.get(d) ?? null)} unit="kg" color="var(--s-1)" target={g ? { value: g, label: 'Goal' } : undefined} empty="Log your weight now and then to see where it is heading." />
}
const Steps = ({ s, go }: { s: State; go: Go }) => {
  const h = s.habits.find(x => !x.archived && x.source.kind === 'steps'), v = s.daily[today()]?.steps
  return <Card art="steps" title="Steps" big={v !== undefined ? <>{v.toLocaleString()}<span> today</span></> : undefined}>
    <Bars title="Steps, last 14 days" points={pts(14, d => s.daily[d]?.steps ?? null)} unit="steps" color="var(--s-3)" target={h ? { value: h.target, label: 'Goal' } : undefined} height={130}
      empty={!HEALTH && isAndroid ? 'Steps that another device on your account reads show up here.' : isAndroid ? <><p>Steps come from Health Connect.</p><button className="btn small" onClick={() => go('settings')}>Connect</button></> : 'Your phone reads steps through Health Connect. Sign in with the same account there and here to see them.'} />
  </Card>
}

const CHARTS: Record<string, (p: { s: State; go: Go }) => ReactNode> = { eaten: Eaten, burned: Burned, gym: Gym, bend: LinkedApps, weight: WeightCard, steps: Steps }
/** The charts, in the person's own order. The list also holds parts of older versions, which stay where they are. */
function Arrange({ s, onClose }: { s: State; onClose: () => void }) {
  const list = s.widgets.filter(w => w.id in CHARTS)
  const move = (i: number, by: number) => set(x => { const w = [...x.widgets], a = w.findIndex(y => y.id === list[i].id), b = w.findIndex(y => y.id === list[i + by].id); [w[a], w[b]] = [w[b], w[a]]; return { ...x, widgets: w } })
  return <Sheet title="Arrange charts" onClose={onClose}>
    <ul className="arrange">{list.map((w, i) => <li key={w.id}>
      <label><input type="checkbox" checked={w.on} onChange={() => set(x => ({ ...x, widgets: x.widgets.map(y => y.id === w.id ? { ...y, on: !y.on } : y) }))} />{WIDGETS[w.id]}</label>
      <button className="icon-btn" aria-label={`Move ${WIDGETS[w.id]} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
      <button className="icon-btn" aria-label={`Move ${WIDGETS[w.id]} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
    </li>)}</ul>
  </Sheet>
}

export function Trends({ s, go }: { s: State; go: Go }) {
  const [arrange, setArrange] = useState(false)
  return <>
    <header className="top"><Back onClick={() => go('home')} /><div><h1>Trends</h1></div><button className="icon-btn" aria-label="Arrange charts" onClick={() => setArrange(true)}><LayoutGrid size={21} /></button></header>
    <div className="board">{s.widgets.filter(w => w.on && w.id in CHARTS).map(w => { const Chart = CHARTS[w.id]; return <div key={w.id} className="w"><Chart s={s} go={go} /></div> })}</div>
    {arrange && <Arrange s={s} onClose={() => setArrange(false)} />}
  </>
}

const Streaks = ({ s }: { s: State }) => {
  const rows = s.habits.filter(h => !h.archived).map(h => ({ h, k: streak(s, h) })).sort((a, b) => b.k.current * (b.k.unit === 'week' ? 7 : 1) - a.k.current * (a.k.unit === 'week' ? 7 : 1))
  if (!rows.length) return null
  return <Card art="star" title="Streaks">
    <ul className="streaks">{rows.map(({ h, k }) => (
      <li key={h.id} style={{ ['--c' as string]: `var(--s-${h.color})` }}>
        <span><HabitIcon name={h.icon} size={26} />{h.name}</span>
        <b>{k.current} {k.unit}{k.current === 1 ? '' : 's'}</b>
        <div className="track" role="img" aria-label={`Current ${k.current}, best ${k.best}`}><i style={{ width: `${k.best ? (k.current / k.best) * 100 : 0}%` }} /></div>
        <small>{k.current > 0 && k.current >= k.best ? 'Your best yet' : `Best ${k.best}`}</small>
      </li>))}</ul>
  </Card>
}
export function Calendar({ s, go }: { s: State; go: Go }) {
  const [day, setDay] = useState<DateKey | null>(null)
  return <>
    <header className="top"><Back onClick={() => go('home')} /><div><h1>Calendar</h1></div></header>
    <div className="board plain"><div className="w"><StreakCalendar s={s} onDay={setDay} /></div><div className="w"><Streaks s={s} /></div></div>
    {day && <Sheet title={friendly(day)} onClose={() => setDay(null)}>
      <ul className="habits">{s.habits.filter(h => !h.archived).map(h => <HabitRow key={h.id} s={s} h={h} d={day} plain />)}</ul>
      {!s.habits.length && <p className="note">Add a habit first, then you can fill in past days here.</p>}
      <p className="note">{eatenOn(s, day).toLocaleString()} kcal eaten, {activeOn(s, day).toLocaleString()} burned moving</p>
    </Sheet>}
  </>
}
