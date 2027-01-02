import { useEffect, useRef, useState } from 'react'
import { Check, ChevronsRight, Lock } from 'lucide-react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { burst, punch } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { boonOf, stanceOf } from '../rules/artifact'
import { trying } from '../rules/game'
import { buildOf, canSign, GOAL, movesFor, sign, signAll, signLevel, signOf, signWorth, unsigned } from '../rules/signature'
import { each, held, type StanceId } from '../rules/stances'
import { bestFor, canLearn, forget, inPath, learn, learnAll, PATHS, rank, ROW, spent, TALENT } from '../rules/talents'
import type { Game, View } from '../rules/types'
import { lookOf } from '../rules/wardrobe'
import { ItemIcon, PixelButton } from './bits'
import type { Look } from './live'
import { Level } from './Signs'
import { Tryout } from './Tryout'
import { play } from './useGame'
import { num, pct, tr } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'
import './talents.css'

/** Habits raise the level, the level raises the limit. Said with two pictures. */
export const Cap = ({ art, from, to }: { art: string; from: string; to: string }) => <p className="cap"><span className="teal"><HabitIcon name={art} size={24} />{from}</span><ChevronsRight size={20} /><span>{to}</span></p>

/** One stance at a time, asked for by the owner on 2 Jan 2027: first its signature move, the one big choice, tried out on his own hero, and below it its tree. */
export function Talents({ s, g, v }: { s: State; g: Game; v: View }) {
  const [at, setAt] = useState<StanceId>(unsigned(g, v.level)[0]?.id ?? stanceOf(g) ?? v.stance), p = PATHS.find(x => x.id === at)!, [picked, setId] = useState(''), id = p.talents.some(x => x.id === picked) ? picked : p.talents[0].id, t = TALENT[id], n = rank(g, id), short = t.tier * ROW - inPath(g, t.path), on = t.after && !rank(g, t.after) ? TALENT[t.after].name : '', best = bestFor(t)
  const own = PATHS.find(x => x.id === stanceOf(g)), again = own ? learnAll(forget(g), v.level) : g, gain = own && !v.points && inPath(g, own) < inPath(again, own) ? trying(again, today())(g.worn) - v.power : 0, has = inPath(g, p), open = unsigned(g, v.level).length > 0, build = buildOf(g)
  return <>
    <div className="picks3" role="radiogroup" aria-label={tr('Stances')}>{PATHS.map(x => { const m = signOf(g, x.id), low = v.level < signLevel(x.id); return <button key={x.id} role="radio" aria-checked={x.id === at} data-stance={x.id} className={!low && !m ? 'asks' : ''} onClick={() => setAt(x.id)}><ItemIcon id={`stance-${x.id}`} size={46} /><b>{x.stance.name}</b><span>{m ? <i role="img" aria-label={m.name}><ItemIcon id={GOAL[m.goal].icon} size={24} /></i> : low ? <Lock size={17} aria-hidden /> : <em aria-label={tr('Choose one')}>!</em>}<small>{inPath(g, x)}</small></span></button> })}</div>
    {build && <p className="build"><ItemIcon id={GOAL[build].icon} size={34} />{tr('Three of a kind: {name}', { name: GOAL[build].build })}</p>}
    <Signature key={at} s={s} g={g} v={v} at={at} />
    <section className="craft branch"><h2><ItemIcon id="tal-star" size={28} /><span>{p.stance.name}</span></h2>
      <Cap art="star" from={tr('Level {n}', { n: v.level })} to={tr('{n} point to spend|{n} points to spend', { n: v.points })} />
      {own?.id === at && <p className="tuned"><ItemIcon id={`stance-${own.id}`} size={30} />{tr('Each point in {stance} also makes your artifact weapon stronger', { stance: own.stance.name })}</p>}
      <div className="talents"><section>
        {[0, 1, 2].map(k => { const wait = k * ROW - has; return <div key={k} className={wait > 0 ? 'shut' : ''}>{wait > 0 && <small><Lock size={13} />{tr('{n} more', { n: wait })}</small>}{p.talents.filter(x => x.tier === k).map(x => { const r = rank(g, x.id), can = canLearn(g, x.id, v.level); return <button key={x.id} className={(r ? 'has' : '') + (can ? ' can' : '') + (r >= x.max ? ' full' : '') + (x.id === t.after || x.after === id ? ' kin' : '')} aria-pressed={id === x.id} onClick={() => setId(x.id)} aria-label={`${x.name}, ${tr('{n} of {max}', { n: r, max: x.max })}`}><ItemIcon id={x.art} size={50} /><i>{r}/{x.max}</i></button> })}</div> })}</section></div>
      <div className="panel lab talent"><header><ItemIcon id={t.art} size={48} /><div><b>{t.name}</b><small>{tr('{n} of {max}', { n, max: t.max })}</small></div><PixelButton main spark disabled={!canLearn(g, id, v.level)} onClick={() => play(x => learn(x, id, v.level))}>{tr('Learn')}</PixelButton></header>
        {n > 0 && <p>{t.says(n)}</p>}{n < t.max && <p className="green">{n ? tr('Next: {what}', { what: t.says(n + 1) }) : t.says(1)}</p>}{short > 0 ? <p className="dim">{tr('Opens after {n} more in {path}', { n: short, path: t.path.stance.name })}</p> : on ? <p className="dim">{tr('Builds on {name}', { name: on })}</p> : best && <p className="dim">{best === 'crowd' ? tr('Best against many at once') : tr('Best in long fights')}</p>}</div>
      {(v.points > 1 || open || spent(g) > 0) && <div className="prow">{(v.points > 1 || open) && <PixelButton spark onClick={() => play(x => learnAll(signAll(x, v.level), v.level))}>{v.points > 1 ? tr('Spend all for me') : tr('Choose for me')}</PixelButton>}{gain > 0 && <PixelButton main spark onClick={() => play(x => learnAll(forget(x), v.level))}>{tr('{stance} first', { stance: own!.stance.name })} +{num(gain)}</PixelButton>}{spent(g) > 0 && <PixelButton onClick={() => play(forget)}>{tr('Reset, free')}</PixelButton>}</div>}</section></>
}

/** The three moves to choose from. Looking at one costs nothing: he shows it at once. */
function Signature({ s, g, v, at }: { s: State; g: Game; v: View; at: StanceId }) {
  const mine = signOf(g, at), moves = movesFor(at), [see, setSee] = useState(mine?.id ?? moves[0].id), m = moves.find(x => x.id === see)!, low = v.level < signLevel(at), free = canSign(g, at, v.level, today()), box = useRef<HTMLElement>(null), name = PATHS.find(p => p.id === at)!.stance.name
  useEffect(() => { soon('found-3', 'slam', 'swing', 'bow', 'bolt') }, [])
  useEffect(() => { if (mine) setSee(mine.id) }, [mine?.id])
  const look: Look = { realm: v.realm, tier: v.tier, might: v.power, moves: v.combos, kits: each(x => ({ gear: held(lookOf(g), at), sheet: v.stances[x.id].sheet, spells: [], sign: m })), race: g.race, boon: boonOf(g) }, n = signWorth(g, at, m.goal)
  return <section className="craft moves" ref={box}><h2><ItemIcon id={`stance-${at}`} size={28} /><span>{tr('Signature move')}</span><Ask say={tr('How signature moves work')} title={tr('Signature moves')} what={tr('A big strike that your hero makes by itself in the fight')} tip={<Gives list={[{ art: <ItemIcon id={`stance-${at}`} size={46} />, big: tr('Choose one'), small: tr('for each of your three weapons') }, { art: <ItemIcon id="tal-star" size={46} />, big: tr('Learn talents'), small: tr('each point makes the move of that weapon stronger') }, { art: <HabitIcon name="tab-today" size={44} />, big: tr('Change it for free'), small: tr('once a day') }]} />} /></h2>
    <Tryout s={s} look={look} stance={at} id={m.id} boss={m.goal === 'giant'} every={4200} deps={[g.worn, g.artifact]} label={tr('Your hero with {what}', { what: m.name })} show={f => f.act('signed')} />
    <div className="goals3" role="radiogroup" aria-label={tr('Signature move')}>{moves.map(x => <button key={x.id} role="radio" aria-checked={x.id === see} data-move={x.id} className={`of-${x.goal}${x.id === mine?.id ? ' mine' : ''}`} onClick={() => setSee(x.id)}>{x.id === mine?.id && <i className="yes" aria-label={tr('Chosen')} role="img"><Check size={16} strokeWidth={4} /></i>}<ItemIcon id={GOAL[x.goal].icon} size={52} /><b>{GOAL[x.goal].what}</b></button>)}</div>
    <div className={`about of-${m.goal}`} aria-live="polite"><h3>{m.name}</h3><p>{m.goal === 'giant' ? tr('+{p} power against bosses that are weak to {stance}', { p: pct(n), stance: name }) : GOAL[m.goal].says(n)}</p></div>
    {low ? <p className="wait"><Level n={signLevel(at)} size={38} />{tr('You can choose at level {n}', { n: signLevel(at) })}</p> : m.id === mine?.id ? <p className="wait green"><Check size={20} />{tr('Chosen')}</p> : <PixelButton main spark disabled={!free} onClick={() => { play(x => sign(x, m.id, v.level, today())); sfx('found-3'); const el = box.current?.querySelector('.goals3 [aria-checked=true]'); if (el) { punch(el); burst(el, { n: 20, reach: 90, ring: true }) } }}>{free ? tr('Choose {name}', { name: m.name }) : tr('You can change it again tomorrow')}</PixelButton>}
  </section>
}
