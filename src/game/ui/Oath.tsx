import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { burst, party, punch } from '../../components/juice'
import { HabitIcon, onBack, Sheet } from '../../components/ui'
import { useDesk } from '../../lib/desk'
import { isOpen } from '../rules/chapters'
import { gather } from '../rules/layers'
import { formAt, forgeOath, lookOf, NAMES, OATHS, oathOf, type OathKind, STEPS, swearTo } from '../rules/oath'
import { inCoins } from '../rules/coin'
import { STANCES } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Coin, ItemIcon, PixelButton, Portrait } from './bits'
import { play } from './useGame'
import { tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'

import './oath.css'

const O = TUNING.oath, art = (k: OathKind, form: number) => `oa-${k}-${form}`
const nameOf = (k: OathKind) => OATHS.find(o => o.id === k)!.name
const stanceOf = (k: OathKind) => STANCES.find(s => s.arm === OATHS.find(o => o.id === k)!.arm)!.id
const Rules = () => <Gives list={[{ art: <HabitIcon name="tab-today" size={46} />, big: tr('{n} full days', { n: O.days }), small: tr('for each of six steps') }, { art: <ItemIcon id="layer-mine" size={46} />, big: tr('A deed'), small: tr('a different one every time') }, { art: <ItemIcon id={art('blade', 3)} size={46} />, big: tr('It grows'), small: tr('in your hand, for all to see') }]} />

/** The three shapes, the ones to come in the dark. */
const Shapes = ({ kind, form }: { kind: OathKind; form: number }) => <div className="shapes" aria-hidden>{[1, 2, 3].map(n => <span key={n} className={n <= form ? 'on' : ''}><ItemIcon id={art(kind, n)} size={n === 3 ? 92 : 78} /></span>)}</div>

export function OathPage({ s, g, v, go }: { s: State; g: Game; v: View; go: (id: string) => void }) {
  const desk = useDesk(), o = g.oath!, f = gather(g, today()), now = oathOf(f, v.rate), left = OATHS.filter(k => !o.done[k.id]), [pick, setPick] = useState<OathKind>(left[0]?.id ?? 'blade'), kind = now?.kind ?? (o.done[pick] ? left[0]?.id : pick), [naming, setNaming] = useState(false), [born, setBorn] = useState<{ kind: OathKind; name: string } | null>(null), panel = useRef<HTMLDivElement>(null)
  useEffect(() => { soon('forge', 'found-3', 'legend') }, [])
  const forge = () => { if (now?.last) return setNaming(true); const before = formAt(o.step); play(y => forgeOath(gather(y, today()), v.rate, Date.now())); punch(panel.current); if (formAt(o.step + 1) > before) { party(); sfx('found-3') } }
  const named = (n: number) => { const k = now!.kind; play(y => forgeOath(gather(y, today()), v.rate, Date.now(), n)); setNaming(false); setBorn({ kind: k, name: NAMES[n] }) }
  const done = OATHS.filter(k => o.done[k.id]), seen = done.length > 0 || !!now && formAt(o.step) > 0
  return <>
    {kind && <section className="craft smithy"><h2><ItemIcon id={art(kind, 3)} size={28} /><span>{now ? nameOf(kind) : tr('Choose your weapon')}</span><Ask say={tr('How an Oath Weapon is made')} title={tr('One weapon, forged by your habits')} tip={<Rules />} /></h2>
      {now ? <Portrait className="big-hero" worn={lookOf({ ...g, oath: { ...o, hide: undefined, done: {} } })} stance={stanceOf(kind)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} />
        : <div className="pick3" role="radiogroup" aria-label={tr('Choose your weapon')}>{left.map(k => <button key={k.id} role="radio" aria-checked={k.id === kind} onClick={() => setPick(k.id)}><ItemIcon id={art(k.id, 3)} size={96} /><b>{k.name}</b></button>)}</div>}
      <Shapes kind={kind} form={now ? formAt(o.step) : 0} /></section>}
    {kind && <section className="craft anvil">{now ? <>
      <ol className="six">{STEPS.map((x, i) => <li key={x.id} className={i < now.step ? 'done' : i === now.step ? 'now' : ''} aria-current={i === now.step ? 'step' : undefined}><i>{i < now.step ? <Check size={22} strokeWidth={4} aria-hidden /> : <ItemIcon id={x.icon} size={30} />}</i><small>{x.name}</small></li>)}</ol>
      <div className="order step" ref={panel}>
        <ul>
          <li className={now.days >= O.days ? 'ok' : ''}><HabitIcon name="tab-today" size={40} /><div><b>{tr('{n} full days', { n: O.days })}</b><span className="steps10 teal" role="img" aria-label={tr('{n} of {max}', { n: now.days, max: O.days })}>{Array.from({ length: O.days }, (_, i) => <i key={i} className={i < now.days ? 'on' : ''} />)}</span></div></li>
          <li className={now.met ? 'ok' : ''}><ItemIcon id={now.now.icon} size={40} /><div><b>{now.now.deed}</b></div>{now.met ? <Check className="met" size={26} strokeWidth={4} role="img" aria-label={tr('Done@deed')} /> : isOpen(g, now.now.needs) && <button className="pbtn go" onClick={() => go(now.now.to)}>{tr('Go@there')}</button>}</li>
          <li className={g.gold >= now.gold ? 'ok' : ''}><Coin size={34} /><div><b>{inCoins(now.gold)}</b></div>{g.gold >= now.gold && <Check className="met" size={26} strokeWidth={4} role="img" aria-label={tr('Done@deed')} />}</li>
        </ul>
        <PixelButton main spark disabled={!now.can} onClick={forge}>{now.last ? tr('Wake it') : tr('Forge@oath')}</PixelButton>
      </div></>
      : <div className="order step">{desk && <Portrait className="big-hero" worn={{ ...g.worn, oath: `${kind}-3` }} stance={stanceOf(kind)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} />}<PixelButton main spark onClick={() => { play(y => swearTo(gather(y, today()), kind, Date.now())); party() }}>{tr('Swear the oath')}</PixelButton></div>}</section>}
    {seen && <section className="craft rack">{done.length > 0 && <><h2><ItemIcon id="ne-oath" size={28} /><span>{tr('Oath Weapons')}</span><small>{done.length}/{OATHS.length}</small></h2>
      <ol>{done.map(k => <li key={k.id}><ItemIcon id={art(k.id, 3)} size={96} /><b>{NAMES[o.done[k.id]!.name]}</b></li>)}</ol></>}
      <label className="check"><input type="checkbox" checked={!o.hide} onChange={e => { const on = e.target.checked; play(y => y.oath ? { ...y, oath: { ...y.oath, hide: on ? undefined : 1 } } : y) }} />{tr('Show it in your hands')}</label></section>}
    {naming && now && <Naming kind={now.kind} onClose={() => setNaming(false)} onName={named} />}
    {born && <Born s={s} g={g} v={v} kind={born.kind} name={born.name} onClose={() => setBorn(null)} />}
  </>
}

/** The last step gives it a name, out of a list, so it can be shown to everyone in their own language. */
function Naming({ kind, onClose, onName }: { kind: OathKind; onClose: () => void; onName: (n: number) => void }) {
  const [at, setAt] = useState(0)
  return <Sheet title={tr('Name it')} onClose={onClose} foot={<PixelButton main spark onClick={() => onName(at)}>{tr('Wake it')}</PixelButton>}>
    <div className="game naming"><ItemIcon id={art(kind, 3)} size={150} /><div className="names" role="radiogroup" aria-label={tr('Name it')}>{NAMES.map((n, i) => <button key={n} role="radio" aria-checked={i === at} onClick={() => setAt(i)}>{n}</button>)}</div></div>
  </Sheet>
}
/** It wakes: the hero with it, over the whole screen. */
function Born({ s, g, v, kind, name, onClose }: { s: State; g: Game; v: View; kind: OathKind; name: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), close = useRef(onClose); close.current = onClose
  useEffect(() => { const d = box.current!; d.showModal(); sfx('legend'); party(); const h = setTimeout(() => burst(d.querySelector('canvas'), { n: 26, reach: 150 }), 350); const off = onBack(() => close.current()); return () => { clearTimeout(h); off(); d.close() } }, [])
  return <dialog ref={box} className="game delve born" onCancel={e => { e.preventDefault(); onClose() }}><div className="in">
    <button className="icon-btn" aria-label={tr('Close')} onClick={onClose}><X /></button>
    <Portrait className="big-hero" worn={{ ...g.worn, oath: `${kind}-3` }} stance={stanceOf(kind)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} cheer={1} />
    <h2>{name}</h2><p>{nameOf(kind)}</p>
    <PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton></div></dialog>
}
