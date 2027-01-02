import { scenery } from '../../components/World'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, isStill } from '../../components/juice'
import { HabitIcon, onBack } from '../../components/ui'
import { gather } from '../rules/layers'
import { collarBy } from '../rules/jewels'
import { evolve, feed, feedUp, goalOf, lookOfPet, meet, type PetId, petOf, type PetView, walkWith, worthOf } from '../rules/pets'
import { FORMS, HOME } from '../rules/evolve'
import { REALMS } from '../rules/items'
import { SPOILS } from '../rules/spoils'
import { streaksOf } from '../rules/signals'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import type { Pal } from '../art/index.js'
import { Bar, ItemIcon, PixelButton, realmStill } from './bits'
import { Level } from './Signs'
import { GATHER, Summon } from './summon'
import { SetGem, Sockets } from './Jewels'
import { play, useArt } from './useGame'
import { num, pct, tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './pets.css'
import { boxOf, fine, isDesk } from '../../lib/desk'

/** How much wider than the pet its canvas is. */
const ROOM = 1.5, P = TUNING.pets, facts = (g: Game) => gather(g, today())
/** A pet nobody has found yet: its shadow when it says what it wants, nothing but a mark when it is a secret. */
const Face = ({ p, size, joy, calm }: { p: PetView; size: number; joy?: number; calm?: boolean }) => p.found ? <Alive key={p.form} id={lookOfPet(p.pet.id, p.form)} size={size} joy={joy} calm={calm} /> : !p.pet.secret ? <ItemIcon id={`pet-${p.pet.id}`} size={size} hidden /> : <span className="unknown" style={{ width: size, height: size, fontSize: size * .6 }} aria-hidden>?</span>

/** What each small pet on the page costs to draw, in milliseconds. Together they may take a third of the page's time, so a slow phone still scrolls. */
const COSTS = new Map<object, number>(), rest = () => { let sum = 0; for (const c of COSTS.values()) sum += c; return sum * 3 }
/** A pet that was found, alive: it breathes, blinks, sniffs about, and now and then it cannot hold still. A tap or a treat (joy) sets it off.
 *  The canvas is larger than the room it takes, so there is space to jump. With less motion it only stands there. */
function Alive({ id, size: wide = '100%' as number | string, joy = 0, calm }: { id: string; size?: number | string; joy?: number; calm?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), pal = useRef<Pal | null>(null), was = useRef(joy), art = useArt()
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const p = new art.Pal(id, { calm }), still = isStill(), beat = calm ? 45 : 30; let over = false, cost = 0, frame = 0, last = 0, seen = false
    // On a device that finds the drawing hard work, it is shown less often instead of holding up the page.
    const paint = () => p.draw(c, ROOM * 100)
    const size = new ResizeObserver(() => { const n = Math.round(c.clientWidth * Math.min(2.5, fine())); if (over || !n || c.width === n) return; c.width = c.height = n; paint() })
    const tick = (t: number) => { frame = requestAnimationFrame(tick); if (!seen || document.hidden || t - last < Math.max(beat, cost * 7, calm ? rest() : 0)) return; p.step(Math.min(.15, (t - last) / 1000)); last = t; const a = performance.now(); paint(); cost += (Math.min(40, performance.now() - a) - cost) * .1; if (calm) COSTS.set(p, cost) }
    const sight = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; if (!seen) COSTS.delete(p) })
    p.ready().then(() => { if (over) return; pal.current = p; size.observe(c); if (!still) { sight.observe(c); frame = requestAnimationFrame(tick) } }, e => console.warn(e))
    return () => { over = true; COSTS.delete(p); pal.current = null; cancelAnimationFrame(frame); size.disconnect(); sight.disconnect(); p.dispose(); c.width = c.height = 0 }
  }, [art, id, calm])
  useEffect(() => { if (joy !== was.current) pal.current?.cheer(); was.current = joy }, [joy])
  return <span className="item alive" style={{ width: wide, height: wide }} onClick={calm ? undefined : () => pal.current?.cheer()} aria-hidden><canvas ref={ref} style={{ inset: `${(1 - ROOM) * 50}%`, width: `${ROOM * 100}%`, height: `${ROOM * 100}%` }} /></span>
}
/** Its form as stones: one, two or three of them lit. */
const Form = ({ form }: { form: number }) => <span className="stages" role="img" aria-label={tr('Form {n} of {max}', { n: form + 1, max: FORMS + 1 })}>{Array.from({ length: FORMS + 1 }, (_, i) => <i key={i} className={i <= form ? 'on' : ''} />)}</span>
/** The colour of the place each of them stands out from, and its shade: the same as on the page (pets.css). */
const PLACE: Record<PetId, [string, string]> = { raven: ['#8f6026', '#332107'], boar: ['#40618c', '#16243a'], tortoise: ['#8f4d38', '#35180f'], mimic: ['#2f6e6c', '#0c292c'], mole: ['#80434d', '#2e141c'], phoenix: ['#484e92', '#171a3a'] }
/** A moment that belongs to one pet alone, over the whole screen, so nothing of the page is seen beside it: light gathers on the ground, and then it is there.
 *  was: what it looked like before, which shakes in the light. With less motion it is there at once. */
function Moment({ p, title, look, was, size, rank, onDone, foot, children }: { p: PetView; title: string; look: string; was?: string; size: number; rank: number; onDone: () => void; foot: ReactNode; children: (out: boolean) => ReactNode }) {
  const [still] = useState(isStill), [there, setThere] = useState(still), art = useArt(), box = useRef<HTMLDialogElement>(null), spot = useRef<HTMLDivElement>(null), far = useRef<HTMLCanvasElement>(null), back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null), scene = useRef<Summon | null>(null), close = useRef(onDone); close.current = onDone
  useLayoutEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return onBack(() => close.current()) }, [])
  useEffect(() => {
    if (!art) return
    const d = box.current!, el = spot.current!, { foot, light, hues } = art.traits(look), [own, deep] = PLACE[p.pet.id], s = scene.current = new Summon(far.current!, back.current!, front.current!, { own, deep, light, hues }, rank, realmStill(HOME[p.pet.id]), still, art && isDesk() ? scenery(art, HOME[p.pet.id]) : undefined)
    const fit = () => { const b = boxOf(el), o = boxOf(d); s.place(d.clientWidth, d.clientHeight, b.left - o.left + b.width / 2, b.top - o.top + b.height * (foot - .015), b.width) }
    const watch = new ResizeObserver(fit); watch.observe(d); watch.observe(el); fit(); sfx(still ? 'legend' : 'forge'); if (still) s.arrive()
    // Its picture is fetched while the light gathers, so it is there when the light bursts.
    if (!still) art.drawItem(document.createElement('canvas'), `pet-${look}`).catch(() => {})
    const h = still ? 0 : setTimeout(() => { setThere(true); s.arrive(); sfx('legend') }, GATHER)
    return () => { clearTimeout(h); watch.disconnect(); s.stop(); scene.current = null }
  }, [art])
  return <dialog ref={box} className={`game moment of-${p.pet.id}${was ? ' rising' : ''}${there ? ' out' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); onDone() }}>
    <canvas ref={far} aria-hidden /><canvas ref={back} aria-hidden />
    <div className="in"><header><h2>{title}</h2><button className="icon-btn" onClick={onDone} aria-label={tr('Close')}><X size={22} /></button></header>
      <div className="stand"><div className="perch" ref={spot} style={{ ['--size' as string]: `${size}px` }}>{there ? <Alive key="new" id={look} joy={rank} /> : was && <span className="was"><ItemIcon id={`pet-${was}`} size={size} /></span>}</div></div>
      <div className="tell">{children(there)}</div><footer className="prow">{foot}</footer></div>
    <canvas ref={front} aria-hidden />
  </dialog>
}
/** The first look at a new pet: who it is, what it did it for, and whether it walks along. */
const Meeting = ({ p, onDone }: { p: PetView; onDone: () => void }) => <Moment p={p} title={tr('A new pet')} look={p.pet.id} size={250} rank={0} onDone={onDone} foot={<><PixelButton onClick={onDone}>{tr('Later')}</PixelButton><PixelButton main onClick={() => { play(g => walkWith(g, p.pet.id)); onDone() }}>{tr('Walk with me')}</PixelButton></>}>
  {() => <><h3>{p.pet.name}</h3><p className="kind">{p.pet.kind}</p><p>{p.pet.line}</p><p className="deed">✓ {p.pet.goal}</p></>}</Moment>
/** The moment it takes on its next form: the old one shakes in the light, and the new one steps out of it. */
const Rising = ({ p, helps, onDone }: { p: PetView; helps: string; onDone: () => void }) => <Moment p={p} title={tr('A greater form')} look={lookOfPet(p.pet.id, p.form)} was={lookOfPet(p.pet.id, p.form - 1)} size={250 + p.form * 12} rank={p.form} onDone={onDone} foot={<PixelButton main onClick={onDone}>{tr('Carry on')}</PixelButton>}>
  {out => <><h3>{p.pet.name}</h3><Form form={out ? p.form : p.form - 1} /><p className="deed">{helps}</p></>}</Moment>
/** What the next form asks for: a level and spoils, with what is there already. */
const Wants = ({ p, onGo }: { p: PetView; onGo: () => void }) => { const x = p.next; if (!x) return null; const ready = p.level >= x.level
  return <div className="wants"><Hint className="to" say={tr('What its next form asks for')} title={tr('A greater form')} tip={<Gives list={[{ art: <Level n={x.level} size={46} />, big: tr('Level {n}', { n: x.level }) }, ...x.cost.map(c => ({ art: <ItemIcon id={SPOILS[c.realm].id} size={46} />, big: `${num(c.has)}/${num(c.n)}`, small: tr('{what}, from {realm}', { what: SPOILS[c.realm].name, realm: REALMS[c.realm].name }) })), { art: <ItemIcon id="layer-pets" size={46} />, big: `+${pct(P.help[x.form] / P.help[x.form - 1] - 1)}`, small: tr('stronger bonus from this pet') }]} />}><ItemIcon id={`pet-${lookOfPet(p.pet.id, x.form)}`} size={62} hidden /><span className={ready ? 'ok' : ''}><Level n={x.level} size={32} />{ready && ' ✓'}</span>{x.cost.map(c => <span key={c.realm} className={c.has >= c.n ? 'ok' : ''}><ItemIcon id={SPOILS[c.realm].id} size={32} />{num(Math.min(c.has, c.n))}/{num(c.n)}</span>)}</Hint>{x.can && <PixelButton main spark onClick={onGo}>{tr('Evolve')}</PixelButton>}</div> }
/** All pets, one of them up close. */
export function Pets({ s, g, v }: { s: State; g: Game; v: View }) {
  const [pick, setPick] = useState<PetId | null>(null), [joy, setJoy] = useState(0), [rose, setRose] = useState<PetId | null>(null), near = v.pets.find(p => !p.found && !p.pet.secret), id = pick ?? v.pal?.id ?? near?.pet.id ?? 'boar', p = v.pets.find(x => x.pet.id === id)!, { pet } = p, fresh = v.pets.find(x => x.fresh), moment = !!(fresh || rose)
  const streaks = () => streaksOf(s), goal = (x: PetView) => goalOf(facts(g), x.pet.id, streaks), at = p.found || pet.secret ? null : goal(p), found = v.pets.filter(x => x.found).length, can = p.found && !p.full && !p.wait && v.treats > 0
  /** Counts what a level is worth to him now, or would be at another one. */
  const worth = (level: number) => pet.effect(worthOf(level, p.beside, p.jewels, p.form))
  const give = (all: boolean) => { const was = petOf(facts(g), id).level; play(x => (all ? feedUp : feed)(facts(x), id)); setJoy(n => n + 1); const e = document.querySelector('.pet .den'); if (petOf(facts(s.game), id).level > was) sfx('levelup'); burst(e, { n: 12, reach: 70 }) }
  return <>
    <section className={`panel pet${p.found ? ` of-${id}` : ''}`}>
      <div className="den" key={id}>{!moment && <Face p={p} size={p.found ? 196 + p.form * 10 : 168} joy={joy} />}</div>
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
    {found > 0 && <div className="cap treats"><ItemIcon id="treat" size={28} /><b>{tr('{n} treat|{n} treats', { n: v.treats })}</b><Ask say={tr('Where treats come from')} title={tr('Treats')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={44} />, big: tr('Full day'), small: tr('brings {n} treat|brings {n} treats', { n: Math.round(TUNING.fullDay / P.effort) }) }, { art: <ItemIcon id="treat" size={46} />, big: tr('Feed a pet'), small: tr('treats help it level up') }, { art: <ItemIcon id="layer-pets" size={46} />, big: tr('Every pet helps'), small: tr('the one beside you counts double') }]} />} /></div>}
    <ul className="pets">{v.pets.map(x => { const a = x.found || x.pet.secret ? null : goal(x), name = x.found || !x.pet.secret ? x.pet.name : tr('Secret pet'); return <li key={x.pet.id}><button className={(x.found ? `has of-${x.pet.id}` : '') + (x.beside ? ' beside' : '')} aria-pressed={x.pet.id === id} onClick={() => { setPick(x.pet.id); scrollTo({ top: 0, behavior: isStill() ? 'auto' : 'smooth' }) }}><Face p={x} size={72} calm /><b>{name}</b>{x.found ? <span className="signs"><Level n={x.level} />{x.next?.can && <em>{tr('Evolve')}</em>}</span> : a ? <small>{num(a.n)}/{num(a.of)}</small> : <small>{tr('Riddle')}</small>}</button></li> })}</ul>
    {rose && <Rising p={v.pets.find(x => x.pet.id === rose)!} helps={worth(p.level)} onDone={() => setRose(null)} />}
    {fresh && !rose && <Meeting key={fresh.pet.id} p={fresh} onDone={() => { setPick(fresh.pet.id); play(x => meet(x, fresh.pet.id)) }} />}
  </>
}
