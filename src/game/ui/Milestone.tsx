import { useEffect, useMemo, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { isCalm } from '../../lib/extras'
import { labelled } from '../../lib/lab'
import { sfx } from '../../lib/sound'
import { streak, type StreakInfo } from '../../lib/streaks'
import { touch } from '../../lib/touch'
import { tr } from '../../lib/words'
import { burst, isStill, party } from '../../components/juice'
import { onBack, toast } from '../../components/ui'
import { type Mile, reachedNow } from '../rules/miles'
import { lookOf } from '../rules/wardrobe'
import { PixelButton, Portrait } from './bits'
import { news } from './Found'
import { useMe } from './Me'
import { Shown } from './Share'
import { useToday } from './useGame'
import './dungeons.css'
import './feel.css'

// The day the last one was celebrated on this device. One a day at most, so it stays something.
const KEY = labelled('streakbound-mile')
const had = (d: string) => { try { return localStorage.getItem(KEY) === d } catch { return false } }
const LINK = 85

/** Watches for a streak that reaches one of its milestones by what was just ticked. The third day is a card, the later ones take the whole screen, and in the calm view it is one line. */
export function Milestones({ s }: { s: State }) {
  const d = today(), now = useMemo(() => Object.fromEntries(s.habits.filter(h => !h.archived).map(h => [h.id, streak(s, h, d)])) as Record<string, StreakInfo>, [s.habits, s.logs, s.workouts, s.foods, s.daily, s.appUsage, s.game.guards, s.skips, d]), was = useRef(now), [up, setUp] = useState<(Mile & { name: string; also: string[] }) | null>(null)
  useEffect(() => {
    const l = reachedNow(was.current, now); was.current = now; if (!l.length || had(d)) return
    const name = (id: string) => s.habits.find(h => h.id === id)?.name ?? '', top = { ...l[0], name: name(l[0].id), also: l.slice(1, 4).map(x => name(x.id)) }
    try { localStorage.setItem(KEY, d) } catch { /* only costs a second one today */ }
    const says = top.unit === 'week' ? tr('{habit}: {n} weeks in a row', { habit: top.name, n: top.n }) : tr('{habit}: {n} days in a row', { habit: top.name, n: top.n })
    if (isCalm(s)) return toast(says)
    if (top.at < 7) return news({ art: 'layer-spirit', name: tr('{n} day in a row|{n} days in a row', { n: top.n }), says: [top.name, ...top.also].join(', ') })
    // A moment after the tick, and never over something that is open.
    const look = () => { if (document.querySelector('dialog[open]')) setTimeout(look, 400); else setUp(top) }; setTimeout(look, 280)
  }, [now])
  return up && <Milestone s={s} up={up} onClose={() => setUp(null)} />
}

/** A chain is forged across the screen, its last link of gold, and the hero lifts the weapon. Over in about a second, and any tap ends it. */
function Milestone({ s, up, onClose }: { s: State; up: Mile & { name: string; also: string[] }; onClose: () => void }) {
  const { g, v } = useToday(s), { p, named } = useMe(s, v), box = useRef<HTMLDialogElement>(null), close = useRef(onClose), at = useRef(performance.now()), [cheer, setCheer] = useState(0), [share, setShare] = useState(false), links = up.at < 14 ? 7 : 9
  close.current = onClose
  useEffect(() => {
    const d = box.current!, last = isStill() ? 0 : links * LINK + 120; d.showModal(); sfx('legend', { wait: last / 1000 }); touch('proud')
    const h = setTimeout(() => { setCheer(1); burst(d.querySelector('.forged i:last-child'), { n: 22, reach: 110, ring: true, colors: ['#ffd45c', '#fff6d0', '#ffffff'] }); if (up.at >= 30) party(d) }, last), off = onBack(() => close.current())
    return () => { clearTimeout(h); off(); d.close() }
  }, [])
  return <><dialog ref={box} className="game delve milestone" aria-label={up.name} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (!(e.target as Element).closest('button') && performance.now() - at.current > 450) onClose() }}><div className="in">
    <div className="forged" aria-hidden>{Array.from({ length: links }, (_, i) => <i key={i} style={{ animationDelay: `${i * LINK}ms` }} />)}</div>
    <h2><b style={{ animationDelay: `${links * LINK}ms` }}>{up.n}</b> <span>{up.unit === 'week' ? tr('week in a row|weeks in a row', { n: up.n }) : tr('day in a row|days in a row', { n: up.n })}</span></h2>
    <p>{[up.name, ...up.also].join(', ')}</p>
    <Portrait className="big-hero" worn={lookOf(g)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} cheer={cheer} />
    <div className="prow"><PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton><PixelButton onClick={() => setShare(true)}>{tr('Share@verb')}</PixelButton></div></div></dialog>
    {share && <Shown p={p} named={named} realm={v.realm} onClose={() => setShare(false)} />}</>
}
