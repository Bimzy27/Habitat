import { useEffect, useRef } from 'react'
import { burst } from '../../components/juice'
import { jewelsOf, nextGem, roomFor, setGem, type Setting } from '../rules/jewels'
import { gemsOf } from '../rules/purse'
import type { Game } from '../rules/types'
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
