import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Minus, Plus } from 'lucide-react'
import { isDesk } from '../../lib/desk'
import type { Game, View } from '../rules/types'
import { tokensOf } from '../rules/purse'
import { TUNING as T } from '../rules/tuning'
import { BRANCHES, canGrow, canUproot, grow, growAll, hasNode, linesOf, LINKS, loose, NODE, type Node, type NodeKind, NODES, paid, REACH, tiesOf, uproot, wayTo } from '../rules/tree'
import { Sheet } from '../../components/ui'
import { burst, punch } from '../../components/juice'
import { sfx } from '../../lib/sound'
import { locale, spell, tr } from '../../lib/words'
import { Count, ItemIcon, PixelButton, PowerPop } from './bits'
import { play } from './useGame'
import { FEATURES } from './Features'
import './tree.css'

/** The skill tree of Ascension (rules/tree.ts): a web to drag around and zoom into, and under it the node that was tapped. The kind of a node shows in its shape, not only in its colour. */
const KIND: Record<NodeKind, { r: number; name: string }> = { small: { r: 21, name: tr('Bonus@node') }, notable: { r: 30, name: tr('Notable@node') }, skill: { r: 36, name: tr('New skill') }, keystone: { r: 38, name: tr('Keystone@node') } }
const ring = (n: number, r: (i: number) => number, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n + turn) * Math.PI * 2 - Math.PI / 2; return `${(Math.cos(a) * r(i)).toFixed(1)},${(Math.sin(a) * r(i)).toFixed(1)}` }).join(' ')
/** A stud, a cut plate, a sharp shield, and a crown of spikes. */
const SHAPE: Record<NodeKind, (r: number) => string> = { small: r => ring(4, () => r * 1.12), notable: r => ring(6, () => r * 1.05), skill: r => ring(8, () => r, 1 / 16), keystone: r => ring(16, i => i % 2 ? r * .86 : r * 1.2) }
const LEAST = .2, MOST = 1.3
const nameOf = (n: Node) => n.name ?? linesOf(n)[0]

export function Tree({ g, v }: { g: Game; v: View }) {
  const left = loose(g), shields = tokensOf(g, 'shield'), box = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(.8), [sure, setSure] = useState(false), detail = useRef<HTMLDivElement>(null), purse = useRef<HTMLSpanElement>(null)
  const [id, setId] = useState(() => NODES.filter(n => n.kind === 'skill' && !hasNode(g, n.id)).sort((a, b) => paid(wayTo(g, a.id)) - paid(wayTo(g, b.id)))[0]?.id ?? 'fury-s')
  const keep = useRef<[number, number]>([0, 1].map(i => .5 + NODE[id].at[i] / 1.6 / (REACH * 2)) as [number, number]) // opens between the middle and the node it proposes
  const node = NODE[id], own = hasNode(g, id), way = useMemo(() => wayTo(g, id), [g.tree, id]), cost = paid(way), on = new Set(way), size = REACH * 2
  // Zooming keeps whatever was in the middle there.
  const middle = () => { const b = box.current!; return keep.current = [(b.scrollLeft + b.clientWidth / 2) / b.scrollWidth, (b.scrollTop + b.clientHeight / 2) / b.scrollHeight] }
  const to = (z: number) => { middle(); setZoom(Math.max(LEAST, Math.min(MOST, z))) }
  useLayoutEffect(() => { const b = box.current!; b.scrollLeft = keep.current[0] * b.scrollWidth - b.clientWidth / 2; b.scrollTop = keep.current[1] * b.scrollHeight - b.clientHeight / 2 }, [zoom])
  const at = useRef(zoom); at.current = zoom
  useEffect(() => {
    // Two fingers zoom, one finger scrolls as everywhere else.
    const b = box.current!; let from = 0, was = 1; const apart = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    const down = (e: TouchEvent) => { if (e.touches.length === 2) { from = apart(e); was = at.current } }, move = (e: TouchEvent) => { if (e.touches.length === 2 && from) { e.preventDefault(); to(was * apart(e) / from) } }
    // With a mouse the wheel zooms to where it points, and the web is dragged along.
    const wheel = (e: WheelEvent) => { if (!isDesk()) return; e.preventDefault(); const z = Math.max(LEAST, Math.min(MOST, at.current * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)))), k = z / at.current, r = b.getBoundingClientRect(), one = (p: number, scroll: number, size: number, room: number) => (scroll + p) / size + (room / 2 - p) / (size * k); if (k === 1) return
      keep.current = [one(e.clientX - r.left, b.scrollLeft, b.scrollWidth, b.clientWidth), one(e.clientY - r.top, b.scrollTop, b.scrollHeight, b.clientHeight)]; flushSync(() => setZoom(z)) }
    let held: [number, number] | null = null
    const grab = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button ) return; if (!(e.target as Element).closest('button')) e.preventDefault(); held = [e.clientX + b.scrollLeft, e.clientY + b.scrollTop] }, drag = (e: PointerEvent) => { if (!held) return; if (!b.classList.contains('held')) { if (Math.hypot(held[0] - e.clientX - b.scrollLeft, held[1] - e.clientY - b.scrollTop) < 6) return /* still a click on a node */; b.setPointerCapture(e.pointerId); b.classList.add('held') } { b.scrollLeft = held[0] - e.clientX; b.scrollTop = held[1] - e.clientY } }, drop = () => { held = null; b.classList.remove('held') }
    b.addEventListener('wheel', wheel, { passive: false }); b.addEventListener('pointerdown', grab); b.addEventListener('pointermove', drag); b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop)
    b.addEventListener('touchstart', down, { passive: true }); b.addEventListener('touchmove', move, { passive: false })
    return () => { b.removeEventListener('touchstart', down); b.removeEventListener('touchmove', move); b.removeEventListener('wheel', wheel); b.removeEventListener('pointerdown', grab); b.removeEventListener('pointermove', drag); b.removeEventListener('pointerup', drop); b.removeEventListener('pointercancel', drop) }
  }, [])
  const learn = () => { const kinds = way.map(n => NODE[n].kind), big = kinds.some(k => k !== 'small'); play(x => grow(x, id)); if (big) sfx(kinds.includes('skill') ? 'levelup' : 'surge'); for (const n of way) { const el = box.current?.querySelector(`[data-node="${n}"]`); if (el) burst(el as HTMLElement, { ring: true, n: NODE[n].kind === 'small' ? 10 : 24, reach: NODE[n].kind === 'small' ? 50 : 100 }) } punch(purse.current, 1.25, 420) }
  // On a small phone what a node does stands below the edge, so a tap brings it up.
  const pick = (n: string) => { setId(n); requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })) }
  // What only changes when nodes are bought or chosen, so the fight's clock does not draw the whole web again every second.
  const web = useMemo(() => <>
    <svg viewBox={`${-REACH} ${-REACH} ${size} ${size}`} width={size} height={size} aria-hidden>
      {BRANCHES.map((b, i) => { const p = (r: number, d: number) => { const a = (i * 60 + d - 90 + r * .05) * Math.PI / 180; return `${Math.cos(a) * r},${Math.sin(a) * r}` }; return <g key={b.id} fill={b.color}><path d={`M0,0 L${p(250, -29)} L${p(300, 0)} L${p(250, 29)} Z`} opacity=".13" /><path d={`M${p(250, -29)} L${p(300, 0)} L${p(250, 29)} L${p(440, 26)} L${p(500, 0)} L${p(440, -26)} Z`} opacity=".08" /><path d={`M${p(440, -26)} L${p(500, 0)} L${p(440, 26)} L${p(720, 20)} L${p(845, 0)} L${p(720, -20)} Z`} opacity=".05" /></g> })}
      {[0, 1].flatMap(top => LINKS.map(([a, b]) => { const p = a ? NODE[a].at : [0, 0], q = NODE[b].at, both = (!a || hasNode(g, a)) && hasNode(g, b), next = on.has(b) && (!a || on.has(a) || hasNode(g, a)) || on.has(a) && hasNode(g, b); return <line key={`${a}/${b}/${top}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} className={(top ? 'link' : 'under') + (both ? ' own' : next ? ' next' : '')} /> }))}
      <polygon points={ring(12, i => i % 2 ? 40 : 50)} className="hub" />
      {NODES.map(n => { const has = hasNode(g, n.id), { r } = KIND[n.kind], pts = SHAPE[n.kind]; return <g key={n.id} transform={`translate(${n.at})`} className={`node ${n.kind}` + (has ? ' own' : '') + (on.has(n.id) ? ' next' : '') + (n.id === id ? ' here' : '')} style={{ '--b': BRANCHES[n.branch].color } as React.CSSProperties}>{n.id === id && <polygon points={pts(r + 12)} className="halo" />}<polygon points={pts(r + 4)} className="ink" /><polygon points={pts(r)} className="rim" /><polygon points={pts(r - 5)} className="face" /></g> })}
    </svg>
    <span className="heart"><ItemIcon id="ascension" size={64} /></span>
    {NODES.map(n => { const { r } = KIND[n.kind], has = hasNode(g, n.id), tap = Math.max(26, r + 4), icon = Math.round(r * (n.kind === 'small' ? 1.05 : 1.2)); return <button key={n.id} data-node={n.id} aria-pressed={n.id === id} aria-label={`${nameOf(n)}${has ? `, ${tr('Learned')}` : ''}`} style={{ left: REACH + n.at[0] - tap, top: REACH + n.at[1] - tap, width: tap * 2, height: tap * 2 }} className={has ? 'own' : ''} onClick={e => { pick(n.id); punch(e.currentTarget, 1.15, 260) }}><ItemIcon id={n.icon} size={icon} /></button> })}
  </>, [g.tree, id, way])
  return <>
    <PowerPop power={v.power} />
    {!!g.heirs && !g.tree?.length && <p className="cap"><ItemIcon id="layer-feathers" size={22} />{tr('Your heirlooms are feathers again')}</p>}
    <div className="webbox"><div className="web" ref={box} role="group" aria-label={tr('Skill tree')} tabIndex={0}><div style={{ width: size * zoom, height: size * zoom }}><div className="web-in" style={{ width: size, height: size, transform: `scale(${zoom})` }}>{web}</div></div></div>
      <span className="loose" ref={purse} aria-label={tr('{n} feather to spend|{n} feathers to spend', { n: left })}><ItemIcon id="layer-feathers" size={24} /><Count to={left} bump /></span>
      <span className="zoom"><button aria-label={tr('Closer')} disabled={zoom >= MOST} onClick={() => to(zoom * 1.45)}><Plus size={22} /></button><button aria-label={tr('Further away')} disabled={zoom <= LEAST} onClick={() => to(zoom / 1.45)}><Minus size={22} /></button></span></div>
    <div className={'panel nodeview ' + node.kind} ref={detail} aria-live="polite" style={{ '--b': BRANCHES[node.branch].color } as React.CSSProperties}>
      <div className="head"><ItemIcon id={node.icon} size={52} /><span><small>{KIND[node.kind].name} · {BRANCHES[node.branch].name}</small><b>{nameOf(node)}</b></span></div>
      {node.name && <span className="says">{linesOf(node).map(l => <small key={l} className="up">{l}</small>)}</span>}
      {tiesOf(node).length > 0 && <p className="ties"><span>{tr('Strengthens')}</span>{tiesOf(node).map(t => { const f = FEATURES.find(x => x.id === t)!; return <b key={t}><ItemIcon id={f.icon === 'realm' ? 'way' : f.icon} size={24} />{f.name}</b> })}</p>}
      <div className="prow">{own ? <span className="learned">{tr('Learned')}</span> : <PixelButton main spark disabled={cost > left} label={`${tr('Learn')}, ${tr('{n} feather|{n} feathers', { n: cost })}`} onClick={learn}>{tr('Learn')} <ItemIcon id="layer-feathers" size={20} />{cost.toLocaleString(locale)}</PixelButton>}{way.length > 1 && <small className="onway">{tr('with {n} more node on the way|with {n} more nodes on the way', { n: way.length - 1 })}</small>}</div>
    </div>
    {(canGrow(g) || !!g.tree?.length) && <div className="prow">{canGrow(g) && <PixelButton spark onClick={() => play(growAll)}>{tr('Spend all for me')}</PixelButton>}{!!g.tree?.length && <PixelButton onClick={() => setSure(true)}>{tr('Start the tree over')}<ItemIcon id="shield" size={24} />1</PixelButton>}</div>}
    {sure && <Sheet title={tr('Start the tree over')} onClose={() => setSure(false)} foot={<div className="game prow"><PixelButton main disabled={!canUproot(g)} onClick={() => { play(x => uproot(x, Date.now())); setSure(false) }}>{tr('Take them back')}<ItemIcon id="shield" size={24} />1</PixelButton><PixelButton onClick={() => setSure(false)}>{tr('Not yet')}</PixelButton></div>}><div className="game itemview"><div className="gives"><div><ItemIcon id="layer-feathers" size={52} /><b>+{paid(g.tree).toLocaleString(locale)}</b><small>{tr('feathers to spend again')}</small></div><div><ItemIcon id="shield" size={52} />{shields ? <><b>{tr('Streak shield')}</b><small>{tr('This uses {k} of your {n} shield.|This uses {k} of your {n} shields.', { k: 1, n: shields })}</small></> : <><b>{spell(T.shield.every, 'day')}</b><small>{tr('in a row earn a shield')}</small></>}</div></div></div></Sheet>}
  </>
}
