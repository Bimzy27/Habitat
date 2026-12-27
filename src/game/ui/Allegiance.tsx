import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import { Gives, Hint } from '../../components/Hint'
import { HabitIcon, Sheet, toast } from '../../components/ui'
import { become, levelNow, nextToken, tokensLeft } from '../rules/game'
import { ITEM } from '../rules/items'
import { RACES, SIDES, STYLES, raceOf, styleById, type RaceId, type Side, type StyleId } from '../rules/races'
import { TUNING } from '../rules/tuning'
import { Bar, ItemIcon, PixelButton, Portrait } from './bits'
import { Crest, Face } from './Nameplate'
import { play } from './useGame'

const a = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`
interface Picked { race: RaceId; path: StyleId }

/** Side, people and first weapon, with the hero in the middle wearing the choice. Without onPath the weapon is left out. */
function Maker({ s, race, path, onRace, onPath }: Picked & { s: State; onRace: (r: RaceId) => void; onPath?: (p: StyleId) => void }) {
  const r = raceOf(race), side = r.side, style = styleById(path)
  const worn = onPath ? Object.fromEntries(style.first.map(id => [ITEM[id].slot, id])) : s.game.worn
  return <div className={'game maker ' + side}>
    <div className="sides" role="radiogroup" aria-label="Side">{(Object.keys(SIDES) as Side[]).map(k => <button key={k} role="radio" aria-checked={side === k} className={k} onClick={() => { if (k !== side) onRace(RACES.find(x => x.side === k)!.id) }}><Crest side={k} size={40} /><span><b>{SIDES[k].name}</b><small>{SIDES[k].motto}</small></span></button>)}</div>
    <div className="who"><Portrait worn={worn} race={race} realm={side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} className="big-hero" shot={[1.35, -6, -70]} label={`${r.name} hero`} /><div><h3>{r.name}</h3><p>{r.about}</p><p className="trait">{r.trait}</p></div></div>
    <div className="folk" role="radiogroup" aria-label="People">{RACES.filter(x => x.side === side).map(x => <button key={x.id} role="radio" aria-checked={race === x.id} onClick={() => onRace(x.id)}><Face race={x.id} size={58} /><b>{x.name}</b></button>)}</div>
    {onPath && <div className="arms"><div role="radiogroup" aria-label="First weapon">{STYLES.map(x => <button key={x.id} role="radio" aria-checked={path === x.id} aria-label={x.name} onClick={() => onPath(x.id)}><ItemIcon id={x.first[0]} size={44} /></button>)}</div><p><b>{style.name}</b><small>{style.about}</small></p></div>}
  </div>
}

/** The first thing a new player does in the game. It is asked once, and says so before it is settled. */
export function CreateHero({ s }: { s: State }) {
  const [race, setRace] = useState<RaceId>('human'), [path, setPath] = useState<StyleId>('heavy'), [sure, setSure] = useState(false), r = raceOf(race), fresh = !s.game.loot['chest-0']
  useEffect(() => { scrollTo(0, 0) }, [])
  return <main className="create">
    <h1>Create your hero</h1>
    <Maker s={s} race={race} path={path} onRace={setRace} onPath={fresh ? setPath : undefined} />
    <div className="game go"><PixelButton main onClick={() => setSure(true)}>Create {a(r.name)}</PixelButton></div>
    {sure && <Sheet title="Locked once you begin" onClose={() => setSure(false)} foot={<div className="game"><PixelButton main onClick={() => { play(x => become(x, race, fresh ? path : undefined)); scrollTo(0, 0) }}>Fight as {a(r.name)}</PixelButton></div>}>
      <Gives list={[{ art: <Crest side={r.side} size={46} />, big: SIDES[r.side].name.replace('The ', ''), small: 'your side' }, { art: <Face race={race} size={46} />, big: r.name, small: 'your people' }, { art: <ItemIcon id="token" size={46} />, big: `Level ${TUNING.tokens[0]}`, small: 'first chance to change' }]} />
    </Sheet>}
  </main>
}

/** Becoming someone else later, for one change token. */
function Allegiance({ s, onClose }: { s: State; onClose: (changed: boolean) => void }) {
  const was = raceOf(s.game.race), [race, setRace] = useState<RaceId>(was.id), r = raceOf(race), same = race === was.id
  return <Sheet title="Change your hero" onClose={() => onClose(false)} foot={<div className="game"><PixelButton main disabled={same} onClick={() => { play(x => become(x, race)); toast(`You are ${a(r.name)} now`); onClose(true) }}>{same ? `You are ${a(was.name)}` : <><ItemIcon id="token" size={30} />Spend 1 token, become {a(r.name)}</>}</PixelButton></div>}>
    <Maker s={s} race={race} path="heavy" onRace={setRace} />
  </Sheet>
}

/** Changes the hero while there is a token for it. Otherwise a lock, which shows where the next token is. */
export function Reshape({ s, className, onDone }: { s: State; className: string; onDone?: () => void }) {
  const [open, setOpen] = useState(false), n = tokensLeft(s.game), level = levelNow(s.game), next = nextToken(s.game)
  if (n || open) return <><button className={className + ' reshape'} aria-label={`Change your hero, ${n} token${n === 1 ? '' : 's'}`} onClick={() => setOpen(true)}><ItemIcon id="token" size={26} />Change</button>{open && <Allegiance s={s} onClose={done => { setOpen(false); if (done) onDone?.() }} />}</>
  return <Hint className={className + ' reshape'} say="Your hero is locked" title="Your hero is locked" tip={<div className="opens">
    {next ? <><Gives list={[{ art: <ItemIcon id="token" size={46} />, big: `Level ${next}`, small: 'brings a change token' }]} /><Bar kind="wave" value={level} max={next} label="Way to the next change token" /><p className="tag"><HabitIcon name="tab-habits" size={24} /><span>You are level {level}. Habits raise it.</span></p></> : <small>You have used every change token.</small>}
  </div>}><ItemIcon id="lock" size={26} />Locked</Hint>
}
