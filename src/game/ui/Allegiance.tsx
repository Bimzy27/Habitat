import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dices } from 'lucide-react'
import type { State } from '../../lib/types'
import { Gives, Hint } from '../../components/Hint'
import { Back, onBack as backTo, Sheet, toast } from '../../components/ui'
import { today } from '../../lib/dates'
import { set } from '../../lib/store'
import { become, freeSwap, freeTurn, toldSwap, turn } from '../rules/game'
import { lead, tokensOf } from '../rules/purse'
import { STARTER } from '../rules/items'
import { bornAs, RACES, SIDES, raceOf, type RaceId, type Side } from '../rules/races'
import type { As } from '../rules/types'
import { nameOdd, nameOk, someName } from '../rules/naming'
import { nameRule } from '../../lib/ranks'
import { TUNING } from '../rules/tuning'
import { Bar, ItemIcon, PixelButton, Portrait } from './bits'
import { Banner, Crest, Face } from './Nameplate'
import { play } from './useGame'
import { a, low, spell, tr } from '../../lib/words'
import { askTurn } from '../../lib/turn'

const one = (name: string) => a(low(name))

/** The two signs, drawn bold enough to read on a phone. */
const Sign = ({ as }: { as: As }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="square" aria-hidden>{as === 'm' ? <><circle cx="9.5" cy="14.500" r="5.500" /><path d="M14 10l6-6M14.500 3.500H20.500V9.500" /></> : <><circle cx="12" cy="8.500" r="5.500" /><path d="M12 14.500v7M8.500 18.500h7" /></>}</svg>
/** Man or woman. Only a look. */
const Kin = ({ as, onAs, className = '' }: { as: As; onAs: (as: As) => void; className?: string }) => <div className={'kin ' + className} role="radiogroup" aria-label={tr('Male or female')}>{(['m', 'f'] as As[]).map(k => <button key={k} role="radio" aria-checked={as === k} aria-label={k === 'm' ? tr('Male') : tr('Female')} onClick={() => onAs(k)}><Sign as={k} /></button>)}</div>

/** Side and people, with the hero in the middle in what he wears now, or in what everyone starts with. name: the field for what he is called, while he is made. */
function Maker({ s, race, as, onRace, onAs, name }: { name?: ReactNode; s: State; race: RaceId; as: As; onRace: (r: RaceId) => void; onAs: (as: As) => void }) {
  const r = raceOf(race), side = r.side, worn = { ...(Object.keys(s.game.worn).length ? s.game.worn : STARTER), as }
  return <div className={'game maker ' + side}>
    <div className="sides" role="radiogroup" aria-label={tr('Side')}>{(Object.keys(SIDES) as Side[]).map(k => <button key={k} role="radio" aria-checked={side === k} className={k} onClick={() => { if (k !== side) onRace(RACES.find(x => x.side === k)!.id) }}><Crest side={k} size={48} /><span><b>{SIDES[k].name}</b><small>{SIDES[k].motto}</small></span></button>)}</div>
    <div className="folk" role="radiogroup" aria-label={tr('People')}>{RACES.filter(x => x.side === side).map(x => <button key={x.id} role="radio" aria-checked={race === x.id} onClick={() => onRace(x.id)}><Face race={x.id} as={as} size={54} /><b>{x.name}</b></button>)}</div>
    <div className="who"><Banner side={side} className="left" /><Banner side={side} className="right" /><Portrait worn={worn} race={race} realm={side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} className="big-hero" beside label={tr('{people} hero', { people: r.name })} /><Kin as={as} onAs={onAs} />{name}<div><h3>{r.name}</h3><p>{r.about}</p><p className="trait">{r.trait}</p></div></div>
  </div>
}

/** What the hero is called. A name stands there already, so nobody has to think of one, and the first tap marks it, so typing puts one's own in its place. */
function Naming({ name, given, bad, box, onName, onRoll }: { name: string; given: string; bad: boolean; box: React.RefObject<HTMLInputElement | null>; onName: (n: string) => void; onRoll: () => void }) {
  return <div className="heroname"><label htmlFor="hero-name">{tr('Name your hero')}</label>
    <div><input id="hero-name" ref={box} value={name} placeholder={given} maxLength={16} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" aria-invalid={bad} aria-describedby={bad ? 'hero-name-rule' : undefined} onFocus={e => { if (name === given) e.target.select() }} onChange={e => onName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <button type="button" aria-label={tr('Another name')} onClick={onRoll}><Dices size={24} aria-hidden /></button></div>
    {bad && <p id="hero-name-rule" role="alert">{nameRule}</p>}</div>
}

/** The first thing a new player does, before choosing habits. It is asked once, and says so before it is settled. onBack: to the first page, for who has not begun yet. */
export function CreateHero({ s, onBack }: { s: State; onBack?: () => void }) {
  const [race, setRace] = useState<RaceId>('human'), [as, setAs] = useState<As>('m'), [sure, setSure] = useState(false), r = raceOf(race)
  // given: the name that was thought up for him. It stays until the player has one of their own, and comes back when the field is left empty.
  const [given, setGiven] = useState(() => someName(r.side)), [name, setName] = useState(given), [tried, setTried] = useState(false), box = useRef<HTMLInputElement>(null), called = name.trim() || given, bad = nameOdd(name.trim()) || (tried && !nameOk(called))
  const roll = (side: Side) => { const n = someName(side, given); setGiven(n); setName(n); setTried(false) }, pick = (to: RaceId) => { const side = raceOf(to).side; if (side !== r.side && called === given) roll(side); setRace(to) }
  const ready = () => { if (nameOk(called)) return setSure(true); setTried(true); box.current?.focus() }
  useEffect(() => { scrollTo(0, 0); return onBack && backTo(onBack) }, [])
  return <main className="create">
    <header>{onBack && <Back onClick={onBack} />}<h1>{tr('Create your hero')}</h1></header>
    <Maker s={s} race={race} as={as} onRace={pick} onAs={setAs} name={<Naming name={name} given={given} bad={bad} box={box} onName={n => { setName(n); setTried(false) }} onRoll={() => roll(r.side)} />} />
    <div className="game go"><PixelButton main onClick={ready}>{tr('Create {hero}', { hero: one(r.name) })}</PixelButton></div>
    {sure && <Sheet title={tr('Ready to fight?')} onClose={() => setSure(false)} foot={<div className="game"><PixelButton main onClick={() => { play(x => ({ ...become(x, race, Date.now(), as), name: called })); scrollTo(0, 0) }}>{tr('Fight as {hero}', { hero: one(r.name) })}</PixelButton></div>}>
      <p className={'game cry ' + r.side}>{SIDES[r.side].cry}</p>
      <Gives list={[{ art: <Face race={race} as={as} size={46} />, big: called, small: r.name }, { art: <Crest side={r.side} size={46} />, big: SIDES[r.side].short }]} />
      <p className="tag keep"><ItemIcon id="pause" size={24} /><span>{tr('You can change your people or side later, once you have kept a habit for {n} days. Your name can change any time.', { n: TUNING.pause.every })}</span></p>
    </Sheet>}
  </main>
}

/** Days in a row that earn a token, for who has none left. */
const earns = (k: 'pause' | 'shield') => ({ art: <ItemIcon id={k} size={46} />, big: spell(TUNING[k].every, 'day'), small: k === 'pause' ? tr('in a row with one habit earn a streak pause') : tr('in a row earn a shield') })
/** Becoming someone else later: another people or side for one streak pause, with man or woman included, and only man or woman for one streak shield. */
function Allegiance({ s, onClose }: { s: State; onClose: (changed: boolean) => void }) {
  const was = raceOf(s.game.race), wasAs = s.game.as ?? bornAs(was.id), [as, setAs] = useState<As>(wasAs), [race, setRace] = useState<RaceId>(was.id), r = raceOf(race), same = race === was.id, idle = same && as === wasAs, gift = same ? freeTurn(s.game) : freeSwap(s.game), kind = same ? 'shield' as const : 'pause' as const, left = tokensOf(s.game, kind), poor = !idle && !gift && !left
  return <Sheet title={tr('Change your hero')} onClose={() => onClose(false)} foot={<div className="game">{poor ? <Gives list={[earns(kind)]} /> : !idle && !gift && same && <p className="uses">{tr('This uses {k} of your {n} shield.|This uses {k} of your {n} shields.', { k: 1, n: left })}</p>}<PixelButton main disabled={idle || poor} onClick={() => { play(x => same ? turn(x, as, Date.now()) : become(x, race, Date.now(), as)); toast(tr('You are {hero} now', { hero: one(r.name) })); onClose(true) }}>{idle ? tr('You are {hero}', { hero: one(was.name) }) : gift ? same ? tr('Change for free') : tr('Become {hero} for free', { hero: one(r.name) }) : same ? <><ItemIcon id="shield" size={30} />{tr('Spend 1 shield')}</> : <><ItemIcon id="pause" size={30} />{tr('Spend 1 pause, become {hero}', { hero: one(r.name) })}</>}</PixelButton></div>}>
    <Maker s={s} race={race} as={as} onRace={setRace} onAs={setAs} />
  </Sheet>
}

/** What another people or side costs, and how far the longest streak is from bringing it. */
export function NextPause({ s, plain }: { s: State; plain?: boolean }) {
  const every = TUNING.pause.every, into = useMemo(() => lead(s, today()), []) % every
  return <div className="opens"><Gives list={[earns('pause')]} />
    <div className="barnum"><Bar kind="wave" value={into} max={every} label={tr('{k} of {n} days to the next one', { k: into, n: every })} /><small>{tr('{k}/{n} days', { k: into, n: every })}</small></div>
    {!plain && <p className="tag"><ItemIcon id="pause" size={24} /><span>{tr('A streak pause also changes your people or side')}</span></p>}</div>
}
/** Changes the hero while there is a token to pay for any of it. Otherwise a lock, which shows how to earn one. full: says what it changes, where nothing beside it does. */
export function Reshape({ s, className, full, onDone }: { s: State; className: string; full?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(false), n = tokensOf(s.game, 'pause'), gift = freeSwap(s.game), small = tokensOf(s.game, 'shield') > 0 || freeTurn(s.game)
  if (gift && !open) return <button className={className + ' reshape'} onClick={() => setOpen(true)}>{tr('Change your hero for free')}</button>
  if (n || small || open) return <><button className={className + ' reshape'} aria-label={n ? tr('Change your hero, {n} streak pause|Change your hero, {n} streak pauses', { n }) : tr('Change your hero')} onClick={() => setOpen(true)}>{(n > 0 || !freeTurn(s.game)) && <ItemIcon id={n ? 'pause' : 'shield'} size={26} />}{full ? tr('Change your hero') : tr('Change')}</button>{open && <Allegiance s={s} onClose={done => { setOpen(false); if (done) onDone?.() }} />}</>
  return <Hint className={className + ' reshape'} say={tr('Your hero is locked')} title={tr('Your hero is locked')} tip={<><NextPause s={s} /><Gives list={[earns('shield')]} /><p className="tag"><ItemIcon id="shield" size={24} /><span>{tr('A streak shield changes your hero between male and female')}</span></p></>}><ItemIcon id="lock" size={26} />{full ? tr('Your hero is locked') : tr('Locked')}</Hint>
}

/** Said once to everyone who played before there were twelve peoples: one change is free, now or whenever they like. */
export function SwapNews({ s }: { s: State }) {
  const [at, setAt] = useState<'' | 'news' | 'pick'>(''), due = freeSwap(s.game) && !s.game.ledger['swap-told'], side = raceOf(s.game.race).side
  // It waits its turn: never on top of a chest, a report or anything else that is open.
  useEffect(() => { if (!due || at) return; return askTurn('swap', () => { setAt('news'); set(x => ({ ...x, game: toldSwap(x.game, Date.now()) })) }) }, [due, at])
  if (at === 'pick') return <Allegiance s={s} onClose={() => setAt('')} />
  return at && <Sheet title={tr('Six new peoples')} onClose={() => setAt('')} foot={<div className="game prow"><PixelButton onClick={() => setAt('')}>{tr('Later')}</PixelButton><PixelButton main onClick={() => setAt('pick')}>{tr('Have a look')}</PixelButton></div>}>
    <div className="game newfolk">{[side, side === 'dawn' ? 'maw' as const : 'dawn' as const].flatMap(k => RACES.filter(r => r.side === k).slice(3)).map((r, i) => <div key={r.id}><Face race={r.id} as={i % 2 ? 'f' : 'm'} size={84} /><b>{r.name}</b></div>)}</div>
    <p className="swapsay"><b>{tr('You can change your hero once for free, now or any time later.')}</b></p>
  </Sheet>
}
