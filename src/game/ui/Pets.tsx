import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, Glory, isStill, party } from '../../components/juice'
import { HabitIcon, Sheet } from '../../components/ui'
import { gather } from '../rules/layers'
import { collarBy } from '../rules/jewels'
import { evolve, feed, feedUp, goalOf, lookOfPet, meet, type PetId, petOf, type PetView, walkWith, worthOf } from '../rules/pets'
import { FORMS } from '../rules/evolve'
import { REALMS } from '../rules/items'
import { SPOILS } from '../rules/spoils'
import { streaksOf } from '../rules/signals'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import type { Pal } from '../art/index.js'
import { Bar, ItemIcon, PixelButton, tint } from './bits'
import { Level } from './Signs'
import { SetGem, Sockets } from './Jewels'
import { play, useArt } from './useGame'
import { num, pct, tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './pets.css'

/** How much wider than the pet its canvas is. */
const ROOM = 1.5, P = TUNING.pets, facts = (g: Game) => gather(g, today())
/** A pet nobody has found yet: its shadow when it says what it wants, nothing but a mark when it is a secret. */
const Face = ({ p, size, joy, calm }: { p: PetView; size: number; joy?: number; calm?: boolean }) => p.found ? <Alive key={p.form} id={lookOfPet(p.pet.id, p.form)} size={size} joy={joy} calm={calm} /> : !p.pet.secret ? <ItemIcon id={`pet-${p.pet.id}`} size={size} hidden /> : <span className="unknown" style={{ width: size, height: size, fontSize: size * .6 }} aria-hidden>?</span>

/** What each small pet on the page costs to draw, in milliseconds. Together they may take a third of the page's time, so a slow phone still scrolls. */
const COSTS = new Map<object, number>(), rest = () => { let sum = 0; for (const c of COSTS.values()) sum += c; return sum * 3 }
/** A pet that was found, alive: it breathes, blinks, sniffs about, and now and then it cannot hold still. A tap or a treat (joy) sets it off.
 *  The canvas is larger than the room it takes, so there is space to jump. With less motion it only stands there. */
function Alive({ id, size, joy = 0, calm }: { id: string; size: number; joy?: number; calm?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), pal = useRef<Pal | null>(null), was = useRef(joy), art = useArt()
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const p = new art.Pal(id, { calm }), still = isStill(), beat = calm ? 45 : 30; let over = false, cost = 0, frame = 0, last = 0, seen = false
    // On a device that finds the drawing hard work, it is shown less often instead of holding up the page.
    const paint = () => p.draw(c, ROOM * 100)
    const size = new ResizeObserver(() => { const n = Math.round(c.clientWidth * Math.min(2.5, devicePixelRatio || 1)); if (over || !n || c.width === n) return; c.width = c.height = n; paint() })
    const tick = (t: number) => { frame = requestAnimationFrame(tick); if (!seen || document.hidden || t - last < Math.max(beat, cost * 7, calm ? rest() : 0)) return; p.step(Math.min(.15, (t - last) / 1000)); last = t; const a = performance.now(); paint(); cost += (Math.min(40, performance.now() - a) - cost) * .1; if (calm) COSTS.set(p, cost) }
    const sight = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; if (!seen) COSTS.delete(p) })
    p.ready().then(() => { if (over) return; pal.current = p; size.observe(c); if (!still) { sight.observe(c); frame = requestAnimationFrame(tick) } }, e => console.warn(e))
    return () => { over = true; COSTS.delete(p); pal.current = null; cancelAnimationFrame(frame); size.disconnect(); sight.disconnect(); p.dispose(); c.width = c.height = 0 }
  }, [art, id, calm])
  useEffect(() => { if (joy !== was.current) pal.current?.cheer(); was.current = joy }, [joy])
  return <span className="item alive" style={{ width: size, height: size }} onClick={calm ? undefined : () => pal.current?.cheer()} aria-hidden><canvas ref={ref} style={{ inset: `${(1 - ROOM) * 50}%`, width: `${ROOM * 100}%`, height: `${ROOM * 100}%` }} /></span>
}
/** The first look at a new pet: who it is, what it did it for, and whether it walks along. */
function Meeting({ p, onDone }: { p: PetView; onDone: () => void }) {
  const { pet } = p; useEffect(() => { party(); sfx('legend') }, [])
  return <Sheet title={tr('A new pet')} onClose={onDone} foot={<div className="prow game"><PixelButton onClick={onDone}>{tr('Later')}</PixelButton><PixelButton main onClick={() => { play(g => walkWith(g, pet.id)); onDone() }}>{tr('Walk with me')}</PixelButton></div>}>
    <div className={`game itemview meeting of-${pet.id}`}><div className="den"><Glory color="#ffc83c" level={3} /><Alive id={pet.id} size={190} /></div>
      <h3>{pet.name}</h3><p className="kind">{pet.kind}</p><p>{pet.line}</p><p className="deed">✓ {pet.goal}</p></div>
  </Sheet>
}
/** Its form as stones: one, two or three of them lit. */
const Form = ({ form }: { form: number }) => <span className="stages" role="img" aria-label={tr('Form {n} of {max}', { n: form + 1, max: FORMS + 1 })}>{Array.from({ length: FORMS + 1 }, (_, i) => <i key={i} className={i <= form ? 'on' : ''} />)}</span>
/** The moment it takes on its next form: the old one shakes in the light, and the new one steps out of it. With less motion it is there at once. */
function Rising({ p, helps, onDone }: { p: PetView; helps: string; onDone: () => void }) {
  const { pet, form } = p, [out, setOut] = useState(isStill)
  useEffect(() => { if (out) { party(); sfx('legend'); return } sfx('forge'); const t = setTimeout(() => setOut(true), 1500); return () => clearTimeout(t) }, [out])
  return <Sheet title={tr('A greater form')} onClose={onDone} foot={<div className="prow game"><PixelButton main onClick={onDone}>{tr('Carry on')}</PixelButton></div>}>
    <div className={`game itemview meeting rising of-${pet.id}${out ? ' out' : ''}`}><div className="den"><Glory color={form > 1 ? '#ffc83c' : '#c98aff'} level={form > 1 ? 4 : 3} />{out ? <Alive key="new" id={lookOfPet(pet.id, form)} size={200 + form * 16} joy={1} /> : <span className="was"><ItemIcon id={`pet-${lookOfPet(pet.id, form - 1)}`} size={190} /></span>}</div>
      <h3>{pet.name}</h3><Form form={out ? form : form - 1} /><p className="deed">{helps}</p></div>
  </Sheet>
}
/** What the next form asks for: a level and spoils, with what is there already. */
const Wants = ({ p, onGo }: { p: PetView; onGo: () => void }) => { const x = p.next; if (!x) return null; const ready = p.level >= x.level
  return <div className="wants"><Hint className="to" say={tr('What its next form asks for')} title={tr('A greater form')} tip={<Gives list={[{ art: <Level n={x.level} size={46} />, big: tr('Level {n}', { n: x.level }), small: tr('first it has to grow') }, ...x.cost.map(c => ({ art: <ItemIcon id={SPOILS[c.realm].id} size={46} />, big: `${num(c.has)}/${num(c.n)}`, small: tr('{what}, from {realm}', { what: SPOILS[c.realm].name, realm: REALMS[c.realm].name }) })), { art: <ItemIcon id="layer-pets" size={46} />, big: `+${pct(P.help[x.form] / P.help[x.form - 1] - 1)}`, small: tr('more help from it') }]} />}><ItemIcon id={`pet-${lookOfPet(p.pet.id, x.form)}`} size={62} hidden /><span className={ready ? 'ok' : ''}><Level n={x.level} size={32} />{ready && ' ✓'}</span>{x.cost.map(c => <span key={c.realm} className={c.has >= c.n ? 'ok' : ''}><ItemIcon id={SPOILS[c.realm].id} size={32} />{num(Math.min(c.has, c.n))}/{num(c.n)}</span>)}</Hint>{x.can && <PixelButton main spark onClick={onGo}>{tr('Evolve')}</PixelButton>}</div> }
/** All pets, one of them up close. */
export function Pets({ s, g, v }: { s: State; g: Game; v: View }) {
  const [pick, setPick] = useState<PetId | null>(null), [joy, setJoy] = useState(0), [rose, setRose] = useState<PetId | null>(null), art = useArt(), near = v.pets.find(p => !p.found && !p.pet.secret), id = pick ?? v.pal?.id ?? near?.pet.id ?? 'boar', p = v.pets.find(x => x.pet.id === id)!, { pet } = p, fresh = v.pets.find(x => x.fresh)
  const streaks = () => streaksOf(s), goal = (x: PetView) => goalOf(facts(g), x.pet.id, streaks), at = p.found || pet.secret ? null : goal(p), found = v.pets.filter(x => x.found).length, can = p.found && !p.full && !p.wait && v.treats > 0
  /** Counts what a level is worth to him now, or would be at another one. */
  const worth = (level: number) => pet.effect(worthOf(level, p.beside, p.jewels, p.form))
  const give = (all: boolean) => { const was = petOf(facts(g), id).level; play(x => (all ? feedUp : feed)(facts(x), id)); setJoy(n => n + 1); const e = document.querySelector('.pet .den'); if (petOf(facts(s.game), id).level > was) sfx('levelup'); burst(e, { n: 12, reach: 70 }) }
  return <>
    <section className={`panel pet${p.found ? ` of-${id}` : ''}`}>
      <div className="den" key={id}><Face p={p} size={p.found ? 196 + p.form * 10 : 168} joy={joy} /></div>
      <div className="who"><h3>{p.found || !pet.secret ? pet.name : tr('Secret pet')}</h3>{(p.found || !pet.secret) && <small className="signs">{pet.kind}{p.found && <><Level n={p.level} /><Form form={p.form} /></>}</small>}</div>
      {p.found ? <>
        <p className="line">{pet.line}</p>
        <div className="helps"><b>{worth(p.level)}</b>{!p.full && <small>{tr('Next: {what}', { what: worth(p.level + 1) })}</small>}</div>
        <div className="grow"><Bar kind="xp" value={p.into} max={p.need} label={tr('Growth')} /><small>{p.full ? tr('Fully grown') : p.wait ? tr('Goes on when you are level {n}', { n: p.wait }) : pet.loves}</small></div>
        <div className="prow">{can && <PixelButton main={p.beside} spark onClick={() => give(false)} label={tr('Give a treat')}><ItemIcon id="treat" size={26} />{tr('Feed')}</PixelButton>}{can && v.treats > 1 && <PixelButton spark onClick={() => give(true)}>{tr('Feed to level {n}', { n: p.level + 1 })}</PixelButton>}{p.beside ? <span className="along"><HabitIcon name="tab-today" size={22} />{tr('Walks with you, counts double')}</span> : <PixelButton main onClick={() => { play(x => walkWith(x, id)); sfx('equip') }}>{tr('Walk with me')}</PixelButton>}</div>
        <Wants p={p} onGo={() => { play(x => evolve(facts(x), id)); setRose(id) }} />
        <div className="collar"><Sockets what={`pet-${id}`} n={p.jewels} /><small className="bonus" role="img" aria-label={p.jewels ? tr('Gem collar: helps {p} more', { p: pct(collarBy(p.jewels) - 1) }) : tr('Each gem on its collar helps {p} more', { p: pct(collarBy(1) - 1) })}>+{pct(collarBy(p.jewels || 1) - 1)}<ItemIcon id="layer-pets" size={26} /></small><SetGem g={g} what={`pet-${id}`} name={pet.name} /></div>
      </> : pet.secret ? <p className="riddle">{pet.riddle}</p> : <>
        <p className="deed">{pet.goal}</p><div className="grow"><Bar kind="wave" value={at!.n} max={at!.of} label={pet.goal} /><small>{tr('{n} of {max}', { n: num(at!.n), max: num(at!.of) })}</small></div>
        <div className="helps"><small>{tr('{what} at level 1', { what: pet.effect(1) })}</small></div></>}
    </section>
    {found > 0 && <div className="cap treats"><ItemIcon id="treat" size={28} /><b>{tr('{n} treat|{n} treats', { n: v.treats })}</b><Ask say={tr('Where treats come from')} title={tr('Treats')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={44} />, big: tr('Full day'), small: tr('brings {n} treat|brings {n} treats', { n: Math.round(TUNING.fullDay / P.effort) }) }, { art: <ItemIcon id="treat" size={46} />, big: tr('Any pet'), small: tr('grows faster with treats') }, { art: <ItemIcon id="layer-pets" size={46} />, big: tr('Every pet'), small: tr('helps, the one beside you twice') }]} />} /></div>}
    <ul className="pets">{v.pets.map(x => { const a = x.found || x.pet.secret ? null : goal(x), name = x.found || !x.pet.secret ? x.pet.name : tr('Secret pet'); return <li key={x.pet.id}><button className={(x.found ? `has of-${x.pet.id}` : '') + (x.beside ? ' beside' : '')} aria-pressed={x.pet.id === id} onClick={() => { setPick(x.pet.id); scrollTo({ top: 0, behavior: isStill() ? 'auto' : 'smooth' }) }}><Face p={x} size={72} calm /><b>{name}</b>{x.found ? <span className="signs"><Level n={x.level} />{x.next?.can && <em>{tr('Evolve')}</em>}</span> : a ? <small>{num(a.n)}/{num(a.of)}</small> : <small>{tr('Riddle')}</small>}</button></li> })}</ul>
    {rose && <div style={tint(art, v.realm)}><Rising p={v.pets.find(x => x.pet.id === rose)!} helps={worth(p.level)} onDone={() => setRose(null)} /></div>}
    {fresh && !rose && <div style={tint(art, v.realm)}><Meeting key={fresh.pet.id} p={fresh} onDone={() => { setPick(fresh.pet.id); play(x => meet(x, fresh.pet.id)) }} /></div>}
  </>
}
