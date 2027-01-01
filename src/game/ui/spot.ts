import type { ChaseId } from '../rules/items'
import type { TradeId } from '../rules/types'

/** Where a page opens when another one leads to it: the set in the Book of Deeds, the profession. Not saved, so the app starts on the plain pages. */
export const spot: { book: 'deeds' | 'sets'; set?: ChaseId; trade?: TradeId; ascend?: boolean } = { book: 'deeds' }
/** Before going to the book: open it at the item sets, on one of them if it is known. */
export const toSet = (set?: ChaseId) => { spot.book = 'sets'; spot.set = set }
