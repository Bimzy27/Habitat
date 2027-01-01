import { pct, tr } from '../../lib/words'
import { plain, Plain } from './bits'

/** The mark of a filled Book of Deeds, beside a player's name. Each one has a shape of its own, so they can be told apart without colour: a page, a shut tome, an open one, and one in flames with a crown. */
export const sealOf = (at: number) => plain(`seal-${at}`)
export const Seal = ({ at, size = 20, off }: { at: number; size?: number; off?: boolean }) => sealOf(at) ? <Plain className={'seal' + (off ? ' off' : '')} id={`seal-${at}`} size={size} /> : null
export const sealSays = (at: number) => at ? tr('Book of Deeds {p} full', { p: pct(at / 100) }) : ''
