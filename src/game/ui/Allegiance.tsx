import { useEffect, useMemo, useState } from 'react'
import type { State } from '../../lib/types'
import { Gives, Hint } from '../../components/Hint'
import { Back, onBack as backTo, Sheet, toast } from '../../components/ui'
import { today } from '../../lib/dates'
import { become } from '../rules/game'
import { lead, tokensOf } from '../rules/purse'
import { STARTER } from '../rules/items'
import { RACES, SIDES, raceOf, type RaceId, type Side } from '../rules/races'
import { TUNING } from '../rules/tuning'
import { Bar, ItemIcon, PixelButton, Portrait } from './bits'
import { Banner, Crest, Face } from './Nameplate'
import { play } from './useGame'
import { a, low, spell, tr } from '../../lib/words'

const one = (name: string) => a(low(name))

/** Side and people, with the hero in the middle in what he wears now, or in what everyone starts with. */
function Maker({ s, race, onRace }: { s: State; race: RaceId; onRace: (r: RaceId) => void }) {
  const r = raceOf(race), side = r.side, worn = Object.keys(s.game.worn).length ? s.game.worn : STARTER
  return <div className={'game maker ' + side}>
    <div className="sides" role="radiogroup" aria-label={tr('Side')}>{(Object.keys(SIDES) as Side[]).map(k => <button key={k} role="radio" aria-checked={side === k} className={k} onClick={() => { if (k !== side) onRace(RACES.find(x => x.side === k)!.id) }}><Crest side={k} size={48} /><span><b>{SIDES[k].name}</b><small>{SIDES[k].motto}</small></span></button>)}</div>
    <div className="who"><Banner side={side} className="left" /><Banner side={side} className="right" /><Portrait worn={worn} race={race} realm={side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} className="big-hero" shot={[1.75, 0, -54]} label={tr('{people} hero', { people: r.name })} /><div><h3>{r.name}</h3><p>{r.about}</p><p className="trait">{r.trait}</p></div></div>
    <div className="folk" role="radiogroup" aria-label={tr('People')}>{RACES.filter(x => x.side === side).map(x => <button key={x.id} role="radio" aria-checked={race === x.id} onClick={() => onRace(x.id)}><Face race={x.id} size={58} /><b>{x.name}</b></button>)}</div>
  </div>
}

/** The first thing a new player does, before choosing habits. It is asked once, and says so before it is settled. onBack: to the first page, for who has not begun yet. */
export function CreateHero({ s, onBack }: { s: State; onBack?: () => void }) {
  const [race, setRace] = useState<RaceId>('human'), [sure, setSure] = useState(false), r = raceOf(race)
  useEffect(() => { scrollTo(0, 0); return onBack && backTo(onBack) }, [])
  return <main className="create">
    <header>{onBack && <Back onClick={onBack} />}<h1>{tr('Create your hero')}</h1></header>
    <Maker s={s} race={race} onRace={setRace} />
    <div className="game go"><PixelButton main onClick={() => setSure(true)}>{tr('Create {hero}', { hero: one(r.name) })}</PixelButton></div>
    {sure && <Sheet title={tr('Locked once you begin')} onClose={() => setSure(false)} foot={<div className="game"><PixelButton main onClick={() => { play(x => become(x, race, Date.now())); scrollTo(0, 0) }}>{tr('Fight as {hero}', { hero: one(r.name) })}</PixelButton></div>}>
      <p className={'game cry ' + r.side}>{SIDES[r.side].cry}</p>
      <Gives list={[{ art: <Crest side={r.side} size={46} />, big: SIDES[r.side].short }, { art: <Face race={race} size={46} />, big: r.name }, { art: <ItemIcon id="pause" size={46} />, big: spell(TUNING.pause.every, 'day'), small: tr('in a row let you change') }]} />
    </Sheet>}
  </main>
}

/** Becoming someone else later, for one streak pause. */
function Allegiance({ s, onClose }: { s: State; onClose: (changed: boolean) => void }) {
  const was = raceOf(s.game.race), [race, setRace] = useState<RaceId>(was.id), r = raceOf(race), same = race === was.id
  return <Sheet title={tr('Change your hero')} onClose={() => onClose(false)} foot={<div className="game"><PixelButton main disabled={same} onClick={() => { play(x => become(x, race, Date.now())); toast(tr('You are {hero} now', { hero: one(r.name) })); onClose(true) }}>{same ? tr('You are {hero}', { hero: one(was.name) }) : <><ItemIcon id="pause" size={30} />{tr('Spend 1 pause, become {hero}', { hero: one(r.name) })}</>}</PixelButton></div>}>
    <Maker s={s} race={race} onRace={setRace} />
  </Sheet>
}

/** What another people or side costs, and how far the longest streak is from bringing it. */
export function NextPause({ s, plain }: { s: State; plain?: boolean }) {
  const every = TUNING.pause.every, into = useMemo(() => lead(s, today()), []) % every
  return <div className="opens"><Gives list={[{ art: <ItemIcon id="pause" size={46} />, big: spell(every, 'day'), small: tr('in a row earn a pause') }]} />
    <div className="barnum"><Bar kind="wave" value={into} max={every} label={tr('{k} of {n} days to the next one', { k: into, n: every })} /><small>{tr('{k}/{n} days', { k: into, n: every })}</small></div>
    {!plain && <p className="tag"><ItemIcon id="pause" size={24} /><span>{tr('A streak pause also changes your people or side')}</span></p>}</div>
}
/** Changes the hero while there is a streak pause to pay for it. Otherwise a lock, which shows how to earn one. full: says what it changes, where nothing beside it does. */
export function Reshape({ s, className, full, onDone }: { s: State; className: string; full?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(false), n = tokensOf(s.game, 'pause')
  if (n || open) return <><button className={className + ' reshape'} aria-label={tr('Change your hero, {n} streak pause|Change your hero, {n} streak pauses', { n })} onClick={() => setOpen(true)}><ItemIcon id="pause" size={26} />{full ? tr('Change your hero') : tr('Change')}</button>{open && <Allegiance s={s} onClose={done => { setOpen(false); if (done) onDone?.() }} />}</>
  return <Hint className={className + ' reshape'} say={tr('Your hero is locked')} title={tr('Your hero is locked')} tip={<NextPause s={s} />}><ItemIcon id="lock" size={26} />{full ? tr('Your hero is locked') : tr('Locked')}</Hint>
}
