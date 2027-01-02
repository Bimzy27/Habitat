import { X } from 'lucide-react'
import type { Tab } from '../../App'
import { today } from '../../lib/dates'
import { push } from '../../lib/notes'
import { sfx } from '../../lib/sound'
import { get } from '../../lib/store'
import { touch } from '../../lib/touch'
import { way } from '../../lib/trail'
import { tr } from '../../lib/words'
import { chaseOf } from '../rules/chase'
import { trying, wear } from '../rules/game'
import { ITEM } from '../rules/items'
import { ItemIcon, RARITY } from './bits'
import { toSet } from './spot'
import { equip } from './useGame'
import './feel.css'

interface Find { art: string; name: string; /** What kind of thing it is, or what it brings. */ says: string; color?: string; act?: { label: string; go: () => void } }
/** A small card instead of a line of text: the picture, its name in the colour of its quality, and the one thing to do with it. */
function Card({ art, name, says, color, act, close }: Find & { close: () => void }) {
  return <div className="game newfind" style={color ? { ['--q' as string]: color } : undefined}><ItemIcon id={art} size={54} /><p><b>{name}</b><small>{says}</small></p>
    {act && <button className="wearit" onClick={() => { close(); act.go() }}>{act.label}</button>}<button className="icon-btn" aria-label={tr('Close')} onClick={close}><X size={18} /></button></div>
}
/** News of the game. It waits its turn, and never comes between two habits (lib/notes.ts). */
export const news = (f: Find) => { push({ game: true, card: close => <Card {...f} close={close} /> }); sfx('found-3', { wait: .1 }); touch('heavy') }
/** The button that leads to a page. */
export const see = (tab: Tab): Find['act'] => ({ label: tr('See it'), go: () => way.go(tab) })

/** Chased items that were just found. Whoever gets stronger with one puts it on right here, the others stand in the Book of Deeds. */
export function found(ids: string[]) {
  if (ids.length > 2) return news({ art: 'of-tome', name: tr('{n} new items', { n: ids.length }), says: tr('Book of Deeds'), act: { label: tr('See it'), go: () => { toSet(); way.go('book') } } })
  const g = get().game, score = trying(g, today()), now = score(g.worn)
  for (const id of ids) {
    const item = ITEM[id], q = RARITY[item.rarity], better = score(wear(g, id).worn) > now
    news({ art: id, name: item.name, says: q.name, color: q.color, act: better ? { label: tr('Wear it'), go: () => equip(x => wear(x, id)) } : { label: tr('See it'), go: () => { toSet(chaseOf(id)?.set); way.go('book') } } })
  }
}
