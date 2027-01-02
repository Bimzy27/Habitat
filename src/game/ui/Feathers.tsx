import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Hint, Steps } from '../../components/Hint'
import { HabitIcon, Sheet } from '../../components/ui'
import { get } from '../../lib/store'
import { chapterName, isFull, offers, startWave, swear, timeToGo, type Vow, VOW, vowsAtOnce } from '../rules/chapters'
import { ascend, view } from '../rules/game'
import { canGrow } from '../rules/tree'
import { TUNING } from '../rules/tuning'
import type { Game, Reward, View } from '../rules/types'
import { Bar, Chest, ItemIcon, PixelButton, realmStill, tint } from './bits'
import { Rewards } from './Rewards'
import { Rising } from './Rising'
import { spot } from './spot'
import { Tree } from './Tree'
import { play, useArt } from './useGame'
import { num, tr } from '../../lib/words'
import { isStill } from '../../components/juice'
import { sfx } from '../../lib/sound'
import { touch } from '../../lib/touch'
import { recall, remember } from '../../lib/trail'

const Feather = ({ size = 18 }: { size?: number }) => <ItemIcon id="layer-feathers" size={size} />
const Says = ({ v }: { v: Vow }) => <span className="says"><b>{v.name}</b><small className="up">{v.gain}</small><small className="down">{v.price}</small></span>

/** The vows to choose from. Nothing is sworn by itself: a chapter can go without one. */
function Oaths({ list, many, on, set }: { list: Vow[]; many: number; on: string[]; set: (ids: string[]) => void }) {
  const tap = (id: string) => set(on.includes(id) ? on.filter(x => x !== id) : [...on, id].slice(-many))
  return <><h3>{many > 1 ? tr('Choose up to {n} vows', { n: many }) : tr('Choose a vow')}</h3><ul className="oaths">{list.map(v => <li key={v.id}><button aria-pressed={on.includes(v.id)} onClick={() => tap(v.id)}><ItemIcon id={v.icon} size={46} /><Says v={v} /></button></li>)}</ul><p className="dim">{tr('Under a vow your progress comes in jumps: fast on some days, slow on others')}</p></>
}
export function Feathers({ s, g, v }: { s: State; g: Game; v: View }) {
  const [ask, setAsk] = useState<'go' | 'vow' | null>(null), [on, setOn] = useState<string[]>([]), [won, setWon] = useState<Reward[] | null>(null), [rise, setRise] = useState<{ from: number; to: number; realm: number; feathers: number; climb: number } | null>(null), art = useArt(), full = isFull({ d: v.told }), [tab, setTab] = useState<'tree' | 'chapter'>(() => recall('feathers') ?? (!spot.ascend && (g.tree?.length || canGrow(g)) ? 'tree' : 'chapter'))
  useEffect(() => { spot.ascend = false }, []); useEffect(() => remember('feathers', tab), [tab])
  const list = offers(g, g.climb + (ask === 'go' ? 1 : 0))
  const landed = () => { setRise(null); const x = get().game, chest = view(x, [], today()).rewards.filter(r => r.id === `chapter-${x.climb - 1}`); if (chest.length) setWon(chest); else setTab('tree') }
  const go = () => { const from = { from: v.wave, realm: v.realm, feathers: v.ascend }; play(x => ascend(x, today(), on)); setAsk(null); setOn([]); if (isStill()) { sfx('surge'); sfx('gate', { wait: .3 }); touch('proud'); landed() } else setRise({ ...from, to: get().game.run.wave, climb: get().game.climb }) }
  return <>
    <div className="slots two-tabs" role="tablist" aria-label={tr('Ascension')}>{([['tree', tr('Skill tree')], ['chapter', tr('Ascend')]] as const).map(([k, name]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{name}</button>)}</div>
    {tab === 'tree' ? <Tree g={g} v={v} /> : <>
    <div className="panel chapter"><div className="risen"><ItemIcon id="ascension" size={64} /><h3>{chapterName(g.climb)}</h3><Hint className="ask" first="ascension" say={tr('How Ascension works')} title={tr('How Ascension works')} tip={<Steps list={[{ art: <Feather size={44} />, big: tr('Earn feathers'), small: tr('a day with every habit done brings some, and more on higher waves') }, { art: <ItemIcon id="ascension" size={46} />, big: tr('Ascend'), small: tr('you get the feathers. Waves and training start over, everything else stays') }, { art: <ItemIcon id="skill-fury" size={46} />, big: tr('Buy skills'), small: tr('feathers pay for skills that stay for good') }]} />}>?</Hint></div>
      {g.vow?.length ? g.vow.map(id => VOW[id] && <div className="oath" key={id}><ItemIcon id={VOW[id].icon} size={46} /><Says v={VOW[id]} /></div>) : g.climb > 0 && offers(g, g.climb).length > 0 && <div className="prow"><PixelButton main onClick={() => setAsk('vow')}>{tr('Choose a vow')}</PixelButton></div>}
    </div>
    <div className="panel center"><b className="huge green">+{num(v.ascend)}</b><small>{v.ascend < 1 ? tr('a full day of habits brings feathers') : tr('feathers if you ascend now')}</small>
      <div className="barnum"><Bar kind="wave" value={Math.min(TUNING.feathers.full, Math.floor(v.told))} max={TUNING.feathers.full} label={tr('Bonus chest')} /><small>{tr('{n} of {max} full days', { n: Math.min(TUNING.feathers.full, Math.floor(v.told)), max: TUNING.feathers.full })}</small><Ask say={tr('Bonus chest')} title={tr('Bonus chest')} tip={<Steps list={[{ art: <HabitIcon name="tab-habits" size={44} />, big: tr('Do every habit on {n} days', { n: TUNING.feathers.full }), small: tr('each of those days fills the bar') }, { art: <Chest grade="streak" size={44} />, big: tr('Then ascend for a chest'), small: tr('gear, a relic and gold are inside. Go sooner and you get only the feathers') }]} />} /></div>
      <div className="prow"><PixelButton main={timeToGo(g, v.told)} disabled={v.ascend < 1} onClick={() => setAsk('go')}><ItemIcon id="ascension" size={26} />{tr('Ascend')}</PixelButton></div></div>
    </>}
    {ask && <Sheet title={chapterName(g.climb + (ask === 'go' ? 1 : 0))} onClose={() => setAsk(null)} foot={<div className="game prow">{ask === 'go' ? <PixelButton main onClick={go}>{tr('Ascend')}</PixelButton> : <PixelButton main disabled={!on.length} onClick={() => { sfx('forge'); play(x => swear(x, on)); setAsk(null); setOn([]) }}>{tr('Swear it')}</PixelButton>}<PixelButton onClick={() => setAsk(null)}>{tr('Not yet')}</PixelButton></div>}>
      <div className="game itemview" style={tint(art, v.realm)}>
        {ask === 'go' && <><div className="gives"><div><Feather size={52} /><b>+{num(v.ascend)}</b><small>{tr('Feathers')}</small></div>{(full || g.climb > 0) && <div className={full ? '' : 'dimmed'}><Chest grade="streak" size={56} /><b>{full ? tr('Chest@reward') : tr('No chest')}</b><small>{full ? tr('gear and a relic') : tr('needs {n} full days', { n: TUNING.feathers.full })}</small></div>}</div></>}
        {list.length > 0 && <Oaths list={list} many={vowsAtOnce(g)} on={on} set={setOn} />}
        {ask === 'go' && <dl className="trade"><div><dt>{tr('Starts over')}</dt><dd>{tr('Back to wave {n}', { n: startWave(g) })}</dd><dd>{tr('Training')}</dd></div><div className="keep"><dt>{tr('Stays')}</dt><dd>{tr('Level, talents, skill tree')}</dd><dd>{tr('Gear, gold, relics')}</dd><dd>{tr('Professions, workshop')}</dd></div></dl>}
      </div></Sheet>}
    {rise && <Rising s={s} {...rise} onDone={landed} />}
    {won && <Rewards s={s} list={won} realm={v.realm} picture={realmStill(v.realm)} onClose={() => { setWon(null); setTab('tree') }} />}
  </>
}
