import { Hint } from '../../components/Hint'
import { num, tr } from '../../lib/words'
import { helpsWith } from '../rules/tree'
import type { Game } from '../rules/types'
import { ItemIcon } from './bits'

/** The sign of Ascension: on every page its skill tree makes stronger, with what it does there behind a tap. Shows nothing until it does something. */
export function Ascended({ g, page }: { g: Game; page: string }) {
  const list = helpsWith(g, page); if (!list.length) return null
  return <Hint className="ascended" say={tr('What Ascension does here')} title={tr('From Ascension')} tip={<ul className="helps">{list.map(l => <li key={l}><ItemIcon id="ascension" size={24} /><span>{l}</span></li>)}</ul>}><ItemIcon id="ascension" size={30} />{tr('{n} bonus from Ascension|{n} bonuses from Ascension', { n: list.length })}</Hint>
}
/** How often he has ascended, beside his name. */
export const Rose = ({ n }: { n: number }) => n ? <span className="rose" role="img" aria-label={tr('Ascension {n}', { n: num(n) })}><ItemIcon id="ascension" size={24} />{num(n)}</span> : null
