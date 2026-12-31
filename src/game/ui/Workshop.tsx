import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronsRight } from 'lucide-react'
import { useDesk } from '../../lib/desk'
import { labelled } from '../../lib/lab'
import { sfx } from '../../lib/sound'
import { tr } from '../../lib/words'
import { burst, isStill, punch } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { levelFor, study, studyCost, studyHours } from '../rules/game'
import { inCoins } from '../rules/coin'
import { TUNING as T } from '../rules/tuning'
import type { Game, Rarity, View } from '../rules/types'
import { FLOORS, hangs, learnt, mastery, over, type Topic, TOPIC, TOPICS, topOf, under } from '../rules/workshop'
import { Coin, ItemIcon, RARITY, span } from './bits'
import { GiftSigns } from './Signs'
import { play } from './useGame'
import './workshop.css'

/** The workshop (rules/workshop.ts): upgrades hung on chains, wide on top and one at the bottom, and under them the one that was tapped. */
const GRADE: Rarity[] = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary']
const FACE = ['#39405f', '#39405f', '#1f5433', '#1f5433', '#1f4480', '#54278c', '#8a430d']
const SIZE = [48, 48, 48, 50, 52, 56, 64], HIGH = [30, 99, 168, 237, 307, 378, 450], TALL = 490
const LINK = T.study.link

// Which were open the last time this device looked, so that a new one gets its moment. Only costs the moment if it is lost.
const KEY = labelled('streakbound-works')
const seen = (): string[] | null => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return Array.isArray(l) ? l : null } catch { return null } }

const Chain = ({ n }: { n: number }) => <i className="steps10" role="img" aria-label={tr('{n} of {max}', { n: Math.min(LINK, n), max: LINK })}>{Array.from({ length: LINK }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>
const nameOf = (t: Topic) => RARITY[GRADE[t.row]].name

export function Workshop({ g, v, now }: { g: Game; v: View; now: number }) {
  const desk = useDesk(), map = useRef<HTMLDivElement>(null), detail = useRef<HTMLDivElement>(null), open = TOPICS.filter(t => hangs(g, t)).map(t => t.id), key = open.join()
  // Opens on what is new, else on what is being made, else on the first one that still has something to open.
  const [fresh, setFresh] = useState(() => { const was = seen() ?? FLOORS[0].map(t => t.id); return open.filter(id => !was.includes(id)).at(-1) ?? '' })
  const [id, setId] = useState(() => fresh || g.lab?.id || (TOPICS.find(t => hangs(g, t) && learnt(g, t.id) < LINK) ?? TOPICS[0]).id), was = useRef(open)
  useEffect(() => {
    const born = open.filter(x => !was.current.includes(x)).at(-1); was.current = open
    try { localStorage.setItem(KEY, JSON.stringify(open)) } catch { /* shows again next time */ }
    if (born) { setFresh(born); setId(born) }
  }, [key])
  useEffect(() => { if (!fresh) return; const el = map.current?.querySelector(`[data-topic="${fresh}"]`) ?? null; sfx('levelup'); punch(el, 1.4, 640); burst(el, { ring: true, n: 22, reach: 90 }) }, [fresh])
  // On a small phone what an upgrade does stands below the edge, so a tap brings it up.
  const pick = (x: string) => { setId(x); if (x !== fresh) setFresh(''); requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest', behavior: isStill() ? 'auto' : 'smooth' })) }

  // The upgrades only change when one is finished or chosen, so the clock does not lay out all of them every second.
  const k = desk ? 1.24 : 1, busy = g.lab?.id
  const web = useMemo(() => {
    const x = (t: Topic) => 50 + (t.at - (FLOORS[t.row].length - 1) / 2) * 20, y = (t: Topic) => HIGH[t.row] * k
    const ends = TOPICS.flatMap(t => over(t).map(p => ({ p, t, got: Math.min(1, learnt(g, p.id) / LINK) })))
    return <>
      <svg width="100%" height={TALL * k} aria-hidden>{ends.map(({ p, t, got }) => {
        const a = y(p) + SIZE[p.row] * k / 2 + 3, b = y(t) - SIZE[t.row] * k / 2 - 3, on = (d: number) => { const h = a + (b - a) * d, f = (h - y(p)) / (y(t) - y(p)); return [`${x(p) + (x(t) - x(p)) * f}%`, h] as const }, [x1, y1] = on(0), [x2, y2] = on(1), [x3, y3] = on(got)
        return <g key={p.id + t.id}><line {...{ x1, y1, x2, y2 }} className="ink" /><line {...{ x1, y1, x2, y2 }} />{got > 0 && <line {...{ x1, y1 }} x2={x3} y2={y3} className="got" />}</g>
      })}</svg>
      {TOPICS.map(t => { const on = hangs(g, t), n = learnt(g, t.id); return <button key={t.id} data-topic={t.id} className={(on ? 'on' : '') + (t.id === busy ? ' busy' : '')} aria-pressed={t.id === id} aria-label={[t.name, nameOf(t), on ? tr('Level {n}', { n }) : tr('Locked'), ...(t.id === busy ? [tr('Working')] : [])].join(', ')} style={{ left: `${x(t)}%`, top: y(t), width: SIZE[t.row] * k, height: SIZE[t.row] * k, '--r': RARITY[GRADE[t.row]].color, '--f': FACE[t.row] } as CSSProperties} onClick={() => pick(t.id)}>
        <ItemIcon id={t.icon} size={SIZE[t.row] * k * .68} /><b>{on ? n : <ItemIcon id="lock" size={16} />}</b></button> })}
      {busy && TOPIC[busy] && <span className="at-work" aria-hidden style={{ left: `${x(TOPIC[busy])}%`, top: y(TOPIC[busy]), margin: `${-SIZE[TOPIC[busy].row] * k / 2 - 9}px 0 0 ${-SIZE[TOPIC[busy].row] * k / 2 - 10}px` }}><ItemIcon id="layer-study" size={22} /></span>}
    </>
  }, [g.study, busy, id, k])

  const t = TOPIC[id], n = learnt(g, id), on = hangs(g, t), top = topOf(t), full = n >= top, cap = Math.min(top, T.cap.study(v.level)), cost = studyCost(n, t.row), time = studyHours(n, g, t.row) * 3600, mine = busy === id, left = g.lab ? Math.max(0, g.lab.until - now) / 1000 : 0, more = t.kind === 'works' ? 1 : mastery(g), kids = under(t)
  const Now = mine ? 'div' : 'button', at = (x: number) => t.short(x * more).by
  return <>
    <div className="works" ref={map} role="group" aria-label={tr('Workshop')} style={{ height: TALL * k }}>{web}</div>
    <div className="panel work" ref={detail} style={{ '--r': RARITY[GRADE[t.row]].color } as CSSProperties}>
      <header aria-live="polite"><ItemIcon id={t.icon} size={46} /><div><h2>{t.name}</h2><small><em>{nameOf(t)}</em>{on && <span>{tr('Level {n}', { n: `${n}/${cap}` })}</span>}</small></div>{fresh === id && <b className="tag">{tr('Unlocked')}</b>}</header>
      <div className="does"><GiftSigns name={t.name} n={n || 1} level={!n} effect={t.effect((n || 1) * more)} short={t.short((n || 1) * more)} />{on && n > 0 && !full && <span className="next"><ChevronsRight size={18} aria-hidden />{at(n + 1)}</span>}</div>
      {on ? <>
        {n < LINK && kids.length > 0 && <div className="below"><Chain n={n} /><b>{n}/{LINK}</b><span>{tr('Opens@workshop')}</span>{kids.map(x => <button key={x.id} aria-label={x.name} onClick={() => pick(x.id)}><ItemIcon id={x.icon} size={34} /></button>)}</div>}
        {g.lab && <Now className="now" {...(!mine && { onClick: () => pick(g.lab!.id) })}><ItemIcon id={TOPIC[g.lab.id]?.icon ?? 'layer-study'} size={30} /><span>{tr('{what}, ready in {time}', { what: TOPIC[g.lab.id]?.name ?? '', time: span(left) })}</span><em><HabitIcon name="tab-habits" size={22} />{tr('{n} h faster', { n: T.study.habitHours })}</em>{mine && <i style={{ width: `${Math.max(0, 1 - left / time) * 100}%` }} />}</Now>}
        {full ? <p className="done">{tr('Finished@workshop')}</p> : n >= cap ? <p className="done">{tr('Goes on at level {n}', { n: levelFor('study', n)! })}</p>
          : !g.lab && <button className="pbtn main" disabled={g.gold < cost} onClick={e => { punch(e.currentTarget); sfx('forge'); burst(e.currentTarget, { n: 14, reach: 62 }); setFresh(''); play(x => study(x, id, Date.now())) }}>{span(time)}<Coin size={20} />{inCoins(cost)}</button>}
      </> : <ul>{over(t).map(x => <li key={x.id}><button onClick={() => pick(x.id)}><ItemIcon id={x.icon} size={32} /><span>{x.name}</span><Chain n={learnt(g, x.id)} /><b className={learnt(g, x.id) >= LINK ? 'met' : ''}>{Math.min(LINK, learnt(g, x.id))}/{LINK}</b></button></li>)}</ul>}
    </div>
  </>
}
