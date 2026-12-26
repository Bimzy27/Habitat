import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Bike, Brush, Code, Droplets, Dumbbell, Flower2, Footprints, Heart, Leaf, Moon, Music, PenLine, PersonStanding, Pill, Star, Sun, Utensils, X, type LucideIcon } from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  star: Star, stretch: PersonStanding, gym: Dumbbell, food: Utensils, water: Droplets, steps: Footprints, book: BookOpen, moon: Moon, calm: Flower2,
  heart: Heart, pill: Pill, sun: Sun, pen: PenLine, music: Music, code: Code, leaf: Leaf, bike: Bike, brush: Brush
}
export const HabitIcon = ({ name, size = 20 }: { name: string; size?: number }) => { const I = ICONS[name] ?? Star; return <I size={size} aria-hidden /> }

const stack: (() => void)[] = []
/** Used by the Android back button. */
export const closeTopSheet = () => { const f = stack[stack.length - 1]; f?.(); return !!f }

export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const d = ref.current!, f = () => close.current()
    if (!d.open) d.showModal()
    stack.push(f)
    return () => { stack.splice(stack.indexOf(f), 1) }
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></header>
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
let push: (m: string, undo?: () => void) => void = () => {}
export const toast = (m: string, undo?: () => void) => push(m, undo)
export function Toasts() {
  const [t, setT] = useState<{ m: string; undo?: () => void; id: number } | null>(null)
  push = (m, undo) => setT({ m, undo, id: Date.now() })
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), t.undo ? 6000 : 3500); return () => clearTimeout(h) }, [t])
  return <div className="toasts" role="status">{t && <div className="toast" key={t.id}>{t.m}{t.undo && <button onClick={() => { t.undo!(); setT(null) }}>Undo</button>}</div>}</div>
}
