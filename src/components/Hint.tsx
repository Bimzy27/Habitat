import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { hasMouse } from '../lib/desk'
import { labelled } from '../lib/lab'
import { onBack } from './ui'

/** With a mouse, resting on something shows its card beside it, without taking the page away. Moving on, a click or a key ends it. */
export function useHover(on = true) {
  const [at, setAt] = useState<HTMLElement | null>(null), wait = useRef(0), off = () => { clearTimeout(wait.current); setAt(null) }
  useEffect(() => () => clearTimeout(wait.current), [])
  useEffect(() => { if (!at) return; addEventListener('scroll', off, true); addEventListener('keydown', off); return () => { removeEventListener('scroll', off, true); removeEventListener('keydown', off) } }, [at])
  return { at, off, hover: { onPointerEnter: (e: { currentTarget: HTMLElement; pointerType: string }) => { const el = e.currentTarget; clearTimeout(wait.current); if (on && e.pointerType === 'mouse' && hasMouse()) wait.current = window.setTimeout(() => { if (el.isConnected) setAt(el) }, 220) }, onPointerLeave: off, onPointerDown: off } }
}
/** The card of useHover. It stands beside what it explains and never catches the mouse. */
export function Beside({ at, className = '', children }: { at: HTMLElement; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  useLayoutEffect(() => {
    const d = ref.current!; d.showPopover?.()
    const a = at.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, right = a.right + 12 + w < innerWidth - 8, left = a.left - 12 - w > 8, below = a.bottom + 12 + h < innerHeight - 8
    const x = right ? a.right + 12 : left ? a.left - 12 - w : Math.max(12, Math.min(innerWidth - w - 12, a.left + a.width / 2 - w / 2)), y = right || left ? a.top + a.height / 2 - h / 2 : below ? a.bottom + 12 : a.top - 12 - h
    setPlace({ left: x, top: Math.max(12, Math.min(innerHeight - h - 12, y)) })
  }, [])
  return <div ref={ref} popover="manual" role="tooltip" className={'pop readout ' + className} style={place}><div className="pop-in">{children}</div></div>
}
/** A small card that points at what was tapped. Any tap closes it again. */
function Pop({ at, label, onClose, children }: { at: HTMLElement; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), close = useRef(onClose), [place, setPlace] = useState<CSSProperties & { up?: boolean }>({ visibility: 'hidden' })
  close.current = onClose
  useLayoutEffect(() => {
    const d = ref.current!; if (!d.open) d.showModal()
    const css = getComputedStyle(d), top = parseFloat(css.scrollMarginTop) + 12, low = innerHeight - parseFloat(css.scrollMarginBottom) - 12, a = at.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, mid = a.left + a.width / 2, left = Math.max(12, Math.min(innerWidth - w - 12, mid - w / 2)), up = a.bottom + h + 13 > low && a.top - h - 13 > top
    setPlace({ left, top: up ? a.top - h - 13 : Math.max(top, Math.min(a.bottom + 13, low - h)), up, ['--at' as string]: `${Math.max(22, Math.min(w - 22, mid - left))}px` })
    addEventListener('resize', onClose); return () => removeEventListener('resize', onClose)
  }, [])
  useEffect(() => onBack(() => close.current()), [])
  const { up, ...style } = place
  return <dialog ref={ref} className={'pop' + (up ? ' up' : '')} style={style} aria-label={label} onCancel={e => { e.preventDefault(); e.stopPropagation(); onClose() }} onClick={e => { e.stopPropagation(); onClose() }}><div className="pop-in">{children}</div></dialog>
}
// ---- what this device has explained by itself already. Only costs a second look if it is lost.
const TOLD = labelled('streakbound-told')
const told = (): string[] => { try { const l = JSON.parse(localStorage.getItem(TOLD) ?? '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
/** Something that explains itself with a picture when it is tapped. Use this instead of a paragraph. `what` says in one short sentence what the thing is. With `first` it also opens by itself, once on each device, under that name. */
export function Hint({ say, title, what, className = '', first, children, tip }: { say: string; title?: string; what?: string; className?: string; first?: string; children: ReactNode; tip: ReactNode }) {
  const [at, setAt] = useState<HTMLElement | null>(null), ref = useRef<HTMLButtonElement>(null), over = useHover(!at), line = what && <p className="what">{what}</p>
  useEffect(() => {
    if (!first || told().includes(first)) return
    const t = setTimeout(() => { if (!ref.current || document.querySelector('dialog[open]')) return; try { localStorage.setItem(TOLD, JSON.stringify([...told(), first])) } catch { /* opens again next time */ } setAt(ref.current) }, 450)
    return () => clearTimeout(t)
  }, [first])
  return <><button ref={ref} className={'hint ' + className} aria-label={say} aria-haspopup="dialog" {...over.hover} onClick={e => { over.off(); setAt(e.currentTarget) }}>{children}</button>{over.at && !at && <Beside at={over.at}>{title && <h3>{title}</h3>}{line}{tip}</Beside>}{at && <Pop at={at} label={title ?? say} onClose={() => setAt(null)}>{title && <h3>{title}</h3>}{line}{tip}</Pop>}</>
}
export const Ask = ({ say, title, what, tip }: { say: string; title?: string; what?: string; tip: ReactNode }) => <Hint say={say} title={title} what={what} className="ask" tip={tip}>?</Hint>
/** What something brings, as a row of pictures with a number under each. small is for what the picture and the number do not say already: leave it out otherwise. */
export const Gives = ({ list }: { list: { art: ReactNode; big: string; small?: string }[] }) => <div className="gives">{list.map((x, i) => <div key={i}>{x.art}<b>{x.big}</b>{x.small && <small>{x.small}</small>}</div>)}</div>
/** How something goes, one step under the other: a picture, what to do and a few words on it. Three at most. */
export const Steps = ({ list }: { list: { art: ReactNode; big: string; small: string }[] }) => <ol className="howto">{list.map(x => <li key={x.big}><span>{x.art}</span><div><b>{x.big}</b><small>{x.small}</small></div></li>)}</ol>
