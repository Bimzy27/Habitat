import { Chase } from './Chase'
import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import type { Go, Tab } from '../../App'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { party } from '../../components/juice'
import { HabitIcon } from '../../components/ui'
import { formOf, freshSigil, hasSigil, lookAtSigils, THEMES, themeOf, wearSigil, weeklyOf, weeksUntil } from '../rules/weekly'
import type { Game, View } from '../rules/types'
import { ItemIcon, PixelButton, realmStill } from './bits'
import { useMe } from './Me'
import { Nameplate } from './Nameplate'
import { play } from './useGame'
import { tr } from '../../lib/words'
import { sfx } from '../../lib/sound'
import './march.css'
import './rivals.css'
import './weekly.css'

/** The page where a goal is worked on. */
const WHERE: Partial<Record<string, Tab>> = { runs: 'dungeons', daily: 'daily', chests: 'hero' }

export function Weekly({ s, g, v, go }: { s: State; g: Game; v: View; go: Go }) {
  const day = today(), w = weeklyOf(g, day), now = themeOf(w.week), [at, setAt] = useState(g.weekly?.wear || now.id), { p } = useMe(s, v), pick = THEMES.find(x => x.id === at)!, has = hasSigil(g, at), on = g.weekly?.wear === at, wait = weeksUntil(at, day)
  const fresh = freshSigil(g); useEffect(() => { if (!fresh) return; party(); sfx('found-3'); play(lookAtSigils) }, [fresh])
  return <>
    <section className="craft orders themed"><h2><ItemIcon id="layer-spirit" size={28} /><span>{tr('This week')}</span><Ask say={tr('How the weekly challenge works')} title={tr('A new goal every Monday')} tip={<Gives list={[{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Reach the goal'), small: tr('it asks no more than you usually do') }, { art: <ItemIcon id={`sigil-${now.id}`} size={46} />, big: tr('Win a sigil'), small: tr('a badge others see next to your name') }, { art: <ItemIcon id={`sigil-${now.id}-2`} size={46} />, big: tr('Win it again'), small: tr('when the goal comes back, and your sigil turns gold') }]} />} /></h2>
      <div className={'prize-of' + (w.done ? ' won' : '')}><img className="far" src={realmStill(THEMES.indexOf(now) % 7)} alt="" /><ItemIcon id={`sigil-${formOf(g, now.id)}`} size={150} /><h3>{now.name}</h3></div>
      <div className="order"><HabitIcon name="tab-today" size={46} /><div><h3>{w.says}</h3><div className="tolls"><span className="steps10 teal" role="img" aria-label={tr('{n} of {max}', { n: w.n, max: w.need })}>{Array.from({ length: w.need }, (_, i) => <i key={i} className={i < w.n ? 'on' : ''} />)}</span><b aria-hidden>{w.n}/{w.need}</b></div></div>
        {!w.done && WHERE[w.aim] && <PixelButton main onClick={() => go(WHERE[w.aim]!)}>{tr('Go@there')}</PixelButton>}</div>
      <p className="says" role="status">{w.done ? tr('Won! A new challenge begins on Monday.') : w.days > 1 ? tr('{n} day left|{n} days left', { n: w.days }) : tr('Last day')}</p></section>
    <section className="craft sigils"><h2><ItemIcon id={`sigil-${formOf(g, at)}`} size={28} /><span>{tr('Sigils')}</span><small>{THEMES.filter(x => hasSigil(g, x.id)).length}/{THEMES.length}</small></h2>
      <Nameplate p={{ ...p, worn: { ...p.worn, sigil: formOf(g, at) } }} />
      <div className="chosen"><p><b>{pick.name}</b>{!has && <small>{wait ? tr('In {n} week|In {n} weeks', { n: wait }) : tr('This week')}</small>}</p>{has && <PixelButton main={!on} onClick={() => { play(x => wearSigil(x, at)); sfx('equip') }}>{on ? tr('Take off') : tr('Wear it')}</PixelButton>}</div>
      <div className="sigil-rack" role="radiogroup" aria-label={tr('Sigils')}>{THEMES.map(x => <button key={x.id} role="radio" aria-checked={x.id === at} className={hasSigil(g, x.id) ? 'has' : ''} aria-label={hasSigil(g, x.id) ? x.name : tr('{what}, not found yet', { what: x.name })} onClick={() => setAt(x.id)}><ItemIcon id={`sigil-${formOf(g, x.id)}`} size={62} />{g.weekly?.wear === x.id && <i aria-hidden />}</button>)}</div></section>
    <Chase g={g} v={v} set="weekly" motion={s.settings.motion} />
  </>
}
