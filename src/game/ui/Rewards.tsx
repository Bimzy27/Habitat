import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import type { Reward } from '../rules/types'
import { itemPower, open, wear } from '../rules/game'
import { ITEM, NOUN } from '../rules/items'
import { Chest, Coin, ItemIcon, PixelButton, RARITY, tint } from './bits'
import { play, useArt } from './useGame'

/** Opens rewards one after another. The reward is saved the moment it opens, so closing early loses nothing. */
export function Rewards({ s, list, realm, onClose }: { s: State; list: Reward[]; realm: number; onClose: () => void }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(false), art = useArt(), r = list[i], loot = s.game.loot[r.id], items = loot?.items ?? []
  useEffect(() => { play(g => open(g, r, Date.now())); setShown(false); const h = setTimeout(() => setShown(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750); return () => clearTimeout(h) }, [r.id])
  const best = [...items].sort((a, b) => itemPower(ITEM[b]) - itemPower(ITEM[a]))[0], on = items.length > 0 && items.every(id => s.game.worn[ITEM[id].slot] === id)
  const next = () => i + 1 < list.length ? setI(i + 1) : onClose()
  return <Sheet title={r.grade === 'boss' ? `${r.title} falls` : r.title} onClose={onClose}>
    <div className="game loot" style={tint(art, realm)}>
      <p className="why">{r.why}</p>
      {!shown || !loot ? <div className="opening"><Chest grade={r.grade} size={144} /></div> : <>
        <ul className={items.length > 1 ? 'many' : 'one'} style={best ? { ['--r' as string]: RARITY[ITEM[best].rarity].color } : undefined} aria-live="polite">
          {items.map(id => <li key={id} style={{ ['--r' as string]: RARITY[ITEM[id].rarity].color }}><ItemIcon id={id} size={items.length > 1 ? 84 : 132} /><strong>{ITEM[id].name}</strong><span>{RARITY[ITEM[id].rarity].name} {NOUN[ITEM[id].slot]}, {itemPower(ITEM[id])} power</span></li>)}
          {!items.length && <li><Coin size={84} /><strong>A purse of gold</strong><span>You have found everything here so far</span></li>}
        </ul>
        <p className="gold"><Coin />+{loot.gold.toLocaleString()} gold</p>
        <div className="prow">
          {items.length > 0 && !on && <PixelButton main={i + 1 >= list.length} onClick={() => play(g => items.reduce((x, id) => wear(x, ITEM[id].slot, id), g))}>{items.length > 1 ? 'Wear the set' : 'Wear it'}</PixelButton>}
          {(i + 1 < list.length || on || !items.length) && <PixelButton main onClick={next}>{i + 1 < list.length ? `Open next (${list.length - i - 1})` : 'Done'}</PixelButton>}
          {i + 1 >= list.length && !on && items.length > 0 && <PixelButton onClick={onClose}>Keep in bag</PixelButton>}
        </div></>}
    </div>
  </Sheet>
}
