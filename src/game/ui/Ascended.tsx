import { Gives, Hint } from '../../components/Hint'
import { num, tr } from '../../lib/words'
import { helpsWith } from '../rules/tree'
import type { Game } from '../rules/types'
import { ItemIcon } from './bits'

/** The sign of Ascension: on every page its skill tree makes stronger, with what it does there behind a tap. Shows nothing until it does something. */
export function Ascended({ g, page }: { g: Game; page: string }) {
  const list = helpsWith(g, page); if (!list.length) return null
  return <Hint className="ascended" say={tr('What Ascension does here')} title={tr('From Ascension')} tip={<ul className="helps">{list.map(l => <li key={l}><ItemIcon id="ascension" size={24} /><span>{l}</span></li>)}</ul>}><ItemIcon id="ascension" size={30} />{tr('{n} bonus from Ascension|{n} bonuses from Ascension', { n: list.length })}</Hint>
}
/** How often he has ascended, beside his name. A tap says what the sign is. */
export function Rose({ n }: { n: number }) {
  if (!n) return null
  const says = tr('You have ascended {n} time|You have ascended {n} times', { n })
  return <Hint className="rose" say={says} title={tr('Ascension')} what={tr('Start the waves over and come back stronger')} tip={<Gives list={[{ art: <ItemIcon id="ascension" size={46} />, big: says }]} />}><ItemIcon id="ascension" size={24} />{num(n)}</Hint>
}
