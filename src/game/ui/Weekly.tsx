import { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { State } from '../../lib/types'
import type { Go, Tab } from '../../App'
import { today } from '../../lib/dates'
import { Ask, Gives, Hint, Steps } from '../../components/Hint'
import { party } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { formOf, freshSigil, lookAtSigils, METALS, THEMES, themeOf, wearSigil, weeklyOf, weeksUntil } from '../rules/weekly'
import { nextRung, RUNGS, STEPS, stepOf, weekLevel } from '../rules/weeklevel'
import { says } from '../rules/tree'
import { CHASED } from '../rules/items'
import type { Game, View } from '../rules/types'
import { ItemIcon, PixelButton, realmStill } from './bits'
import { useMe } from './Me'
import { Nameplate } from './Nameplate'
import { Level } from './Signs'
import { play } from './useGame'
import { tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './march.css'
import './rivals.css'
import './weekly.css'

/** The page where a goal is worked on. */
const WHERE: Partial<Record<string, Tab>> = { runs: 'dungeons', daily: 'daily', chests: 'hero' }, TOP = THEMES.length * STEPS

/** What a win brings, as pictures: the next step of the sigil and the next level. The bonus stands right below, on the card of the level. */
function Prize({ g, id }: { g: Game; id: string }) {
  const n = stepOf(g, id); if (n >= STEPS) return null
  return <div className="stakes"><h3>{tr('What you win')}</h3><ul>
    <li><ItemIcon id={`sigil-${id}${n ? `-${n + 1}` : ''}`} size={52} /><b>{n ? METALS[n + 1] : tr('The sigil')}</b></li>
    <li><Level n={weekLevel(g) + 1} size={52} /><b>{tr('Weekly level')}</b></li></ul></div>
}
/** The weekly level: how far the next bonus is, and all of them on a tap. */
function Rise({ g }: { g: Game }) {
  const [all, setAll] = useState(false), level = weekLevel(g), next = nextRung(level), from = RUNGS.filter(r => r.at <= level).at(-1)?.at ?? 0
  return <section className="craft rise"><h2><ItemIcon id="sign-level" size={28} /><span>{tr('Weekly level')}</span><small>{level}/{TOP}</small></h2>
    <div className="order"><Level n={level} size={62} /><div>{next ? <><h3>{tr('Next: {what}', { what: says(next.gift, next.n) })}</h3><div className="tolls"><span className="steps10" role="img" aria-label={tr('{n} of {max}', { n: level - from, max: next.at - from })}>{Array.from({ length: next.at - from }, (_, i) => <i key={i} className={i < level - from ? 'on' : ''} />)}</span><b>{tr('Level {n}', { n: next.at })}</b></div></> : <h3>{tr('You have every bonus')}</h3>}</div></div>
    <button className="allof" aria-expanded={all} onClick={() => setAll(!all)}>{tr('All bonuses')}<ChevronDown size={22} strokeWidth={3.4} aria-hidden /></button>
    {all && <ol className="rungs">{RUNGS.map(r => <li key={r.at} className={r.at <= level ? 'on' : ''}><Level n={r.at} size={38} /><span>{says(r.gift, r.n)}</span>{r.at <= level && <Check size={22} strokeWidth={4} role="img" aria-label={tr('Done')} />}</li>)}</ol>}</section>
}

export function Weekly({ s, g, v, go }: { s: State; g: Game; v: View; go: Go }) {
  const day = today(), w = weeklyOf(g, day), now = themeOf(w.week), [at, setAt] = useState(g.weekly?.wear || now.id), { p } = useMe(s, v), pick = THEMES.find(x => x.id === at)!, step = stepOf(g, at), on = g.weekly?.wear === at, wait = weeksUntil(at, day) || (w.done ? THEMES.length : 0)
  const fresh = freshSigil(g); useEffect(() => { if (!fresh) return; party(); sfx('found-3'); play(lookAtSigils) }, [fresh])
  return <>
    <section className="craft orders themed"><h2><ItemIcon id="layer-spirit" size={28} /><span>{tr('This week')}</span><Hint className="ask" first="weekly" say={tr('How the weekly challenge works')} title={tr('A new goal every Monday')} tip={<Steps list={[{ art: <HabitIcon name="tab-today" size={44} />, big: tr('Reach the goal'), small: tr('it is based on your last three weeks') }, { art: <ItemIcon id={`sigil-${now.id}`} size={44} />, big: tr('Win a sigil'), small: tr('a badge others see next to your name') }, { art: <ItemIcon id="sign-level" size={44} />, big: tr('Raise your weekly level'), small: tr('every win is one level, and levels bring bonuses that stay') }]} />}>?</Hint></h2>
      <div className={'prize-of' + (w.done ? ' won' : '')}><img className="far" src={realmStill(THEMES.indexOf(now) % 7)} alt="" /><ItemIcon id={`sigil-${formOf(g, now.id)}`} size={130} /><h3>{now.name}</h3></div>
      <div className="order"><HabitIcon name="tab-today" size={46} /><div><h3>{w.says}</h3><div className="tolls"><span className="steps10 teal" role="img" aria-label={tr('{n} of {max}', { n: w.n, max: w.need })}>{Array.from({ length: w.need }, (_, i) => <i key={i} className={i < w.n ? 'on' : ''} />)}</span><b aria-hidden>{w.n}/{w.need}</b></div>
        {(w.aim === 'full' || w.aim === 'row') && !w.done && <p>{tr('A full day is a day with all its habits done')}</p>}</div>
        {!w.done && WHERE[w.aim] && <PixelButton main onClick={() => go(WHERE[w.aim]!)}>{tr('Go@there')}</PixelButton>}</div>
      <p className="says" role="status">{w.done ? tr('Won! A new challenge begins on Monday.') : w.days > 1 ? tr('{n} day left|{n} days left', { n: w.days }) : tr('Last day')}</p>
      {!w.done && <Prize g={g} id={now.id} />}</section>
    <Rise g={g} />
    <section className="craft sigils"><h2><ItemIcon id={`sigil-${now.id}`} size={28} /><span>{tr('Sigils')}</span><Ask say={tr('How sigils go up')} title={tr('Sigils')} tip={<Gives list={[{ art: <ItemIcon id={`sigil-${now.id}-4`} size={46} />, big: tr('Win it again'), small: tr('for bronze, then silver, then gold') }, { art: <ItemIcon id={CHASED.weekly[0].id} size={46} />, big: tr('Different sigils'), small: tr('every second new sigil brings a cloak') }]} />} /></h2>
      <Nameplate p={{ ...p, worn: { ...p.worn, sigil: formOf(g, at) } }} />
      <div className="chosen"><p><b>{pick.name}</b><small>{[METALS[step], wait ? tr('In {n} week|In {n} weeks', { n: wait }) : tr('This week')].filter(Boolean).join(', ')}</small></p>{step > 0 && <PixelButton main={!on} onClick={() => { play(x => wearSigil(x, at)); sfx('equip') }}>{on ? tr('Take off') : tr('Wear it')}</PixelButton>}</div>
      <div className="ladder" role="img" aria-label={tr('{n} of {max}', { n: step, max: STEPS })}>{Array.from({ length: STEPS }, (_, i) => <span key={i} className={i < step ? 'on' : ''}><ItemIcon id={`sigil-${at}${i ? `-${i + 1}` : ''}`} size={54} /><small>{i ? METALS[i + 1] : tr('Won')}</small></span>)}</div>
      <div className="sigil-rack" role="radiogroup" aria-label={tr('Sigils')}>{THEMES.map(x => { const n = stepOf(g, x.id); return <button key={x.id} role="radio" aria-checked={x.id === at} className={n ? 'has' : ''} aria-label={n ? [x.name, METALS[n]].filter(Boolean).join(', ') : tr('{what}, not found yet', { what: x.name })} onClick={() => setAt(x.id)}><ItemIcon id={`sigil-${formOf(g, x.id)}`} size={62} /><span className="steps4" aria-hidden>{Array.from({ length: STEPS }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>{g.weekly?.wear === x.id && <i aria-hidden />}</button> })}</div></section>
  </>
}
