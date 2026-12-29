import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { burst, Glory, isStill, party } from '../../components/juice'
import { HabitIcon, Sheet } from '../../components/ui'
import { gather } from '../rules/layers'
import { collarBy } from '../rules/jewels'
import { feed, feedUp, goalOf, meet, type PetId, petOf, type PetView, walkWith, worthOf } from '../rules/pets'
import { streaksOf } from '../rules/signals'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, tint } from './bits'
import { Level } from './Signs'
import { SetGem, Sockets } from './Jewels'
import { play, useArt } from './useGame'
import { num, pct, tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './pets.css'

const P = TUNING.pets, facts = (g: Game) => gather(g, today())
/** A pet nobody has found yet: its shadow when it says what it wants, nothing but a mark when it is a secret. */
const Face = ({ p, size }: { p: PetView; size: number }) => p.found || !p.pet.secret ? <ItemIcon id={`pet-${p.pet.id}`} size={size} hidden={!p.found} /> : <span className="unknown" style={{ width: size, height: size, fontSize: size * .6 }} aria-hidden>?</span>

/** The first look at a new pet: who it is, what it did it for, and whether it walks along. */
function Meeting({ p, onDone }: { p: PetView; onDone: () => void }) {
  const { pet } = p; useEffect(() => { party(); sfx('legend') }, [])
  return <Sheet title={tr('A new pet')} onClose={onDone} foot={<div className="prow game"><PixelButton onClick={onDone}>{tr('Later')}</PixelButton><PixelButton main onClick={() => { play(g => walkWith(g, pet.id)); onDone() }}>{tr('Walk with me')}</PixelButton></div>}>
    <div className="game itemview meeting"><div className="den"><Glory color="#ffc83c" level={3} /><ItemIcon id={`pet-${pet.id}`} size={190} /></div>
      <h3>{pet.name}</h3><p className="kind">{pet.kind}</p><p>{pet.line}</p><p className="deed">✓ {pet.goal}</p></div>
  </Sheet>
}
/** All pets, one of them up close. */
export function Pets({ s, g, v }: { s: State; g: Game; v: View }) {
  const [pick, setPick] = useState<PetId | null>(null), art = useArt(), near = v.pets.find(p => !p.found && !p.pet.secret), id = pick ?? v.pal?.id ?? near?.pet.id ?? 'boar', p = v.pets.find(x => x.pet.id === id)!, { pet } = p, fresh = v.pets.find(x => x.fresh)
  const streaks = () => streaksOf(s), goal = (x: PetView) => goalOf(facts(g), x.pet.id, streaks), at = p.found || pet.secret ? null : goal(p), found = v.pets.filter(x => x.found).length, can = p.found && !p.full && !p.wait && v.treats > 0
  /** Counts what a level is worth to him now, or would be at another one. */
  const worth = (level: number) => pet.effect(worthOf(level, p.beside, p.jewels))
  const give = (all: boolean) => { const was = petOf(facts(g), id).level; play(x => (all ? feedUp : feed)(facts(x), id)); const e = document.querySelector('.pet .den'); if (petOf(facts(s.game), id).level > was) sfx('levelup'); burst(e, { n: 12, reach: 70 }) }
  return <>
    <section className="panel pet">
      <div className="den" key={id}>{p.found && <i className="ground" />}<Face p={p} size={168} /></div>
      <div className="who"><h3>{p.found || !pet.secret ? pet.name : tr('Secret pet')}</h3>{(p.found || !pet.secret) && <small className="signs">{pet.kind}{p.found && <Level n={p.level} />}</small>}</div>
      {p.found ? <>
        <p className="line">{pet.line}</p>
        <div className="helps"><b>{worth(p.level)}</b>{!p.full && <small>{tr('Next: {what}', { what: worth(p.level + 1) })}</small>}</div>
        <div className="grow"><Bar kind="xp" value={p.into} max={p.need} label={tr('Growth')} /><small>{p.full ? tr('Fully grown') : p.wait ? tr('Goes on when you are level {n}', { n: p.wait }) : pet.loves}</small></div>
        <div className="prow">{can && <PixelButton main={p.beside} spark onClick={() => give(false)} label={tr('Give a treat')}><ItemIcon id="treat" size={26} />{tr('Feed')}</PixelButton>}{can && v.treats > 1 && <PixelButton spark onClick={() => give(true)}>{tr('Feed to level {n}', { n: p.level + 1 })}</PixelButton>}{p.beside ? <span className="along"><HabitIcon name="tab-today" size={22} />{tr('Walks with you, counts double')}</span> : <PixelButton main onClick={() => { play(x => walkWith(x, id)); sfx('equip') }}>{tr('Walk with me')}</PixelButton>}</div>
        <div className="collar"><Sockets what={`pet-${id}`} n={p.jewels} /><small className="bonus" role="img" aria-label={p.jewels ? tr('Gem collar: helps {p} more', { p: pct(collarBy(p.jewels) - 1) }) : tr('Each gem on its collar helps {p} more', { p: pct(collarBy(1) - 1) })}>+{pct(collarBy(p.jewels || 1) - 1)}<ItemIcon id="layer-pets" size={26} /></small><SetGem g={g} what={`pet-${id}`} name={pet.name} /></div>
      </> : pet.secret ? <p className="riddle">{pet.riddle}</p> : <>
        <p className="deed">{pet.goal}</p><div className="grow"><Bar kind="wave" value={at!.n} max={at!.of} label={pet.goal} /><small>{tr('{n} of {max}', { n: num(at!.n), max: num(at!.of) })}</small></div>
        <div className="helps"><small>{tr('{what} at level 1', { what: pet.effect(1) })}</small></div></>}
    </section>
    {found > 0 && <p className="cap treats"><ItemIcon id="treat" size={28} /><b>{tr('{n} treat|{n} treats', { n: v.treats })}</b><Ask say={tr('Where treats come from')} title={tr('Treats')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={44} />, big: tr('Full day'), small: tr('brings {n} treat|brings {n} treats', { n: Math.round(TUNING.fullDay / P.effort) }) }, { art: <ItemIcon id="treat" size={46} />, big: tr('Any pet'), small: tr('grows faster with treats') }, { art: <ItemIcon id="layer-pets" size={46} />, big: tr('Every pet'), small: tr('helps, the one beside you twice') }]} />} /></p>}
    <ul className="pets">{v.pets.map(x => { const a = x.found || x.pet.secret ? null : goal(x), name = x.found || !x.pet.secret ? x.pet.name : tr('Secret pet'); return <li key={x.pet.id}><button className={(x.found ? 'has' : '') + (x.beside ? ' beside' : '')} aria-pressed={x.pet.id === id} onClick={() => { setPick(x.pet.id); scrollTo({ top: 0, behavior: isStill() ? 'auto' : 'smooth' }) }}><Face p={x} size={72} /><b>{name}</b>{x.found ? <Level n={x.level} /> : a ? <small>{num(a.n)}/{num(a.of)}</small> : <small>{tr('Riddle')}</small>}</button></li> })}</ul>
    {fresh && <div style={tint(art, v.realm)}><Meeting key={fresh.pet.id} p={fresh} onDone={() => { setPick(fresh.pet.id); play(x => meet(x, fresh.pet.id)) }} /></div>}
  </>
}
