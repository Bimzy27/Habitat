import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { labelled } from '../lib/lab'
import { onBack } from './ui'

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
  return <dialog ref={ref} className={'pop' + (up ? ' up' : '')} style={style} aria-label={label} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { e.stopPropagation(); onClose() }}><div className="pop-in">{children}</div></dialog>
}
// ---- what this device has explained by itself already. Only costs a second look if it is lost.
const TOLD = labelled('streakbound-told')
const told = (): string[] => { try { const l = JSON.parse(localStorage.getItem(TOLD) ?? '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
/** Something that explains itself with a picture when it is tapped. Use this instead of a paragraph. With `first` it also opens by itself, once on each device, under that name. */
export function Hint({ say, title, className = '', first, children, tip }: { say: string; title?: string; className?: string; first?: string; children: ReactNode; tip: ReactNode }) {
  const [at, setAt] = useState<HTMLElement | null>(null), ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!first || told().includes(first)) return
    const t = setTimeout(() => { if (!ref.current || document.querySelector('dialog[open]')) return; try { localStorage.setItem(TOLD, JSON.stringify([...told(), first])) } catch { /* opens again next time */ } setAt(ref.current) }, 450)
    return () => clearTimeout(t)
  }, [first])
  return <><button ref={ref} className={'hint ' + className} aria-label={say} aria-haspopup="dialog" onClick={e => setAt(e.currentTarget)}>{children}</button>{at && <Pop at={at} label={title ?? say} onClose={() => setAt(null)}>{title && <h3>{title}</h3>}{tip}</Pop>}</>
}
export const Ask = ({ say, title, tip }: { say: string; title?: string; tip: ReactNode }) => <Hint say={say} title={title} className="ask" tip={tip}>?</Hint>
/** What something brings, as a row of pictures with a number under each. */
export const Gives = ({ list }: { list: { art: ReactNode; big: string; small: string }[] }) => <div className="gives">{list.map(x => <div key={x.small}>{x.art}<b>{x.big}</b><small>{x.small}</small></div>)}</div>
/** How something goes, one step under the other: a picture, what to do and a few words on it. Three at most. */
export const Steps = ({ list }: { list: { art: ReactNode; big: string; small: string }[] }) => <ol className="howto">{list.map(x => <li key={x.big}><span>{x.art}</span><div><b>{x.big}</b><small>{x.small}</small></div></li>)}</ol>
