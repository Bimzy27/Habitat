import { useEffect, useRef } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Go } from '../../App'
import { burst } from '../../components/juice'
import { jewelsOf, nextGem, roomFor, setGem, type Setting } from '../rules/jewels'
import { gemsOf } from '../rules/purse'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { ItemIcon, PixelButton } from './bits'
import { play } from './useGame'
import { sfx, soon } from '../../lib/sound'
import { tr } from '../../lib/words'

/** A place for each gem, filled or still empty. */
export const Sockets = ({ what, n }: { what: Setting; n: number }) => <span className="sockets" role="img" aria-label={tr('{n} of {max} gems set', { n, max: roomFor(what) })}>{Array.from({ length: roomFor(what) }, (_, i) => <i key={i} className={i < n ? 'on' : ''}>{i < n && <ItemIcon id="gem" size={20} />}</i>)}</span>
/** The next gem, with its price. Nothing once every place is taken. */
export function SetGem({ g, what, name }: { g: Game; what: Setting; name: string }) {
  const ref = useRef<HTMLSpanElement>(null), cost = nextGem(g, what); useEffect(() => soon('gem'), []); if (cost === null) return null
  const set = () => { play(x => setGem(x, what, Date.now())); sfx('gem'); const l = ref.current?.closest('li, .collar')?.querySelectorAll('.sockets i'); burst(l?.[jewelsOf(g, what)] ?? ref.current, { n: 16, reach: 70, size: 15, ring: true, colors: ['#ff5c86', '#ffb3c6', '#ffd45c'] }) }
  return <span className="setgem" ref={ref}><PixelButton label={`${name}, ${tr('Set a gem')}, ${tr('{n} gem|{n} gems', { n: cost })}`} disabled={gemsOf(g) < cost} onClick={set}><span className="price"><ItemIcon id="gem" size={22} />{cost}</span></PixelButton></span>
}
/** On the page where gems come from: where they go. */
export function GemsGo({ g, v, go }: { g: Game; v: View; go: Go }) {
  const pets = v.pets.some(p => p.found), crafts = v.trades.some(t => t.open)
  return <><h2>{tr('What gems are for')}</h2><ul className="rows gemsgo">
    <li><button onClick={() => go('pets')}><ItemIcon id="layer-pets" size={48} /><span><b>{tr('Pets')}</b><small>{pets ? tr('Gems on its collar make a pet help more') : tr('Find your first pet, then give it a collar')}</small></span><ChevronRight size={22} /></button></li>
    <li><button disabled={!crafts} onClick={() => go('trades')}><ItemIcon id={crafts ? `jewel-${v.trades.find(t => t.open && nextGem(g, t.id) !== null)?.id ?? 'mine'}` : 'lock'} size={48} /><span><b>{tr('Professions')}</b><small>{crafts ? tr('A jewel for each one, with a gift of its own') : tr('Wave {n}', { n: TUNING.opens.mine })}</small></span><ChevronRight size={22} /></button></li>
  </ul></>
}
