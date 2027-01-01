import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives, Hint } from '../../components/Hint'
import { isStill, party, punch } from '../../components/juice'
import { HabitIcon, Sheet, toast } from '../../components/ui'
import { ARTIFACT, ARTIFACTS, type ArtKind, type ArtTalent, type ArtView, boonOf, BRANCH_ICONS, canImbue, imbue, imbueAll, opened, paintingOf, points, swap, take, TREE, unbind } from '../rules/artifact'
import { gather } from '../rules/layers'
import { lookOf } from '../rules/wardrobe'
import { tokensOf } from '../rules/purse'
import { each, held } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { NextPause } from './Allegiance'
import { Bar, ItemIcon, PixelButton } from './bits'
import { start, type Live, type Look, type Size } from './live'
import { Level } from './Signs'
import { play } from './useGame'
import { num, tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'

import './artifact.css'

const A = TUNING.artifact, LAST = A.forms.length, art = (k: ArtKind, form: number) => paintingOf({ artifact: `${k}-${form}` })!
const Rules = () => <Gives list={[{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Do your habits'), small: tr('they raise its level') }, { art: <ItemIcon id="art-crown" size={46} />, big: tr('Every level'), small: tr('gives a point for its talents') }, { art: <ItemIcon id="aw-axe-4" size={46} />, big: tr('Only one'), small: tr('switching to another costs a streak pause') }]} />

/** A fight of its own, in which he carries this weapon in this form. Every few seconds he makes its big move. */
function Tryout({ s, g, v, kind, form }: { s: State; g: Game; v: View; kind: ArtKind; form: number }) {
  const box = useRef<HTMLDivElement>(null), live = useRef<Live | null>(null), still = !s.settings.motion || isStill(), a = ARTIFACT[kind], worn = { ...lookOf(g), artifact: `${kind}-${form}` }
  const look: Look = { realm: v.realm, tier: v.tier, might: v.power, moves: v.combos, kits: each(x => ({ gear: held(worn, a.stance), sheet: v.stances[x.id].sheet, spells: [] })), race: g.race, boon: boonOf(g) }, name = useRef(a.moveName); name.current = a.moveName
  useEffect(() => {
    const el = box.current; if (!el) return; const size = (): Size => ({ w: el.clientWidth, h: el.clientHeight, d: devicePixelRatio || 1 }), f = live.current = start(el, { look, size: size(), wave: [1, 0, false, false, a.stance], still }, () => {})
    let seen = true; const see = () => f.see(seen && !document.hidden), fit = new ResizeObserver(() => f.resize(size())), eye = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; see() }); fit.observe(el); eye.observe(el); document.addEventListener('visibilitychange', see)
    const move = still ? 0 : setInterval(() => { if (seen && !document.hidden) f.moment('cast', 'focus', name.current) }, 7000)
    return () => { clearInterval(move); fit.disconnect(); eye.disconnect(); document.removeEventListener('visibilitychange', see); live.current = null; f.stop() }
  }, [still])
  useEffect(() => { live.current?.look(look) }, [kind, form, g.artifact, g.worn])
  return <div className="tryout" role="img" aria-label={tr('Your hero with {what}', { what: a.name })} ref={box} data-form={`${kind}-${form}`} />
}
/** The four shapes it takes. A tap shows him with one of them, also with those still to come. */
const Forms = ({ kind, has, at, onPick }: { kind: ArtKind; has: number; at: number; onPick: (n: number) => void }) => <div className="forms" role="radiogroup" aria-label={tr('Its four shapes')}>{A.forms.map((level, i) => <button key={level} role="radio" aria-checked={at === i + 1} className={i < has ? 'on' : ''} onClick={() => onPick(i + 1)}><ItemIcon id={art(kind, i + 1)} size={60} /><Level n={level} size={30} /></button>)}</div>
const Three = ({ list, at, onPick }: { list: typeof ARTIFACTS; at: ArtKind; onPick: (k: ArtKind) => void }) => <div className="pick3 arms3" role="radiogroup" aria-label={tr('Choose your weapon')}>{list.map(k => <button key={k.id} role="radio" aria-checked={k.id === at} onClick={() => onPick(k.id)}><ItemIcon id={art(k.id, LAST)} size={92} /><b>{k.name}</b></button>)}</div>
const Move = ({ kind }: { kind: ArtKind }) => <div className="move"><ItemIcon id={`art-${kind}-1`} size={48} /><div><b>{ARTIFACT[kind].moveName}</b><small>{ARTIFACT[kind].move}</small></div></div>

export function ArtifactPage({ s, g, v }: { s: State; g: Game; v: View }) {
  const a = v.artifact, [pick, setPick] = useState<ArtKind>('axe'), kind = a?.kind ?? pick, [seen, setSeen] = useState<number | null>(null), form = seen ?? a?.form ?? LAST, [sheet, setSheet] = useState<'take' | 'swap' | null>(null), w = ARTIFACT[kind]
  useEffect(() => { soon('found-3', 'legend', 'forge') }, [])
  // It took on another shape since this page was opened.
  const was = useRef(a?.form); useEffect(() => { if (a && was.current && a.form > was.current) { setSeen(null); party(); sfx('found-3') } was.current = a?.form }, [a?.form])
  const yours = () => { play(y => take(gather(y, today()), pick, Date.now())); setSheet(null); setSeen(null); party(); sfx('legend') }
  return <>
    <section className="craft relicarm"><h2><ItemIcon id={`stance-${w.stance}`} size={28} /><span>{w.name}</span><Ask say={tr('How an artifact weapon grows')} title={tr('How an artifact weapon grows')} tip={<Rules />} /></h2>
      <Tryout s={s} g={g} v={v} kind={kind} form={form} />
      <Forms kind={kind} has={a?.form ?? 0} at={form} onPick={setSeen} />
      {a && <div className="xp"><Level n={a.level} size={54} /><div><Bar kind="wave" value={a.into} max={a.need} label={tr('Level progress')} /><small>{num(a.into)}/{num(a.need)} {tr('XP')}</small></div></div>}
      {!a && <p className="quote">{w.line}</p>}</section>
    {a ? <Tree g={g} a={a} onSwap={() => setSheet('swap')} s={s} />
      : <section className="craft choice"><Three list={ARTIFACTS} at={pick} onPick={k => { setPick(k); setSeen(null) }} />
        <div className="panel about"><Move kind={kind} /><ul>{w.branches.map((b, i) => <li key={b}><ItemIcon id={BRANCH_ICONS(kind)[i]} size={40} /><div><b>{b}</b><small>{TREE[kind].filter(t => t.branch === i && t.kind === 'great').map(t => t.name).join(' · ')}</small></div></li>)}</ul></div>
        <PixelButton main spark onClick={() => setSheet('take')}>{tr('Take it up')}</PixelButton></section>}
    {sheet === 'take' && <Sheet title={w.name} onClose={() => setSheet(null)} foot={<div className="game"><PixelButton main onClick={yours}>{tr('Take it up')}</PixelButton></div>}>
      <div className="game naming"><ItemIcon id={art(kind, LAST)} size={150} /></div><Gives list={[{ art: <ItemIcon id={art(kind, 1)} size={46} />, big: tr('Only one'), small: tr('you can carry one artifact weapon') }, { art: <ItemIcon id="pause" size={46} />, big: tr('1 streak pause'), small: tr('switches to another one later and keeps the level') }]} /></Sheet>}
    {sheet === 'swap' && a && <Swap g={g} a={a} onClose={done => { setSheet(null); if (done) { setSeen(null); party(); sfx('legend') } }} />}
  </>
}

/** Another one for a streak pause. What it has learned from habits stays. */
function Swap({ g, a, onClose }: { g: Game; a: ArtView; onClose: (done: boolean) => void }) {
  const list = ARTIFACTS.filter(x => x.id !== a.kind), [to, setTo] = useState<ArtKind>(list[0].id), n = tokensOf(g, 'pause')
  return <Sheet title={tr('Change your weapon')} onClose={() => onClose(false)} foot={<div className="game"><PixelButton main disabled={!n} onClick={() => { play(y => swap(y, to, Date.now())); toast(ARTIFACT[to].name); onClose(true) }}><ItemIcon id="pause" size={30} />{tr('Spend 1 pause')}</PixelButton></div>}>
    <div className="game swapping"><Three list={list} at={to} onPick={setTo} /><Move kind={to} /></div>
    <Gives list={[{ art: <Level n={a.level} size={46} />, big: tr('Its level stays') }, { art: <ItemIcon id="art-crown" size={46} />, big: tr('All points are free again') }]} /></Sheet>
}

/** Its own tree: three branches that each end in a great talent, and the crown below them. What a talent does stands beside it. */
function Tree({ s, g, a, onSwap }: { s: State; g: Game; a: ArtView; onSwap: () => void }) {
  const all = TREE[a.kind], first = all.find(t => canImbue(g, t.id, a.level)) ?? all[0], [id, setId] = useState(first.id), t = all.find(x => x.id === id) ?? first, n = points(g, t.id), can = canImbue(g, t.id, a.level), panel = useRef<HTMLDivElement>(null), branch = (b: number) => b < 3 ? a.weapon.branches[b] : a.weapon.name
  const name = (x: ArtTalent) => x.name || branch(x.branch), crown = all[all.length - 1], full = (x: ArtTalent) => points(g, x.id) >= x.max
  const node = (x: ArtTalent) => { const r = points(g, x.id); return <button key={x.id} className={`${x.kind}${r ? ' has' : ''}${canImbue(g, x.id, a.level) ? ' can' : ''}${full(x) ? ' full' : ''}${opened(g, x) ? '' : ' shut'}`} aria-pressed={x.id === t.id} onClick={() => setId(x.id)} aria-label={`${name(x)}, ${x.says(x.each * Math.max(1, r))}, ${tr('{n} of {max}', { n: r, max: x.max })}`}><ItemIcon id={x.icon} size={x.kind === 'small' ? 38 : x.kind === 'great' ? 54 : 72} />{x.max > 1 && <i aria-hidden>{r}/{x.max}</i>}</button> }
  return <section className="craft arttree"><h2><ItemIcon id="art-crown" size={28} /><span>{tr('Its own tree')}</span>{a.left > 0 && <small>{tr('{n} point to spend|{n} points to spend', { n: a.left })}</small>}</h2>
    <div className="limbs">{[0, 1, 2].map(b => <div key={b} className={all.filter(x => x.branch === b).every(full) ? 'whole' : ''}><h3><ItemIcon id={BRANCH_ICONS(a.kind)[b]} size={28} />{branch(b)}</h3>{all.filter(x => x.branch === b).map(node)}</div>)}<div className="peak">{node(crown)}</div></div>
    <div className="panel lab talent" ref={panel}><header><ItemIcon id={t.icon} size={48} /><div><b>{name(t)}</b><small>{tr('{n} of {max}', { n, max: t.max })}</small></div><PixelButton main spark disabled={!can} onClick={() => { play(y => imbue(y, t.id, a.level)); punch(panel.current, 1.03); if (t.kind !== 'small') { party(); sfx(t.kind === 'crown' ? 'legend' : 'found-3') } }}>{tr('Learn')}</PixelButton></header>
      {n > 0 && <p>{t.says(t.each * n)}</p>}{n < t.max && <p className="green">{n ? tr('Next: {what}', { what: t.says(t.each * (n + 1)) }) : t.says(t.each)}</p>}{!opened(g, t) && <p className="dim">{t.kind === 'crown' ? tr('Opens when all three branches are full') : tr('Opens when the one above is full')}</p>}</div>
    <div className="prow">{a.left > 1 && <PixelButton spark onClick={() => play(y => imbueAll(y, a.level))}>{tr('Spend all for me')}</PixelButton>}{a.spent > 0 && <PixelButton onClick={() => play(unbind)}>{tr('Reset, free')}</PixelButton>}
      {tokensOf(g, 'pause') ? <PixelButton onClick={onSwap}><ItemIcon id="pause" size={26} />{tr('Change your weapon')}</PixelButton> : <Hint className="pbtn locked" say={tr('Change your weapon')} title={tr('Switching costs a streak pause')} tip={<NextPause s={s} plain />}><ItemIcon id="lock" size={26} />{tr('Change your weapon')}</Hint>}</div></section>
}
/** Above what is worn in its stance, on the page Gear. */
export const LiesOver = ({ v, onOpen }: { v: View; onOpen?: () => void }) => { const a = v.artifact; return a && <button className="liesover" style={{ ['--r' as string]: GLEAM } as CSSProperties} onClick={onOpen} disabled={!onOpen}><ItemIcon id={art(a.kind, a.form)} size={60} /><span><b>{a.weapon.name}</b><small className="signs"><Level n={a.level} size={28} />{tr('Artifact weapon')}</small></span><em>{tr('Worn')}</em></button> }
/** Its colour, above legendary. */
export const GLEAM = '#fff0b0'
