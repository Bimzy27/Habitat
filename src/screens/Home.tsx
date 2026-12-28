import type { ReactNode } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { State } from '../lib/types'
import { fmt, lastDays, today } from '../lib/dates'
import { isDone, isDue, streak } from '../lib/streaks'
import { latestWeight, plan, sum } from '../lib/nutrition'
import { HabitRow } from '../components/HabitRow'
import { Glyph } from '../components/Glyph'
import { useParty } from '../components/juice'
import { HabitIcon } from '../components/ui'
import { PowerUp } from '../game/ui/PowerUp'
import { StreakCare } from '../game/ui/Store'
import { Stage } from '../game/ui/Stage'
import { Safe } from '../game/ui/bits'
import { useToday } from '../game/ui/useGame'
import type { Go } from '../App'

const Tile = ({ art, name, big, small, onClick, children }: { art: string; name: string; big?: string; small: string; onClick: () => void; children?: ReactNode }) =>
  <button className="tile" onClick={onClick}><span><HabitIcon name={art} size={28} />{name}</span><p>{big && <b>{big}</b>} {small}</p>{children}</button>

/** Everything else on the habit side. A new habit feature gets a tile here, never a tab. */
function Tiles({ s, go }: { s: State; go: Go }) {
  const t = today(), kcal = sum(s.foods.filter(f => f.date === t)).kcal, kg = latestWeight(s), target = plan(s.profile, kg).target, live = s.habits.filter(h => !h.archived), week = lastDays(7)
  const best = live.map(h => streak(s, h, t)).sort((a, b) => b.current * (b.unit === 'week' ? 7 : 1) - a.current * (a.unit === 'week' ? 7 : 1))[0], done = week.map(d => live.filter(h => isDone(s, h, d)).length), most = Math.max(1, ...done)
  const w = [...s.weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-12).map(x => x.kg), lo = Math.min(...w), high = Math.max(...w) - lo || 1
  return <div className="tiles">
    <Tile art="food" name="Food" big={kcal.toLocaleString()} small={target ? `of ${target.toLocaleString()} kcal` : 'kcal'} onClick={() => go('food')}>{target && <i className="fill"><i style={{ width: `${Math.min(100, kcal / target * 100)}%` }} /></i>}</Tile>
    <Tile art="gym" name="Body" big={kg ? String(kg) : ''} small={kg ? `kg${s.profile.goalKg ? `, goal ${s.profile.goalKg}` : ''}` : 'Weight, workouts'} onClick={() => go('body')}>{w.length > 1 && <svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden><polyline points={w.map((x, i) => `${i / (w.length - 1) * 100},${14 - (x - lo) / high * 12}`).join(' ')} /></svg>}</Tile>
    <Tile art="tab-today" name="Calendar" big={String(best?.current ?? 0)} small={`${best?.unit ?? 'day'} streak`} onClick={() => go('calendar')}><i className="week">{done.map((n, i) => <i key={i} className={n ? 'on' : ''} />)}</i></Tile>
    <Tile art="star" name="Trends" big={String(done.reduce((a, n) => a + n, 0))} small="done in 7 days" onClick={() => go('trends')}><i className="week bars">{done.map((n, i) => <i key={i} className={n ? 'on' : ''} style={{ height: `${20 + n / most * 80}%` }} />)}</i></Tile>
  </div>
}

export function Home({ s, go }: { s: State; go: Go }) {
  const t = today(), { deeds } = useToday(s), all = s.habits.filter(h => !h.archived), due = all.filter(h => isDue(h, t)), done = due.filter(h => isDone(s, h, t)).length
  useParty(due.length > 0 && done === due.length, t)
  return <>
    <header className="top">
      <div><h1>Today</h1><p>{fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
      <button className="icon-btn" aria-label="Edit habits" onClick={() => go('habits')}><Pencil size={21} /></button>
      <button className="icon-btn only-phone" aria-label="Settings" onClick={() => go('settings')}><Glyph name="settings" /></button>
    </header>
    <div className="today-page">
      <div className="arena"><Safe><Stage s={s} onPower={() => go('hero')} />{due.length > 0 && <PowerUp done={done} of={due.length} hours={deeds.reduce((a, d) => a + (d.done ? d.hours : 0), 0)} onClick={() => go('hero')} />}</Safe></div>
      <section aria-label="Today's habits">
        <Safe quiet><StreakCare s={s} go={go} /></Safe>
        {due.length ? <ul className="habits">{due.map(h => <HabitRow key={h.id} s={s} h={h} d={t} gives={deeds.find(d => d.id === h.id)} />)}</ul>
          : <div className="empty art"><HabitIcon name="star" size={84} /><p>{all.length ? 'Nothing is planned for today.' : 'Add your first habit to start a streak.'}</p><button className="btn" onClick={() => go('habits', 'new')}><Plus size={17} />Add a habit</button></div>}
      </section>
      <Tiles s={s} go={go} />
    </div>
  </>
}
