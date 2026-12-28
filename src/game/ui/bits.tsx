import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Game, Slot } from '../rules/types'
import { rankOf } from '../rules/gear'
import { QUALITY } from '../rules/stats'
import { burst, flash, isStill, party, punch } from '../../components/juice'
import { type Art, useArt } from './useGame'

/** Keeps a fault in the game from ever getting in the way of the habits around it. */
export class Safe extends Component<{ children: ReactNode; quiet?: boolean; onBad?: () => void }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch() { this.props.onBad?.() }
  render() { return this.state.bad ? this.props.quiet ? null : <p className="callout">The game hit a problem and stepped aside. Your habits are safe and still count. Open the app again to bring it back.</p> : this.props.children }
}
/** Text and colour for each quality. The word always comes with the colour. */
export const RARITY = QUALITY
const cache = new Map<string, HTMLCanvasElement>()
export function ItemIcon({ id, size = 64, hidden }: { id: string; size?: number; hidden?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const n = Math.round(size * Math.min(3, devicePixelRatio || 1)), k = `${id}/${n}`; c.width = c.height = n
    let p = cache.get(k); if (!p) { p = document.createElement('canvas'); p.width = p.height = n; art.drawItem(p, id); cache.set(k, p) }
    c.getContext('2d')!.drawImage(p, 0, 0)
  }, [id, size, art])
  return <canvas ref={ref} className={'item' + (hidden ? ' shade' : '')} style={{ width: size, height: size }} aria-hidden />
}
/** The hero standing, breathing, cape moving. */
export function Portrait({ worn, race, realm, tier, shot, motion, label, className, cheer = 0 }: { worn: Partial<Record<Slot, string>>; race?: string; realm: number; tier: number; shot?: [number, number, number]; motion: boolean; label: string; className?: string; cheer?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt(), joy = useRef(false), had = useRef(cheer)
  // A change of cheer is a reason to celebrate. The figure may be rebuilt by the same change, so the wish waits for it.
  if (had.current !== cheer) { had.current = cheer; joy.current = true }
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const still = !motion || matchMedia('(prefers-reduced-motion: reduce)').matches; let f: ReturnType<Art['stand']> | null = null, id = 0, last = 0, busy = 0
    // A sheet has no size until it has opened, so wait for one.
    const size = new ResizeObserver(() => { const d = Math.min(3, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!w || !h || (f && c.width === w && c.height === h)) return; c.width = w; c.height = h; f?.dispose(); f = art.stand(c, { worn, race, realm, tier, shot }) }); size.observe(c)
    if (still) return () => { size.disconnect(); f?.dispose() }
    const tick = (t: number) => { id = requestAnimationFrame(tick); if (!f || t - last < (busy > 0 ? 16 : 45) || document.hidden) return; if (joy.current) { joy.current = false; f.cheer(); busy = 1.6 } busy -= (t - last) / 1000; f.idle(Math.min(.08, (t - last) / 1000)); last = t; f.draw() }
    id = requestAnimationFrame(tick); return () => { cancelAnimationFrame(id); size.disconnect(); f?.dispose() }
  }, [art, JSON.stringify(worn), race, realm, tier, motion, shot?.join()])
  return <canvas ref={ref} className={className} role="img" aria-label={label} />
}
export function RealmArt({ i }: { i: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => { const c = ref.current; if (!c || !art) return; const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); art.drawRealm(c, i) }, [art, i])
  return <canvas ref={ref} aria-hidden />
}
export const tint = (art: Art | null, realm: number) => { const p = art?.palette[realm] ?? { dark: '#0c2423', panel: '#1a4740', rim: '#f4ffb4', hot: '#a4ee6c' }; return { '--g-dark': p.dark, '--g-panel': p.panel, '--g-rim': p.rim, '--g-hot': p.hot } as React.CSSProperties }

const WOOD = { chest: ['#3f2418', '#6a3a20', '#93552c'], streak: ['#162a66', '#23479c', '#3f74d6'], boss: ['#43123e', '#701f5c', '#a83a86'] }
/** Dark wood, gold claws and a skull for a lock. The lid is a part of its own, so it can fly open. */
export const Chest = ({ grade, size = 40 }: { grade: keyof typeof WOOD; size?: number }) => {
  const [d, m, l] = WOOD[grade], ink = '#120c1e', line = { stroke: ink, strokeWidth: 3.4, strokeLinejoin: 'round' as const }, gold = '#eba92c', dull = '#a8641a'
  return <svg className="chest" width={size} height={size * .8} viewBox="0 0 80 64" aria-hidden>
    <g className="body"><path className="glow" d="M9 34c2-9 14-12 31-12s29 3 31 12z" fill="#fff3b0" /><path d="M5 31h70l-3 29H8z" fill={m} {...line} /><path d="M7 48h66l-1.200 10.300H8.200z" fill={d} /><path d="M2.500 40l15-6 6 8-7 7 2 13H4z M77.500 40l-15-6-6 8 7 7-2 13H76z" fill={gold} {...line} strokeWidth={2.8} /><path d="M4 55l13-1 1 6.500H5z M76 55l-13-1-1 6.500h13z" fill={dull} /></g>
    <g className="lid"><path d="M5 31L8 13 20 4h40l12 9 3 18z" fill={m} {...line} /><path d="M14 15l8-7h36l8 7z" fill={l} /><path d="M7 27l1.500-9h63L73 27z" fill={d} opacity=".6" /><path d="M2 33L4 12 17 1l8 5-5 12 3 15z M78 33L76 12 63 1l-8 5 5 12-3 15z" fill={gold} {...line} strokeWidth={2.8} /><path d="M4 32l1.500-13 5 1 1 12z M65 32l-1-10 7-3 4 13z" fill={dull} /><path d="M3 27h74l-2 9H5z" fill="#5a6490" {...line} strokeWidth={2.8} /><path d="M29 18l5-5h12l5 5v11l-4 4v8H33v-8l-4-4z" fill="#f0e4c6" {...line} /><path d="M31 22l7 3-1 5-5-1z M49 22l-7 3 1 5 5-1z M40 30l2 4h-4z M36 36h1.800v4H36z M42.200 36H44v4h-1.800z" fill={ink} /></g>
  </svg>
}
export const Coin = ({ size = 16 }: { size?: number }) => <svg className="coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10.500" fill="#f2a81d" stroke="#6b3d08" strokeWidth="2" /><circle cx="11.400" cy="11.200" r="7.600" fill="#ffd34d" /><path d="M12 6.500l1.600 3.500 3.800.400-2.800 2.600.800 3.800-3.400-1.900-3.400 1.900.800-3.800L6.600 10.400l3.800-.400z" fill="#f2a81d" /><path d="M6 8a7 7 0 0 1 4-3.200" stroke="#fff6cf" strokeWidth="1.800" strokeLinecap="round" fill="none" /></svg>
/** The fill slides in from the left, so its round tip keeps its shape. It flashes when a bar is filled or starts over. */
export function Bar({ value, max, label, kind }: { value: number; max: number; label: string; kind: 'xp' | 'boss' | 'wave' }) {
  const ref = useRef<HTMLDivElement>(null), at = max ? Math.min(1, Math.max(0, value / max)) : 0, was = useRef(at)
  useEffect(() => { const up = kind === 'boss' ? was.current > .02 && at > was.current + .3 : (at >= 1 && was.current < 1) || (at < was.current - .15 && was.current > .3); if (up) { flash(ref.current); if (kind === 'xp') burst(ref.current, { n: 9, reach: 34, size: 11, ms: 600 }) } was.current = at }, [at, kind])
  return <div ref={ref} className={'gbar ' + kind} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ transform: `translateX(${(at - 1) * 100}%)` }} /></div>
}
/** What his outfit makes of him, and how far the next title is. A new title is a moment of its own. */
export function Rank({ worn }: { worn: Game['worn'] }) {
  const ref = useRef<HTMLDivElement>(null), r = rankOf(worn), was = useRef(r.n)
  useEffect(() => { if (r.n > was.current) { punch(ref.current, 1.2, 520); flash(ref.current, 900); party(ref.current) } was.current = r.n }, [r.n])
  return <div ref={ref} className="rank"><b>{r.name}</b>{r.to && <><Bar value={Math.round(r.next * 100)} max={100} label={`Gear on the way to ${r.to}`} kind="xp" /><small>{r.to}</small></>}</div>
}
export const PixelButton = ({ children, onClick, main, disabled, label, spark }: { children: ReactNode; onClick: () => void; main?: boolean; disabled?: boolean; label?: string; spark?: boolean }) => <button aria-label={label} className={'pbtn' + (main ? ' main' : '')} onClick={e => { punch(e.currentTarget); if (spark) burst(e.currentTarget, { n: 14, reach: 62 }); onClick() }} disabled={disabled}>{children}</button>

/** A number that runs up to its new value, so a jump is seen. With bump it also hops when it jumps by a good deal. */
export function Count({ to, from, bump }: { to: number; from?: number; bump?: boolean }) {
  const [n, setN] = useState(() => from !== undefined && !isStill() ? from : to), ref = useRef<HTMLElement>(null), was = useRef(to)
  useEffect(() => { const by = to - was.current; was.current = to; if (bump && by >= 5 && by > to * .015) { punch(ref.current, 1.32, 460); flash(ref.current) } }, [to, bump])
  useEffect(() => { if (n === to) return; if (to < n || isStill()) return setN(to); const h = setTimeout(() => setN(Math.min(to, n + Math.max(1, Math.ceil((to - n) / 7)))), 45); return () => clearTimeout(h) }, [n, to])
  return <em ref={ref} className="count">{n.toLocaleString()}</em>
}
/** Shows what a choice was worth, wherever on the page it was made: "+217 power" rising over the new total. */
export function PowerPop({ power, hidden, inside }: { power: number; hidden?: boolean; inside?: boolean }) {
  const was = useRef(power), [pop, setPop] = useState<{ by: number; id: number } | null>(null)
  useEffect(() => { const by = power - was.current; was.current = power; if (by > 0) setPop(p => ({ by: by + (p?.by ?? 0), id: Date.now() })) }, [power])
  useEffect(() => { if (!pop) return; const h = setTimeout(() => setPop(null), 1500); return () => clearTimeout(h) }, [pop])
  return pop && !hidden ? <div className={inside ? 'powerpop inside' : 'powerpop'} key={pop.id} aria-hidden><b>+{pop.by.toLocaleString()}</b><span>Power <Count to={power} from={power - pop.by} /></span></div> : null
}
export const span = (secs: number) => { const m = Math.round(secs / 60), h = Math.floor(m / 60); return secs < 90 ? `${Math.max(1, Math.round(secs))} s` : m < 90 ? `${m} min` : h < 48 ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(h / 24)} days` }
