import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { Ask, Gives } from '../../components/Hint'
import { burst, punch } from '../../components/juice'
import { Sheet } from '../../components/ui'
import { get } from '../../lib/store'
import { chapterName, HEIRS, heirCost, heirOpen, isFull, loose, offers, pass, startWave, swear, told, type Vow, VOW, vowsAtOnce } from '../rules/chapters'
import { ascend, view } from '../rules/game'
import { feathered } from '../rules/layers'
import { TUNING } from '../rules/tuning'
import type { Game, Reward, View } from '../rules/types'
import { Bar, Chest, Count, ItemIcon, PixelButton, realmStill, tint } from './bits'
import { Rewards } from './Rewards'
import { play, useArt } from './useGame'
import { locale, num, pct, tr } from '../../lib/words'
import { sfx } from '../../lib/sound'

const Feather = ({ size = 18 }: { size?: number }) => <ItemIcon id="layer-feathers" size={size} />
const Says = ({ v }: { v: Vow }) => <span className="says"><b>{v.name}</b><small className="up">{v.gain}</small><small className="down">{v.price}</small></span>

/** The vows to choose from. Nothing is sworn by itself: a chapter can go without one. */
function Oaths({ list, many, on, set }: { list: Vow[]; many: number; on: string[]; set: (ids: string[]) => void }) {
  const tap = (id: string) => set(on.includes(id) ? on.filter(x => x !== id) : [...on, id].slice(-many))
  return <><h3>{many > 1 ? tr('Choose up to {n} vows', { n: many }) : tr('Choose a vow')}</h3><ul className="oaths">{list.map(v => <li key={v.id}><button aria-pressed={on.includes(v.id)} onClick={() => tap(v.id)}><ItemIcon id={v.icon} size={46} /><Says v={v} /></button></li>)}</ul></>
}
export function Feathers({ s, g, v }: { s: State; g: Game; v: View }) {
  const [ask, setAsk] = useState<'go' | 'vow' | null>(null), [on, setOn] = useState<string[]>([]), [won, setWon] = useState<Reward[] | null>(null), art = useArt(), effort = v.full * TUNING.fullDay, full = isFull({ d: v.told }), left = loose(g)
  const purse = useRef<HTMLElement>(null), was = useRef(left); useEffect(() => { if (left > was.current && !won) { punch(purse.current, 1.3, 520); burst(purse.current, { n: 18, reach: 90, size: 16 }); was.current = left } else if (left < was.current) was.current = left }, [left, won])
  const go = () => { sfx('surge'); sfx('gate', { wait: .3 }); play(x => ascend(x, today(), on)); setAsk(null); setOn([]); const x = get().game, chest = view(x, [], today()).rewards.filter(r => r.id === `chapter-${x.climb - 1}`); if (chest.length) setWon(chest) }
  const tiers = TUNING.heirTiers.map((t, i) => ({ ...t, i, list: HEIRS.filter(h => h.tier === i) })), next = tiers.find(t => t.list.some(h => !heirOpen(g, h.id)))
  return <>
    <div className="panel chapter"><h3>{chapterName(g.climb)}</h3>
      {g.vow?.length ? g.vow.map(id => VOW[id] && <div className="oath" key={id}><ItemIcon id={VOW[id].icon} size={46} /><Says v={VOW[id]} /></div>) : g.climb > 0 && <div className="prow"><PixelButton main onClick={() => setAsk('vow')}>{tr('Choose a vow')}</PixelButton></div>}
    </div>
    <div className="panel center"><b className="huge green">+{num(v.ascend)}</b><small>{tr('feathers if you set out again now')}</small>
      <div className="barnum"><Bar kind="wave" value={Math.min(TUNING.feathers.full, Math.floor(v.told))} max={TUNING.feathers.full} label={tr('Full chapter')} /><small>{tr('{n} of {max}', { n: Math.min(TUNING.feathers.full, Math.floor(v.told)), max: TUNING.feathers.full })}</small><Ask say={tr('Full chapter')} title={tr('Full chapter')} tip={<Gives list={[{ art: <Chest grade="streak" size={48} />, big: tr('{n} full day|{n} full days', { n: TUNING.feathers.full }), small: tr('of habits leave a chest') }, { art: <ItemIcon id="relic-heart" size={46} />, big: tr('A find, a relic'), small: tr('in every one') }, { art: <Feather size={46} />, big: tr('Higher waves'), small: tr('bring more feathers') }]} />} /></div>
      <div className="prow"><PixelButton main={full} disabled={v.ascend < 1} onClick={() => setAsk('go')}>{tr('Set out again')}</PixelButton></div></div>
    <section><h2><Feather size={30} />{tr('Heirlooms')}<span className="loose" ref={purse as never} aria-label={tr('{n} feather to spend|{n} feathers to spend', { n: left })}><Feather size={22} /><Count to={left} bump /></span></h2>
      <p className="cap"><Feather size={22} /><span>{tr('{n} feather ever found|{n} feathers ever found', { n: g.feathers })}</span><b>{tr('+{p} attributes', { p: pct(feathered(g.feathers) - 1) })}</b></p>
      <ul className="rows heirs">{tiers.flatMap(t => t.list).filter(h => heirOpen(g, h.id)).map(h => { const n = g.heirs?.[h.id] ?? 0, cost = heirCost(h.id, n); return <li key={h.id}><ItemIcon id={h.icon} size={44} /><div className="wide"><b>{h.name} {n}/{h.max}</b>{n > 0 && <small>{h.effect(n)}</small>}{n < h.max && <small className="green">{h.effect(n + 1)}</small>}</div>{n < h.max ? <PixelButton spark label={`${h.name}, ${tr('{n} feather|{n} feathers', { n: cost })}`} disabled={left < cost} onClick={() => play(x => pass(x, h.id))}><Feather />{cost.toLocaleString(locale)}</PixelButton> : <span className="wait">{tr('Done')}</span>}</li> })}
        {next && <li className="shut"><ItemIcon id="lock" size={40} /><div className="wide"><b>{tr('{n} more heirloom|{n} more heirlooms', { n: next.list.length })}</b><Bar kind="xp" value={told(g)} max={next.after} label={tr('Way there')} /><small>{tr('after {n} full chapter|after {n} full chapters', { n: next.after })}</small></div></li>}</ul></section>
    {ask && <Sheet title={chapterName(g.climb + (ask === 'go' ? 1 : 0))} onClose={() => setAsk(null)} foot={<div className="game prow">{ask === 'go' ? <PixelButton main onClick={go}>{tr('Set out from wave {n}', { n: startWave(g) })}</PixelButton> : <PixelButton main disabled={!on.length} onClick={() => { sfx('spell-gym'); play(x => swear(x, on, effort)); setAsk(null); setOn([]) }}>{tr('Swear it')}</PixelButton>}<PixelButton onClick={() => setAsk(null)}>{tr('Not yet')}</PixelButton></div>}>
      <div className="game itemview" style={tint(art, v.realm)}>
        {ask === 'go' && <><div className="gives"><div><Feather size={52} /><b>+{num(v.ascend)}</b><small>{tr('Feathers')}</small></div><div className={full ? '' : 'dimmed'}><Chest grade="streak" size={56} /><b>{full ? tr('Chest@reward') : tr('No chest')}</b><small>{full ? tr('a find and a relic') : tr('from {n} full days', { n: TUNING.feathers.full })}</small></div></div></>}
        <Oaths list={offers(g, effort, g.climb + (ask === 'go' ? 1 : 0))} many={vowsAtOnce(effort)} on={on} set={setOn} />
        {ask === 'go' && <dl className="trade"><div><dt>{tr('Starts over')}</dt><dd>{tr('Wave')}</dd><dd>{tr('Training')}</dd></div><div className="keep"><dt>{tr('Stays')}</dt><dd>{tr('Level, talents')}</dd><dd>{tr('Gear, gold, relics')}</dd><dd>{tr('Professions, workshop')}</dd></div></dl>}
      </div></Sheet>}
    {won && <Rewards s={s} list={won} realm={v.realm} picture={realmStill(v.realm)} onClose={() => setWon(null)} />}
  </>
}
