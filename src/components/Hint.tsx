import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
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
/** Something that explains itself with a picture when it is tapped. Use this instead of a paragraph. */
export function Hint({ say, title, className = '', children, tip }: { say: string; title?: string; className?: string; children: ReactNode; tip: ReactNode }) {
  const [at, setAt] = useState<HTMLElement | null>(null)
  return <><button className={'hint ' + className} aria-label={say} aria-haspopup="dialog" onClick={e => setAt(e.currentTarget)}>{children}</button>{at && <Pop at={at} label={title ?? say} onClose={() => setAt(null)}>{title && <h3>{title}</h3>}{tip}</Pop>}</>
}
export const Ask = ({ say, title, tip }: { say: string; title?: string; tip: ReactNode }) => <Hint say={say} title={title} className="ask" tip={tip}>?</Hint>
/** What something brings, as a row of pictures with a number under each. */
export const Gives = ({ list }: { list: { art: ReactNode; big: string; small: string }[] }) => <div className="gives">{list.map(x => <div key={x.small}>{x.art}<b>{x.big}</b><small>{x.small}</small></div>)}</div>
