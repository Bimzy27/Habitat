import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Rarity, Slot } from '../rules/types'
import { burst, flash, isStill, punch } from '../../components/juice'
import { type Art, useArt } from './useGame'

/** Keeps a fault in the game from ever getting in the way of the habits around it. */
export class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? <p className="callout">The game hit a problem and stepped aside. Your habits are safe and still count. Open the app again to bring it back.</p> : this.props.children }
}
/** Text and colour for each rarity. The word always comes with the colour. */
export const RARITY: Record<Rarity, { name: string; color: string }> = { common: { name: 'Common', color: '#cdd6e8' }, rare: { name: 'Rare', color: '#6fbcff' }, epic: { name: 'Epic', color: '#cf9bff' }, legendary: { name: 'Legendary', color: '#ffc04a' } }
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
export function Portrait({ worn, realm, tier, shot, motion, label, className, cheer = 0 }: { worn: Partial<Record<Slot, string>>; realm: number; tier: number; shot?: [number, number, number]; motion: boolean; label: string; className?: string; cheer?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt(), joy = useRef(false), had = useRef(cheer)
  // A change of cheer is a reason to celebrate. The figure may be rebuilt by the same change, so the wish waits for it.
  if (had.current !== cheer) { had.current = cheer; joy.current = true }
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const still = !motion || matchMedia('(prefers-reduced-motion: reduce)').matches; let f: ReturnType<Art['stand']> | null = null, id = 0, last = 0, busy = 0
    // A sheet has no size until it has opened, so wait for one.
    const size = new ResizeObserver(() => { const d = Math.min(3, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!w || !h || (f && c.width === w && c.height === h)) return; c.width = w; c.height = h; f?.dispose(); f = art.stand(c, { worn, realm, tier, shot }) }); size.observe(c)
    if (still) return () => { size.disconnect(); f?.dispose() }
    const tick = (t: number) => { id = requestAnimationFrame(tick); if (!f || t - last < (busy > 0 ? 16 : 45) || document.hidden) return; if (joy.current) { joy.current = false; f.cheer(); busy = 1.6 } busy -= (t - last) / 1000; f.idle(Math.min(.08, (t - last) / 1000)); last = t; f.draw() }
    id = requestAnimationFrame(tick); return () => { cancelAnimationFrame(id); size.disconnect(); f?.dispose() }
  }, [art, JSON.stringify(worn), realm, tier, motion, shot?.join()])
  return <canvas ref={ref} className={className} role="img" aria-label={label} />
}
export function RealmArt({ i }: { i: number }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => { const c = ref.current; if (!c || !art) return; const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); art.drawRealm(c, i) }, [art, i])
  return <canvas ref={ref} aria-hidden />
}
export const tint = (art: Art | null, realm: number) => { const p = art?.palette[realm] ?? { dark: '#0c2423', panel: '#1a4740', rim: '#f4ffb4', hot: '#a4ee6c' }; return { '--g-dark': p.dark, '--g-panel': p.panel, '--g-rim': p.rim, '--g-hot': p.hot } as React.CSSProperties }

const WOOD = { chest: ['#6e3f22', '#96592f', '#b9743f'], streak: ['#22408c', '#2f62c4', '#5a92ee'], boss: ['#641c54', '#94307a', '#cc55a2'] }
/** The lid is a part of its own, so it can fly open. */
export const Chest = ({ grade, size = 40 }: { grade: keyof typeof WOOD; size?: number }) => {
  const [d, m, l] = WOOD[grade], line = { stroke: '#1a1230', strokeWidth: 3.4, strokeLinejoin: 'round' as const }
  return <svg className="chest" width={size} height={size * .8} viewBox="0 0 80 64" aria-hidden>
    <g className="body"><path className="glow" d="M9 34c2-9 14-12 31-12s29 3 31 12z" fill="#fff3b0" /><path d="M6 31h68v23a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" fill={m} {...line} /><path d="M7.700 48h64.600v6a4.300 4.300 0 0 1-4.300 4.300H12A4.300 4.300 0 0 1 7.700 54z" fill={d} /><path d="M17 32h8v28h-8zM55 32h8v28h-8z" fill="#f0b63a" stroke="#1a1230" strokeWidth="2.400" /></g>
    <g className="lid"><path d="M6 30C6 12 14 4 26 4h28c12 0 20 8 20 26v3H6z" fill={m} {...line} /><path d="M14 25c1-10 6-15 14-15h24c8 0 13 5 14 15z" fill={l} opacity=".75" /><path d="M17 6.500c3-1.700 5-2.200 8-2.400V32h-8zM55 4.100c3 .200 5 .700 8 2.400V32h-8z" fill="#f0b63a" stroke="#1a1230" strokeWidth="2.400" /><path d="M5 28h70v7H5z" fill="#f0b63a" stroke="#1a1230" strokeWidth="2.800" strokeLinejoin="round" /><rect x="31" y="23" width="18" height="20" rx="5" fill="#ffd869" {...line} /><circle cx="40" cy="31" r="3.200" fill="#1a1230" /><path d="M38.500 32h3l1 6h-5z" fill="#1a1230" /></g>
  </svg>
}
export const Coin = ({ size = 16 }: { size?: number }) => <svg className="coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10.500" fill="#f2a81d" stroke="#6b3d08" strokeWidth="2" /><circle cx="11.400" cy="11.200" r="7.600" fill="#ffd34d" /><path d="M12 6.500l1.600 3.500 3.800.400-2.800 2.600.800 3.800-3.400-1.900-3.400 1.900.800-3.800L6.600 10.400l3.800-.400z" fill="#f2a81d" /><path d="M6 8a7 7 0 0 1 4-3.200" stroke="#fff6cf" strokeWidth="1.800" strokeLinecap="round" fill="none" /></svg>
/** The fill slides in from the left, so its round tip keeps its shape. It flashes when a bar is filled or starts over. */
export function Bar({ value, max, label, kind }: { value: number; max: number; label: string; kind: 'xp' | 'boss' | 'wave' }) {
  const ref = useRef<HTMLDivElement>(null), at = max ? Math.min(1, Math.max(0, value / max)) : 0, was = useRef(at)
  useEffect(() => { const up = kind === 'boss' ? was.current > .02 && at > was.current + .3 : (at >= 1 && was.current < 1) || (at < was.current - .15 && was.current > .3); if (up) { flash(ref.current); if (kind === 'xp') burst(ref.current, { n: 9, reach: 34, size: 11, ms: 600 }) } was.current = at }, [at, kind])
  return <div ref={ref} className={'gbar ' + kind} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ transform: `translateX(${(at - 1) * 100}%)` }} /></div>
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
