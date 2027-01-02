import { useEffect, useRef } from 'react'
import type { State } from '../../lib/types'
import { isStill } from '../../components/juice'
import type { StanceId } from '../rules/stances'
import { start, type Live, type Look, type Size, type Wave } from './live'
import './tryout.css'
import { fine } from '../../lib/desk'

/** A small fight to try something in: a weapon, or a signature move. look: what he has, show: what shows it off, every few seconds and as soon as `id` changes. boss: against a boss of the realm. */
export function Tryout({ s, look, stance, id, label, show, every = 7000, boss = false, deps = [] }: { s: State; look: Look; stance: StanceId; id: string; label: string; show: (f: Live) => void; every?: number; boss?: boolean; deps?: unknown[] }) {
  const box = useRef<HTMLDivElement>(null), live = useRef<Live | null>(null), still = !s.settings.motion || isStill(), now = useRef(show), wave: Wave = [boss ? 10 : 1, 0, boss, false, stance, undefined, true /* the camera stays where it is */], first = useRef(true); now.current = show
  useEffect(() => {
    const el = box.current; if (!el) return; const size = (): Size => ({ w: el.clientWidth, h: el.clientHeight, d: fine() }), f = live.current = start(el, { look, size: size(), wave, still }, () => {})
    let seen = true; const see = () => f.see(seen && !document.hidden), fit = new ResizeObserver(() => f.resize(size())), eye = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; see() }); fit.observe(el); eye.observe(el); document.addEventListener('visibilitychange', see)
    const move = still ? 0 : setInterval(() => { if (seen && !document.hidden) now.current(f) }, every)
    return () => { clearInterval(move); fit.disconnect(); eye.disconnect(); document.removeEventListener('visibilitychange', see); live.current = null; f.stop() }
  }, [still])
  useEffect(() => { live.current?.look(look) }, [id, ...deps])
  useEffect(() => { if (first.current) { first.current = false; return } live.current?.wave(...wave); if (still) return; const h = setTimeout(() => { if (live.current) now.current(live.current) }, 1300); return () => clearTimeout(h) }, [id])
  return <div className="tryout" role="img" aria-label={label} ref={box} data-form={id} />
}
