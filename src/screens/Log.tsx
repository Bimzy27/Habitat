import { Pause, Play, Plus } from 'lucide-react'
import type { State } from '../lib/types'
import { today } from '../lib/dates'
import { isDone, isDue, stepOf, valueOn } from '../lib/streaks'
import { setLog } from '../lib/store'
import { toggle } from '../components/HabitRow'
import { press, useSeconds } from '../components/Timer'
import { clock, isRunning, leftOf, timed } from '../lib/timer'
import { Glyph } from '../components/Glyph'
import { HabitIcon, Sheet } from '../components/ui'
import type { Go } from '../App'
import { AI } from '../lib/update'
import { locale, tr } from '../lib/words'

/** The + button: everything that can be written down, from anywhere in the app. */
export function Log({ s, go, onClose }: { s: State; go: Go; onClose: () => void }) {
  const t = today(), open = s.habits.filter(h => !h.archived && isDue(h, t) && !isDone(s, h, t)), to: Go = (...x) => { onClose(); go(...x) }
  useSeconds(open.some(h => isRunning(s, h.id)))
  return <Sheet title={tr('Log')} onClose={onClose}>
    <div className="log"><h3 className="ask-food"><HabitIcon name="food" size={30} />{tr('What did you eat?')}</h3><div className={'addbar' + (AI ? '' : ' three')}>
      {AI && <button className="main" onClick={() => to('food', 'photo')}><Glyph name="photo" size={34} />{tr('Photo')}</button>}
      <button onClick={() => to('food', 'voice')}><Glyph name="speak" size={29} />{tr('Speak')}</button>
      <button onClick={() => to('food', 'text')}><Glyph name="type" size={29} />{tr('Type')}</button>
      <button onClick={() => to('food', 'exact')}><Glyph name="exact" size={29} />{tr('Exact')}</button>
    </div></div>
    <div className="log"><h3>{tr('Body')}</h3><div className="addbar half">
      <button onClick={() => to('body', 'workout')}><HabitIcon name="gym" size={42} />{tr('Workout')}</button>
      <button onClick={() => to('body', 'weight')}><HabitIcon name="heart" size={42} />{tr('Weight')}</button>
    </div></div>
    {open.length > 0 && <div className="log"><h3>{tr('Still open today')}</h3><div className="chips">{open.map(h => { const v = valueOn(s, h, t); return <button key={h.id} aria-label={timed(h) ? isRunning(s, h.id) ? tr('Pause the timer, {name}', { name: h.name }) : tr('Start the timer, {name}', { name: h.name }) : undefined} onClick={() => timed(h) ? (press(h), isRunning(s, h.id) || onClose()) : h.target > 1 ? setLog(t, h.id, v + stepOf(h)) : toggle(s, h, t)}><HabitIcon name={h.icon} size={28} />{h.name}{timed(h) ? <> {isRunning(s, h.id) ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}{clock(leftOf(s, h))}</> : h.target > 1 && ` ${v.toLocaleString(locale)}/${h.target.toLocaleString(locale)}`}</button> })}</div></div>}
    <button className="btn solid full" onClick={() => to('habits', 'new')}><Plus size={18} />{tr('New habit')}</button>
  </Sheet>
}
