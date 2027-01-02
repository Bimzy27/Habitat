import { useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { SkipForward } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { today } from '../lib/dates'
import { setSkip } from '../lib/store'
import { isDone, isDue, isSkipped, skipsLeft } from '../lib/streaks'
import { TUNING as T } from '../game/rules/tuning'
import { Sheet, toast } from './ui'
import { tr } from '../lib/words'

export const canSkip = (s: State, h: Habit, d: DateKey) => d === today() && !h.archived && isDue(h, d) && !isDone(s, h, d) && !isSkipped(s, h, d)
/** Leaves one habit out today. The editor has it too, for whoever cannot hold a row. */
export function SkipButton({ s, h, full, onDone }: { s: State; h: Habit; full?: boolean; onDone: () => void }) {
  const d = today(), left = skipsLeft(s, h, d)
  return <button type="button" className={'btn' + (full ? ' solid full' : ' small')} disabled={!left} onClick={() => { setSkip(d, h.id, true); toast(tr('{habit} skipped. Your streak waits.', { habit: h.name }), () => setSkip(d, h.id, false)); onDone() }}><SkipForward size={17} aria-hidden />{tr('Skip today')}</button>
}
export const SkipNote = ({ s, h }: { s: State; h: Habit }) => { const left = skipsLeft(s, h, today()); return <p className="note">{left ? tr('Holds the streak, without XP or the daily chest. {left} of {n} skips left this month.', { left, n: T.skip }) : tr('You have used the {n} skips of this month for this habit.', { n: T.skip })}</p> }

/** Holding a row, a right click or the menu key opens what else can be done with it. Spread `on` over the row and put `sheet` inside. */
export function useHold(s: State, h: Habit, can: boolean) {
  const [open, setOpen] = useState(false), wait = useRef(0), from = useRef([0, 0]), held = useRef(false), stop = () => clearTimeout(wait.current), free = (e: { target: EventTarget }) => can && !(e.target as Element).closest('.stepper, .hint, dialog')
  const on = {
    onContextMenu: (e: MouseEvent) => { if (!free(e)) return; e.preventDefault(); stop(); setOpen(true) },
    // An iPhone tells nobody about a long press.
    onPointerDown: (e: PointerEvent) => { held.current = false; stop(); if (!free(e) || e.pointerType === 'mouse') return; from.current = [e.clientX, e.clientY]; wait.current = window.setTimeout(() => { held.current = true; setOpen(true) }, 550) },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - from.current[0], e.clientY - from.current[1]) > 9) stop() }, onPointerUp: stop, onPointerCancel: stop,
    onClickCapture: (e: MouseEvent) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation() } }
  }
  const sheet = open && <div style={{ display: 'contents' }} onClick={e => e.stopPropagation()}><Sheet title={h.name} onClose={() => setOpen(false)} foot={<SkipButton s={s} h={h} full onDone={() => setOpen(false)} />}><SkipNote s={s} h={h} /></Sheet></div>
  return { on, sheet }
}
