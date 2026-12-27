import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Camera, LayoutGrid, Plus } from 'lucide-react'
import type { DateKey, State } from '../lib/types'
import { addDays, fmt, friendly, lastDays, today, weekStart } from '../lib/dates'
import { isDone, isDue, streak, weekCount } from '../lib/streaks'
import { activeOn, eatenOn, latestWeight, plan, sum } from '../lib/nutrition'
import { BEND, set, WIDGETS } from '../lib/store'
import { isAndroid } from '../lib/native'
import { StreakCalendar } from '../components/StreakCalendar'
import { HabitRow, openApp } from '../components/HabitRow'
import { Bars, Line, type Point } from '../components/Charts'
import { Glyph } from '../components/Glyph'
import { useParty } from '../components/juice'
import { HabitIcon, Sheet } from '../components/ui'
import { Stage } from '../game/ui/Stage'
import { Safe } from '../game/ui/bits'
import { useToday } from '../game/ui/useGame'
import type { Go } from '../App'

const pts = (n: number, f: (d: DateKey) => number | null): Point[] =>
  lastDays(n).map(d => ({ key: d, label: friendly(d), short: fmt(d, n > 31 ? { day: 'numeric', month: 'short' } : { day: 'numeric' }), value: f(d) }))
export const Card = ({ title, big, children, action, wide, art }: { title: string; art?: string; big?: ReactNode; children?: ReactNode; action?: ReactNode; wide?: boolean }) => (
  <section className={'card' + (wide ? ' wide' : '')}><header><h2>{art && <HabitIcon name={art} size={34} />}{title}</h2>{action}</header>{big && <p className="big">{big}</p>}{children}</section>
)

function Today({ s, go }: { s: State; go: Go }) {
  const { deeds } = useToday(s), xp = (id: string) => deeds.find(d => d.id === id)?.xp
  const t = today(), all = s.habits.filter(h => !h.archived), due = all.filter(h => isDue(h, t)), off = all.filter(h => !isDue(h, t))
  return (
    <section className="today">
      {due.length ? <ul className="habits">{due.map(h => <HabitRow key={h.id} s={s} h={h} d={t} xp={xp(h.id)} />)}</ul>
        : <div className="empty art"><HabitIcon name="star" size={84} /><p>{off.length ? 'Nothing is planned for today.' : 'Add your first habit to start a streak.'}</p><button className="btn" onClick={() => go('habits')}><Plus size={17} />Add a habit</button></div>}
    </section>
  )
}
export function CaloriesToday({ s, go }: { s: State; go: Go }) {
  const t = today(), eat = sum(s.foods.filter(f => f.date === t)), p = plan(s.profile, latestWeight(s)), active = activeOn(s, t)
  const left = p.target === null ? null : p.target - eat.kcal
  return (
    <Card art="food" title="Calories today" action={<button className="btn small solid" onClick={() => go('food', 'photo')}><Camera size={15} />Log food</button>}
      big={<>{eat.kcal.toLocaleString()}<span>{p.target === null ? ' eaten' : ` of ${p.target.toLocaleString()} eaten`}</span></>}>
      {p.target !== null && <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={p.target} aria-valuenow={eat.kcal} aria-label="Calories eaten"><i style={{ width: `${Math.min(100, (eat.kcal / p.target) * 100)}%` }} /></div>}
      <dl className="facts">
        {left !== null && <div><dt>{left >= 0 ? 'Left' : 'Past target'}</dt><dd>{Math.abs(left).toLocaleString()}</dd></div>}
        <div><dt>Burned moving</dt><dd>{active.toLocaleString()}</dd></div>
        <div><dt>Protein</dt><dd>{Math.round(eat.protein)} g</dd></div>
      </dl>
      {p.target === null && <button className="link" onClick={() => go('body')}>Set a weight goal to get a daily target</button>}
    </Card>
  )
}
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
      empty={<><p>{isAndroid ? 'Connect Health Connect, or log a workout, to see what you burn.' : 'Log a workout to see what you burn.'}</p><button className="btn small" onClick={() => go(isAndroid ? 'settings' : 'body')}>{isAndroid ? 'Connect' : 'Log a workout'}</button></>} />
    {resting && <p className="note">Your body also uses about {resting.toLocaleString()} a day at rest.</p>}
  </Card>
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
const Bend = ({ s, go }: { s: State; go: Go }) => {
  const h = s.habits.find(x => !x.archived && x.source.kind === 'app' && x.source.packageName === BEND)
  const use = s.appUsage[BEND], k = h && streak(s, h)
  const open = isAndroid && h && <button className="btn small" onClick={() => openApp(h)}>Open Bend</button>
  return <Card art="stretch" title="Bend" action={open} big={k && <>{k.current}<span> day{k.current === 1 ? '' : 's'} in a row, best {k.best}</span></>}>
    {!h ? <div className="empty"><p>Add the "Stretch with Bend" habit to follow your streak here.</p><button className="btn small" onClick={() => go('habits')}>Add it</button></div>
      : <Bars title="Minutes in Bend, last 14 days" points={pts(14, d => use?.[d] ?? null)} unit="min" color={`var(--s-${h.color})`} height={130}
        empty={isAndroid ? <><p>Let Streakblade see how long Bend is open and your stretches will tick themselves off.</p><button className="btn small" onClick={() => go('settings')}>Set up</button></> : 'Your phone counts the minutes. Sign in with the same account there and here to see them.'} />}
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
      empty={isAndroid ? <><p>Steps come from Health Connect.</p><button className="btn small" onClick={() => go('settings')}>Connect</button></> : 'Your phone reads steps through Health Connect. Sign in with the same account there and here to see them.'} />
  </Card>
}

function Arrange({ s, onClose }: { s: State; onClose: () => void }) {
  const move = (i: number, by: number) => set(x => { const w = [...x.widgets]; [w[i], w[i + by]] = [w[i + by], w[i]]; return { ...x, widgets: w } })
  return <Sheet title="Arrange dashboard" onClose={onClose}>
    <ul className="arrange">{s.widgets.map((w, i) => <li key={w.id}>
      <label><input type="checkbox" checked={w.on} onChange={() => set(x => ({ ...x, widgets: x.widgets.map(y => y.id === w.id ? { ...y, on: !y.on } : y) }))} />{WIDGETS[w.id]}</label>
      <button className="icon-btn" aria-label={`Move ${WIDGETS[w.id]} up`} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
      <button className="icon-btn" aria-label={`Move ${WIDGETS[w.id]} down`} disabled={i === s.widgets.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
    </li>)}</ul>
  </Sheet>
}

export function Home({ s, go }: { s: State; go: Go }) {
  const [day, setDay] = useState<DateKey | null>(null), [arrange, setArrange] = useState(false)
  const t = today(), due = s.habits.filter(h => !h.archived && isDue(h, t)), done = due.filter(h => isDone(s, h, t)).length
  useParty(due.length > 0 && done === due.length, t)
  const W: Record<string, () => ReactNode> = {
    hero: () => <Safe><Stage s={s} go={go} /></Safe>, today: () => <Today s={s} go={go} />, calendar: () => <StreakCalendar s={s} onDay={setDay} />, calories: () => <CaloriesToday s={s} go={go} />, eaten: () => <Eaten s={s} />,
    burned: () => <Burned s={s} go={go} />, streaks: () => <Streaks s={s} />, gym: () => <Gym s={s} go={go} />, bend: () => <Bend s={s} go={go} />, weight: () => <WeightCard s={s} go={go} />, steps: () => <Steps s={s} go={go} />
  }
  return <>
    <header className="top">
      <div><h1>{fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</h1><p>{due.length ? done === due.length ? 'Everything is done for today.' : `${done} of ${due.length} habits done` : 'Welcome to Streakblade'}</p></div>
      <button className="icon-btn" aria-label="Arrange dashboard" onClick={() => setArrange(true)}><LayoutGrid size={21} /></button>
      <button className="icon-btn only-phone" aria-label="Settings" onClick={() => go('settings')}><Glyph name="settings" /></button>
    </header>
    <div className="board">{s.widgets.filter(w => w.on).map(w => <div key={w.id} className={'w w-' + w.id}>{W[w.id]?.()}</div>)}</div>
    {arrange && <Arrange s={s} onClose={() => setArrange(false)} />}
    {day && <Sheet title={friendly(day)} onClose={() => setDay(null)}>
      <ul className="habits">{s.habits.filter(h => !h.archived).map(h => <HabitRow key={h.id} s={s} h={h} d={day} plain />)}</ul>
      {!s.habits.length && <p className="note">Add a habit first, then you can fill in past days here.</p>}
      <p className="note">{eatenOn(s, day).toLocaleString()} kcal eaten, {activeOn(s, day).toLocaleString()} burned moving</p>
    </Sheet>}
  </>
}
