import { useEffect, useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { Gives, Hint } from '../../components/Hint'
import { Back, onBack as backTo, Sheet, toast } from '../../components/ui'
import { today } from '../../lib/dates'
import { set } from '../../lib/store'
import { become, freeSwap, toldSwap, turn } from '../rules/game'
import { lead, tokensOf } from '../rules/purse'
import { STARTER } from '../rules/items'
import { bornAs, RACES, SIDES, raceOf, type RaceId, type Side } from '../rules/races'
import type { As } from '../rules/types'
import { TUNING } from '../rules/tuning'
import { Bar, ItemIcon, PixelButton, Portrait } from './bits'
import { Banner, Crest, Face } from './Nameplate'
import { play } from './useGame'
import { a, low, spell, tr } from '../../lib/words'

const one = (name: string) => a(low(name))

/** The two signs, drawn bold enough to read on a phone. */
const Sign = ({ as }: { as: As }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="square" aria-hidden>{as === 'm' ? <><circle cx="9.5" cy="14.500" r="5.500" /><path d="M14 10l6-6M14.500 3.500H20.500V9.500" /></> : <><circle cx="12" cy="8.500" r="5.500" /><path d="M12 14.500v7M8.500 18.500h7" /></>}</svg>
/** Man or woman. Only a look, so it can be changed at any time and costs nothing. */
export const Kin = ({ as, onAs, className = '' }: { as: As; onAs: (as: As) => void; className?: string }) => <div className={'kin ' + className} role="radiogroup" aria-label={tr('Male or female')}>{(['m', 'f'] as As[]).map(k => <button key={k} role="radio" aria-checked={as === k} aria-label={k === 'm' ? tr('Male') : tr('Female')} onClick={() => onAs(k)}><Sign as={k} /></button>)}</div>

/** Side and people, with the hero in the middle in what he wears now, or in what everyone starts with. */
function Maker({ s, race, as, onRace, onAs }: { s: State; race: RaceId; as: As; onRace: (r: RaceId) => void; onAs: (as: As) => void }) {
  const r = raceOf(race), side = r.side, worn = { ...(Object.keys(s.game.worn).length ? s.game.worn : STARTER), as }
  return <div className={'game maker ' + side}>
    <div className="sides" role="radiogroup" aria-label={tr('Side')}>{(Object.keys(SIDES) as Side[]).map(k => <button key={k} role="radio" aria-checked={side === k} className={k} onClick={() => { if (k !== side) onRace(RACES.find(x => x.side === k)!.id) }}><Crest side={k} size={48} /><span><b>{SIDES[k].name}</b><small>{SIDES[k].motto}</small></span></button>)}</div>
    <div className="folk" role="radiogroup" aria-label={tr('People')}>{RACES.filter(x => x.side === side).map(x => <button key={x.id} role="radio" aria-checked={race === x.id} onClick={() => onRace(x.id)}><Face race={x.id} as={as} size={54} /><b>{x.name}</b></button>)}</div>
    <div className="who"><Banner side={side} className="left" /><Banner side={side} className="right" /><Portrait worn={worn} race={race} realm={side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} className="big-hero" beside label={tr('{people} hero', { people: r.name })} /><Kin as={as} onAs={onAs} /><div><h3>{r.name}</h3><p>{r.about}</p><p className="trait">{r.trait}</p></div></div>
  </div>
}

/** The first thing a new player does, before choosing habits. It is asked once, and says so before it is settled. onBack: to the first page, for who has not begun yet. */
export function CreateHero({ s, onBack }: { s: State; onBack?: () => void }) {
  const [race, setRace] = useState<RaceId>('human'), [as, setAs] = useState<As>('m'), [sure, setSure] = useState(false), r = raceOf(race)
  useEffect(() => { scrollTo(0, 0); return onBack && backTo(onBack) }, [])
  return <main className="create">
    <header>{onBack && <Back onClick={onBack} />}<h1>{tr('Create your hero')}</h1></header>
    <Maker s={s} race={race} as={as} onRace={setRace} onAs={setAs} />
    <div className="game go"><PixelButton main onClick={() => setSure(true)}>{tr('Create {hero}', { hero: one(r.name) })}</PixelButton></div>
    {sure && <Sheet title={tr('Ready to fight?')} onClose={() => setSure(false)} foot={<div className="game"><PixelButton main onClick={() => { play(x => become(x, race, Date.now(), as)); scrollTo(0, 0) }}>{tr('Fight as {hero}', { hero: one(r.name) })}</PixelButton></div>}>
      <p className={'game cry ' + r.side}>{SIDES[r.side].cry}</p>
      <Gives list={[{ art: <Crest side={r.side} size={46} />, big: SIDES[r.side].short }, { art: <Face race={race} as={as} size={46} />, big: r.name }]} />
      <p className="tag keep"><ItemIcon id="pause" size={24} /><span>{tr('You can change this later, once you have kept a habit for {n} days', { n: TUNING.pause.every })}</span></p>
    </Sheet>}
  </main>
}

/** Becoming someone else later, for one streak pause. */
function Allegiance({ s, onClose }: { s: State; onClose: (changed: boolean) => void }) {
  const was = raceOf(s.game.race), wasAs = s.game.as ?? bornAs(was.id), [as, setAs] = useState<As>(wasAs), [race, setRace] = useState<RaceId>(was.id), r = raceOf(race), same = race === was.id, free = same && as !== wasAs, gift = freeSwap(s.game)
  return <Sheet title={tr('Change your hero')} onClose={() => onClose(false)} foot={<div className="game"><PixelButton main disabled={same && !free} onClick={() => { play(x => free ? turn(x, as) : become(x, race, Date.now(), as)); toast(tr('You are {hero} now', { hero: one(r.name) })); onClose(true) }}>{free ? tr('Change for free') : same ? tr('You are {hero}', { hero: one(was.name) }) : gift ? tr('Become {hero} for free', { hero: one(r.name) }) : <><ItemIcon id="pause" size={30} />{tr('Spend 1 pause, become {hero}', { hero: one(r.name) })}</>}</PixelButton></div>}>
    <Maker s={s} race={race} as={as} onRace={setRace} onAs={setAs} />
  </Sheet>
}

/** What another people or side costs, and how far the longest streak is from bringing it. */
export function NextPause({ s, plain }: { s: State; plain?: boolean }) {
  const every = TUNING.pause.every, into = useMemo(() => lead(s, today()), []) % every
  return <div className="opens"><Gives list={[{ art: <ItemIcon id="pause" size={46} />, big: spell(every, 'day'), small: tr('in a row with one habit earn a streak pause') }]} />
    <div className="barnum"><Bar kind="wave" value={into} max={every} label={tr('{k} of {n} days to the next one', { k: into, n: every })} /><small>{tr('{k}/{n} days', { k: into, n: every })}</small></div>
    {!plain && <p className="tag"><ItemIcon id="pause" size={24} /><span>{tr('A streak pause also changes your people or side')}</span></p>}</div>
}
/** Changes the hero while there is a streak pause to pay for it. Otherwise a lock, which shows how to earn one. full: says what it changes, where nothing beside it does. */
export function Reshape({ s, className, full, onDone }: { s: State; className: string; full?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(false), n = tokensOf(s.game, 'pause'), gift = freeSwap(s.game)
  if (gift && !open) return <button className={className + ' reshape'} onClick={() => setOpen(true)}>{tr('Change your hero for free')}</button>
  if (n || open) return <><button className={className + ' reshape'} aria-label={tr('Change your hero, {n} streak pause|Change your hero, {n} streak pauses', { n })} onClick={() => setOpen(true)}><ItemIcon id="pause" size={26} />{full ? tr('Change your hero') : tr('Change')}</button>{open && <Allegiance s={s} onClose={done => { setOpen(false); if (done) onDone?.() }} />}</>
  return <Hint className={className + ' reshape'} say={tr('Your hero is locked')} title={tr('Your hero is locked')} tip={<NextPause s={s} />}><ItemIcon id="lock" size={26} />{full ? tr('Your hero is locked') : tr('Locked')}</Hint>
}

/** Said once to everyone who played before there were twelve peoples: one change is free, now or whenever they like. */
export function SwapNews({ s }: { s: State }) {
  const [at, setAt] = useState<'' | 'news' | 'pick'>(''), due = freeSwap(s.game) && !s.game.ledger['swap-told'], side = raceOf(s.game.race).side
  // It waits its turn: never on top of a chest, a report or anything else that is open.
  useEffect(() => { if (!due || at) return; const h = setInterval(() => { if (document.hidden || document.querySelector('dialog[open], .trove')) return; setAt('news'); set(x => ({ ...x, game: toldSwap(x.game, Date.now()) })) }, 1200); return () => clearInterval(h) }, [due, at])
  if (at === 'pick') return <Allegiance s={s} onClose={() => setAt('')} />
  return at && <Sheet title={tr('Six new peoples')} onClose={() => setAt('')} foot={<div className="game prow"><PixelButton onClick={() => setAt('')}>{tr('Later')}</PixelButton><PixelButton main onClick={() => setAt('pick')}>{tr('Have a look')}</PixelButton></div>}>
    <div className="game newfolk">{[side, side === 'dawn' ? 'maw' as const : 'dawn' as const].flatMap(k => RACES.filter(r => r.side === k).slice(3)).map((r, i) => <div key={r.id}><Face race={r.id} as={i % 2 ? 'f' : 'm'} size={84} /><b>{r.name}</b></div>)}</div>
    <p className="swapsay"><b>{tr('You can change your hero once for free, now or any time later.')}</b></p>
  </Sheet>
}
