import { Plus } from 'lucide-react'
import type { State } from '../lib/types'
import { today } from '../lib/dates'
import { isDone, isDue, stepOf, valueOn } from '../lib/streaks'
import { setLog } from '../lib/store'
import { toggle } from '../components/HabitRow'
import { Glyph } from '../components/Glyph'
import { HabitIcon, Sheet } from '../components/ui'
import type { Go } from '../App'

/** The + button: everything that can be written down, from anywhere in the app. */
export function Log({ s, go, onClose }: { s: State; go: Go; onClose: () => void }) {
  const t = today(), open = s.habits.filter(h => !h.archived && isDue(h, t) && !isDone(s, h, t)), to: Go = (...x) => { onClose(); go(...x) }
  return <Sheet title="Log" onClose={onClose}>
    <div className="log"><h3>Food</h3><div className="addbar">
      <button className="main" onClick={() => to('food', 'photo')}><Glyph name="photo" size={34} />Photo</button>
      <button onClick={() => to('food', 'voice')}><Glyph name="speak" size={29} />Speak</button>
      <button onClick={() => to('food', 'text')}><Glyph name="type" size={29} />Type</button>
      <button onClick={() => to('food', 'exact')}><Glyph name="exact" size={29} />Exact</button>
    </div></div>
    <div className="log"><h3>Body</h3><div className="addbar half">
      <button onClick={() => to('body', 'workout')}><HabitIcon name="gym" size={42} />Workout</button>
      <button onClick={() => to('body', 'weight')}><HabitIcon name="heart" size={42} />Weight</button>
    </div></div>
    {open.length > 0 && <div className="log"><h3>Still open today</h3><div className="chips">{open.map(h => { const v = valueOn(s, h, t); return <button key={h.id} onClick={() => h.target > 1 ? setLog(t, h.id, v + stepOf(h)) : toggle(s, h, t)}><HabitIcon name={h.icon} size={28} />{h.name}{h.target > 1 && ` ${v.toLocaleString()}/${h.target.toLocaleString()}`}</button> })}</div></div>}
    <button className="btn solid full" onClick={() => to('habits', 'new')}><Plus size={18} />New habit</button>
  </Sheet>
}
