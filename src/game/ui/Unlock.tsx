import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { State } from '../../lib/types'
import type { Go, Tab } from '../../App'
import { isStill } from '../../components/juice'
import { onBack, toast } from '../../components/ui'
import { announce, pageOf, untold } from '../rules/unlocks'
import type { View } from '../rules/types'
import { FEATURES } from './Features'
import { ItemIcon, PixelButton, realmStill } from './bits'
import { calm, newsOf, remember } from './news'
import { staging } from './stops'
import { GATHER, Summon } from './summon'
import { useArt, useToday } from './useGame'
import { tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './unlock.css'

// One at a time: after one was told, the next waits for the next visit, or until the page of the last one was seen.
let last = '', gone = 0
const LONG = 30 * 60_000, LATER = 20_000
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) gone = Date.now(); else if (gone && Date.now() - gone > LONG) last = '' })

/** Tells of a system that has opened, in a moment of its own over the whole screen. Only on the two front pages, and never over anything else. */
export function Unlock({ s, at, go }: { s: State; at: Tab; go: Go }) {
  const { g, v } = useToday(s, true), [now, setNow] = useState(''), since = useRef(0), { big, small } = untold(g), next = big[0] ?? '', free = !last || g.news?.[last] === 2, wants = !calm() && (at === 'home' || at === 'hero') && (next && free || small.length > 0)
  useEffect(() => {
    if (!wants || now) { since.current = 0; return }
    const h = setInterval(() => {
      if (document.hidden || staging.on || document.querySelector('dialog[open]')) { since.current = 0; return } since.current ||= Date.now(); const waited = Date.now() - since.current
      if (waited < (v.rewards.length ? LATER : 1600)) return // a chest comes first
      if (small.length) { const page = pageOf(small[0]), same = small.filter(id => pageOf(id) === page); remember(x => announce(x, same)); toast(tr('New in {page}: {what}', { page: FEATURES.find(f => f.id === page)!.name, what: same.map(id => newsOf(id, v).name).join(', ') })); since.current = 0 }
      else if (next && free) { last = next; setNow(next); remember(x => announce(x, [next])) }
    }, 400)
    return () => clearInterval(h)
  }, [wants, now, next, free, small.join(), v.rewards.length > 0])
  return now ? <Opened key={now} id={now} v={v} onClose={show => { const { page } = newsOf(now, v); setNow(''); if (show) go(page as Tab, at === 'home' ? 'home' : undefined) }} /> : null
}
/** Light gathers on the lock until it breaks, and behind it stands what has opened. With less motion it is open at once. */
function Opened({ id, v, onClose }: { id: string; v: View; onClose: (show: boolean) => void }) {
  const [still] = useState(isStill), [there, setThere] = useState(still), art = useArt(), box = useRef<HTMLDialogElement>(null), spot = useRef<HTMLDivElement>(null), far = useRef<HTMLCanvasElement>(null), back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null), close = useRef(onClose), { name, what, art: picture, icon } = newsOf(id, v); close.current = onClose
  useLayoutEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return onBack(() => close.current(false)) }, [])
  useEffect(() => {
    const d = box.current!, el = spot.current!, s = new Summon(far.current!, back.current!, front.current!, { own: '#45579f', deep: '#141b40', light: '#ffd45c', hues: ['#ffd45c', '#fff3c0', '#93a0e0'] }, 0, realmStill(v.realm), still)
    const fit = () => { const b = el.getBoundingClientRect(), o = d.getBoundingClientRect(); s.place(d.clientWidth, d.clientHeight, b.left - o.left + b.width / 2, b.bottom - o.top, b.width * 1.15) }
    const watch = new ResizeObserver(fit); watch.observe(d); watch.observe(el); fit(); sfx(still ? 'found-3' : 'forge'); if (still) s.arrive()
    const h = still ? 0 : setTimeout(() => { setThere(true); s.arrive(); sfx('found-3') }, GATHER)
    return () => { clearTimeout(h); watch.disconnect(); s.stop() }
  }, [])
  const lock = (half: string) => <span className={'lockhalf ' + half} aria-hidden><ItemIcon id="lock" size={170} /></span>
  return <dialog ref={box} className={'game moment unlock' + (there ? ' out' : '')} aria-label={tr('{what} is open', { what: name })} onCancel={e => { e.preventDefault(); onClose(false) }}>
    <canvas ref={far} aria-hidden /><canvas ref={back} aria-hidden />
    <div className="in"><header><h2>{tr('New@found')}</h2><button className="icon-btn" onClick={() => onClose(false)} aria-label={tr('Close')}><X size={22} /></button></header>
      <div className="stand"><div className="perch" ref={spot}><span className="what">{icon && art ? <ItemIcon id={icon} size={190} /> : picture}</span>{!still && <>{lock('left')}{lock('right')}</>}</div></div>
      <div className="tell"><h3>{name}</h3>{what && <p>{what}</p>}</div>
      <footer className="prow"><PixelButton onClick={() => onClose(false)}>{tr('Later')}</PixelButton><PixelButton main onClick={() => onClose(true)}>{tr('Show me')}</PixelButton></footer></div>
    <canvas ref={front} aria-hidden />
  </dialog>
}
