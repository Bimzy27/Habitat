import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { Token } from './tokens'
import { drop, holdNews, holds, nextNote, notes, onNotes, push, staysFor } from '../lib/notes'
import { useStore } from '../lib/store'
import { tr } from '../lib/words'

export const HabitIcon = Token

const stack: (() => void)[] = []
/** Used by the Android back button. */
export const closeTopSheet = () => { const f = stack[stack.length - 1]; f?.(); return !!f }

/** What lies over the page right now. `opened` is filled in by App, so the browser's Back closes it too (lib/trail.ts). */
export const lying = { count: () => stack.length, opened: () => {}, closed: () => {} }
/** Lets something on top of the page close with the back button. Give the result back to an effect. */
export const onBack = (f: () => void) => { stack.push(f); lying.opened(); return () => { stack.splice(stack.indexOf(f), 1); if (!stack.length) setTimeout(() => lying.closed()) } }
export const Back = ({ onClick }: { onClick: () => void }) => <button className="icon-btn back" aria-label={tr('Back')} onClick={onClick}><ChevronLeft size={26} strokeWidth={2.6} /></button>

export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return onBack(() => close.current())
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label={tr('Close')}><X size={20} /></button></header>
        <div className="sheet-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  )
}
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
)
export function Pick<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return <div className="pick" role="radiogroup" aria-label={label}>{options.map(o =>
    <button key={String(o.v)} type="button" role="radio" aria-checked={o.v === value} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>
}
/** A number box that can be emptied while typing. */
export function Num({ value, onChange, min = 0, max = 100000, step, placeholder, label }: { value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string; label?: string }) {
  const [t, setT] = useState(value === null ? '' : String(value))
  useEffect(() => { setT(x => (x === '' ? null : Number(x)) === value ? x : value === null ? '' : String(value)) }, [value])
  return <input type="number" inputMode="decimal" min={min} max={max} step={step ?? 'any'} placeholder={placeholder} aria-label={label} value={t}
    onChange={e => { setT(e.target.value); const n = parseFloat(e.target.value); onChange(Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null) }} onBlur={() => setT(value === null ? '' : String(value))} />
}
/** Says something in passing, at the bottom of the screen. What comes while another one is up waits its turn (lib/notes.ts). */
export const toast = (m: string, undo?: () => void) => push({ says: m, undo })
export { holdNews }
/** game: the side of the game is open. */
export function Toasts({ game = false }: { game?: boolean }) {
  // News waits while a sheet is open: it would lie behind it, out of reach.
  const list = useSyncExternalStore(onNotes, notes), calm = useStore().profile.calm && !game, [, setBeat] = useState(0), wait = lying.count() ? 500 : game ? 0 : holds(), t = nextNote(list, wait <= 0 && !calm), crowd = list.length > 1, later = !t && !calm && list.length > 0
  useEffect(() => { if (!later) return; const h = setInterval(() => setBeat(n => n + 1), 300); return () => clearInterval(h) }, [later])
  useEffect(() => { if (!t) return; t.at ??= Date.now(); const h = setTimeout(() => drop(t.id), Math.max(0, t.at + staysFor(t, crowd) - Date.now())); return () => clearTimeout(h) }, [t, crowd])
  return <div className="toasts" role="status">{t && (t.card ? <div className="toast card-note" key={t.id}>{t.card(() => drop(t.id))}</div> : <div className="toast" key={t.id}>{t.says}{t.undo && <button onClick={() => { t.undo!(); drop(t.id) }}>{tr('Undo')}</button>}</div>)}</div>
}
