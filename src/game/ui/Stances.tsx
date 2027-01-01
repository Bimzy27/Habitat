import { type ReactNode, useState } from 'react'
import { ChevronRight, ChevronsRight } from 'lucide-react'
import { Gives, Hint } from '../../components/Hint'
import { burst } from '../../components/juice'
import { ITEM } from '../rules/items'
import { spellAll } from '../rules/game'
import { gather } from '../rules/layers'
import { attune, DOES, runeWorth } from '../rules/runes'
import { effectOf, learn, sayKind, type SpellView, starsAt, teachers } from '../rules/spells'
import { SPOILS } from '../rules/spoils'
import { SCHOOL, type School } from '../rules/stats'
import { STANCE, STANCES, type StanceId } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { today } from '../../lib/dates'
import { HabitIcon, Sheet } from '../../components/ui'
import { Bar, ItemIcon, PixelButton } from './bits'
import { Level } from './Signs'
import { short } from './Nameplate'
import { play } from './useGame'
import { num, tr } from '../../lib/words'
import './stances.css'

/** The three stances side by side, each with what he is worth in it. A tap looks at one: which one he fights in follows from the enemy. */
export const Stances = ({ v, at, onPick, note }: { v: View; at: StanceId; onPick: (s: StanceId) => void; note?: (s: StanceId) => ReactNode }) => <div className="stances" role="tablist" aria-label={tr('Stances')}>{STANCES.map(x => <button key={x.id} role="tab" aria-selected={x.id === at} onClick={() => onPick(x.id)}><ItemIcon id={`stance-${x.id}`} size={34} /><span><b>{x.name}</b><small>{note ? note(x.id) : short(v.stances[x.id].power)}</small></span></button>)}</div>
/** How the weaknesses work, on a tap. */
export const StanceTip = ({ now }: { now: StanceId }) => <><ul className="ways">{STANCES.map(x => <li key={x.id} className={x.id === now ? 'on' : ''} aria-current={x.id === now || undefined}><ItemIcon id={`stance-${x.id}`} size={42} /><span><b>{x.name}</b><small>{x.arms}</small><small className="foes">{x.foes}</small></span></li>)}</ul><p className="mid">{tr('Your hero switches weapons automatically, so keep all three strong')}</p></>
/** What someone is weak to: the emblem and the word. */
export const Weak = ({ to, children }: { to: StanceId; children: ReactNode }) => <li><span>{children}</span><b><ItemIcon id={`stance-${to}`} size={24} />{STANCE[to].name}</b></li>

const MAX = TUNING.spells.max / TUNING.spells.star
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={tr('{n} star|{n} stars', { n })}>{Array.from({ length: MAX }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
const Scroll = ({ n }: { n: number }) => <><ItemIcon id="scroll" size={22} />{num(n)}</>

/** The elements for one spell: each says what it adds, and either what it costs or that it is on. */
function Elements({ x, g, onClose }: { x: SpellView; g: Game; onClose: () => void }) {
  const { spell: s, runes, rune, stars, level } = x, pick = (school: School) => { play(y => attune(y, s.id, level, school)); burst(document.querySelector('.element .art1'), { n: 26, reach: 120, ring: true }) }
  return <Sheet title={tr('Element')} onClose={onClose}><div className={`game itemview element${rune ? ` el-${rune}` : ''}`}>
    <span className="art1"><ItemIcon id={`spell-${s.id}`} size={84} />{rune && <ItemIcon key={rune} id={`rune-${rune}`} size={44} />}</span><h3>{s.name}</h3>
    <ul>{runes!.map(r => { const { cost: c } = r; return <li key={r.school} className={r.on ? 'on' : ''}><ItemIcon id={`rune-${r.school}`} size={48} hidden={!r.learnt && !r.can} /><span className="wide"><b>{SCHOOL[r.school]}</b><small>{sayKind(DOES[r.school], runeWorth(r.school, stars))}</small></span>
      {r.on ? <em>{tr('Active')}</em> : <PixelButton spark main={!r.learnt} disabled={!r.learnt && !r.can} label={r.learnt ? `${tr('Use')}: ${SCHOOL[r.school]}` : `${SCHOOL[r.school]}: ${num(c.has)}/${num(c.n)} ${SPOILS[c.realm].name}`} onClick={() => pick(r.school)}>{r.learnt ? tr('Use') : <><ItemIcon id={SPOILS[c.realm].id} size={26} />{num(Math.min(c.has, c.n))}/{num(c.n)}</>}</PixelButton>}</li> })}</ul>
  </div></Sheet>
}
function Row({ x, g, v }: { x: SpellView; g: Game; v: View }) {
  const [open, setOpen] = useState(false)
  const { spell: s, level, stars, cost } = x, arms = teachers(s.id), next = (stars + 1) * TUNING.spells.star
  if (!x.known) return <li className="unmet"><ItemIcon id={`spell-${s.id}`} size={56} hidden /><div className="wide"><b>{s.name}</b><small>{tr('Learned from')}</small><span className="arms">{arms.map(a => <ItemIcon key={a} id={a} size={30} hidden />)}<span className="sr">{arms.map(a => ITEM[a].name).join(', ')}</span></span></div></li>
  return <li className={`${stars >= MAX ? 'full' : ''}${x.rune ? ` el-${x.rune}` : ''}`}>
    <Hint className="art1" say={s.name} title={s.name} tip={<><p className="lore">{s.about}</p><Gives list={[{ art: <ItemIcon id={`spell-${s.id}`} size={48} />, big: tr('Level {n}', { n: level }), small: effectOf(s, level) }, ...(level < TUNING.spells.max ? [{ art: <Stars n={starsAt(next)} />, big: tr('Level {n}', { n: next }), small: effectOf(s, next) }] : [])]} /></>}><ItemIcon id={`spell-${s.id}`} size={56} /></Hint>
    <div className="wide"><b className="signs">{s.name}<Level n={level} /></b><Stars n={stars} /><small>{effectOf(s, level)}</small>{level < TUNING.spells.max && <Bar kind="xp" value={level % TUNING.spells.star} max={TUNING.spells.star} label={tr('{n} level to the next star|{n} levels to the next star', { n: next - level })} />}
      {x.runes && g.hunt && <button className={`rune${x.runes.some(r => r.can) && !x.rune ? ' new' : ''}`} aria-label={`${s.name}, ${tr('Element')}: ${x.rune ? SCHOOL[x.rune] : tr('None yet')}`} onClick={() => setOpen(true)}>{x.rune ? <><ItemIcon id={`rune-${x.rune}`} size={28} />{SCHOOL[x.rune]}</> : <><span className="slots5" aria-hidden>{x.runes.map(r => <ItemIcon key={r.school} id={`rune-${r.school}`} size={22} hidden={!r.can} />)}</span></>}<ChevronRight size={18} aria-hidden /></button>}</div>{open && x.runes && <Elements x={x} g={g} onClose={() => setOpen(false)} />}
    {cost !== null && (x.cap ? <span className="wait">{tr('Lv {n}', { n: levelNeeded(level, v.level) })}</span> : <PixelButton spark disabled={!x.can} label={tr('Raise {what}', { what: s.name })} onClick={() => { if (starsAt(level + 1) > stars) burst(document.activeElement, { n: 22, reach: 110, ring: true }); play(y => learn(gather(y, today()), s.id)) }}><Scroll n={cost} /></PixelButton>)}
  </li>
}
/** The hero's level at which a spell may go past this one. */
const levelNeeded = (level: number, from: number) => { let n = from; while (TUNING.cap.spell(n) <= level) n++; return n }

/** The page of all spells: the ones of one stance, and where more come from. */
export function Spells({ g, v, at, onPick }: { g: Game; v: View; at: StanceId; onPick: (s: StanceId) => void }) {
  const mine = v.spells.filter(x => x.spell.stance === at), known = (s: StanceId) => { const l = v.spells.filter(x => x.spell.stance === s); return `${l.filter(x => x.known).length}/${l.length}` }
  return <>
    <Hint className="scrolls" say={tr('{n} scroll|{n} scrolls', { n: v.scrolls })} title={tr('Scrolls')} what={tr('Scrolls level up your spells')} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={46} />, big: `+${Math.floor(TUNING.fullDay / TUNING.spells.effort)}`, small: tr('for a full day of habits') }, { art: <ItemIcon id="runeblade" size={46} />, big: `+${TUNING.spells.weapon}`, small: tr('for every new weapon you find') }]} />}><ItemIcon id="scroll" size={34} /><b>{num(v.scrolls)}</b><ChevronsRight size={18} aria-hidden /><Stars n={1} /></Hint>
    <Stances v={v} at={at} onPick={onPick} note={known} />
    <ul className="rows spells">{[...mine].sort((a, b) => +b.known - +a.known).map(x => <Row key={x.spell.id} x={x} g={g} v={v} />)}</ul>
    {v.ready.spells && <div className="prow"><PixelButton main spark onClick={() => play(x => spellAll(x, today()))}>{tr('Spend all for me')}</PixelButton></div>}
  </>
}
