import { Gives, Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { nextDrill } from '../rules/drills'
import { STANCE, weakAt } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { View } from '../rules/types'
import { Bar, Chest, Count, ItemIcon } from './bits'
import { Weak } from './Stances'
import { locale, tr, tx } from '../../lib/words'

const FOES = import.meta.glob<string>('../../assets/pieces/boss*-[45].webp', { eager: true, import: 'default', query: '?url' }), W = TUNING.wave
export const foe = (realm: number, strikes?: boolean) => FOES[`../../assets/pieces/boss${realm}-${strikes ? 5 : 4}.webp`]
/** The face of a realm's boss, cut close. */
const Face = ({ realm, on, gone }: { realm: number; on?: boolean; gone?: boolean }) => <span className={'bossface' + (on ? ' on' : gone ? ' gone' : '')}><img src={foe(realm)} alt="" />{gone && <i />}</span>
/** Power as short as it can be while two that are close can still be told apart. */
const short = (n: number) => n < 1e6 ? n.toLocaleString(locale) : new Intl.NumberFormat(locale, { notation: 'compact', maximumSignificantDigits: 4 }).format(n)

/** The five times a boss is met before it falls for good, and what lies behind it. */
function Ahead({ v }: { v: View }) {
  const start = Math.floor((v.wave - 1) / W.perFall) * W.perFall, next = Math.ceil(v.wave / W.perBoss) * W.perBoss, realm = W.perFall * W.fallsPerRealm, after = (Math.floor((v.wave - 1) / realm) + 1) * realm + 1
  const signs: [number, string][] = [[start + W.perFall, tr('Falls for good')], [after, tr('Next realm')]]; if (v.next?.wave && v.next.wave > v.best) signs.push([v.next.wave, v.next.name]); const drill = nextDrill(v.best); if (drill) signs.push([drill.opens, tr('Trainer: {what}', { what: drill.name })]); signs.sort((a, b) => a[0] - b[0])
  return <><ul className="weak"><Weak to={weakAt(v.at.wave)}>{tr('Weakness of this wave')}</Weak>{!v.boss && <Weak to={weakAt(next)}>{tr('Weakness of {foe}', { foe: v.foe })}</Weak>}</ul><ol className="meets">{Array.from({ length: W.perFall / W.perBoss }, (_, i) => { const at = start + (i + 1) * W.perBoss, last = at === start + W.perFall
    return <li key={at} aria-current={at === next || undefined}>{last ? <Chest grade="boss" size={44} /> : <Face realm={v.realm} on={at === next} gone={at < next} />}<b>{at.toLocaleString(locale)}</b><span className="sr">{last ? tr('Falls for good') : at < next ? tr('Beaten') : at === next ? tr('Next') : tr('Comes back')}</span></li> })}</ol>
    <ul className="signs">{signs.map(([n, name]) => <li key={name}><span>{tr('Wave {n}', { n })}</span><b>{name}</b></li>)}</ul></>
}
/** Where he is on the way to the next boss, and how he stands against it. */
export function Road({ v }: { v: View }) {
  const step = (v.at.wave - 1) % W.perBoss, next = Math.ceil(v.wave / W.perBoss) * W.perBoss
  return <>
    <Hint className="road" say={`${tr('Wave {n}, boss at wave {boss}', { n: v.at.wave, boss: next })}. ${tr('Weakness of this wave')}: ${STANCE[weakAt(v.at.wave)].name}`} title={v.foe} tip={<Ahead v={v} />}>
      <b>{tx('Wave {n}', { n: <Count key="n" to={v.at.wave} /> })}</b>
      <ItemIcon id={`stance-${weakAt(v.at.wave)}`} size={26} />
      <span className="links" aria-hidden>{Array.from({ length: W.perBoss - 1 }, (_, i) => <i key={i} className={i < step ? 'on' : i === step ? 'on now' : ''} />)}</span>
      <Face realm={v.realm} on={v.boss} />
    </Hint>
    {v.duel && <div className="duel">
      <div><Bar kind="life" value={v.duel.you} max={1} label={tr('Your health')} /><span><b>{tr('You')}</b> <small>{short(v.power)}</small></span></div>
      <div><Bar kind="boss" value={v.duel.foe} max={1} label={tr('Strength left in {foe}', { foe: v.foe })} /><span><b>{v.foe}</b> <small>{short(v.must)}</small></span></div>
    </div>}
    {v.down && <Hint className="odds" say={tr('Your power {n}, {foe} needs {m}', { n: short(v.power), foe: v.foe, m: short(v.must) })} title={tr('To beat {foe}', { foe: v.foe })} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={46} />, big: tr('Finish habits'), small: tr('Each one wounds the boss, and the wound stays') }, { art: <ItemIcon id="runeblade" size={46} />, big: tr('Grow stronger'), small: tr('Gear, trainer and talents raise your power') }]} />}>
      <span><span>{tr('You')} <b>{short(v.power)}</b></span><span>{v.foe} <b>{short(v.must)}</b></span><i className="q" aria-hidden>?</i></span>
      <Bar kind="xp" value={Math.min(v.power, v.must)} max={v.must} label={tr('Power')} />
    </Hint>}
  </>
}
