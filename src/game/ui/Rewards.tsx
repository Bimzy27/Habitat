import { useEffect, useState } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import type { Reward } from '../rules/types'
import { itemPower, open, wear, wearBest } from '../rules/game'
import { ITEM, NOUN, RELICS } from '../rules/items'
import { Chest, Coin, ItemIcon, PixelButton, RARITY, tint } from './bits'
import { play, useArt } from './useGame'

const relicLevel = (s: State, id: string) => Object.values(s.game.loot).filter(l => l.relic === id).length
function Relic({ s, id, size }: { s: State; id: string; size: number }) {
  const r = RELICS.find(x => x.id === id); if (!r) return null
  const n = relicLevel(s, id); return <li style={{ ['--r' as string]: '#7ff0c8' }}><ItemIcon id={`relic-${id}`} size={size} /><strong>{r.name}</strong><span>Relic, level {n}. {r.effect(n)}</span></li>
}
const Thing = ({ id, size }: { id: string; size: number }) => <li style={{ ['--r' as string]: RARITY[ITEM[id].rarity].color }}><ItemIcon id={id} size={size} /><strong>{ITEM[id].name}</strong><span>{RARITY[ITEM[id].rarity].name} {NOUN[ITEM[id].slot]}, {itemPower(ITEM[id])} power</span></li>

/** Opens rewards one after another. The reward is saved the moment it opens, so closing early loses nothing. */
export function Rewards({ s, list, realm, onClose }: { s: State; list: Reward[]; realm: number; onClose: () => void }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(false), [all, setAll] = useState(false), art = useArt(), r = list[i], loot = s.game.loot[r.id], items = loot?.items ?? []
  useEffect(() => { play(g => open(g, r, Date.now())); setShown(false); const h = setTimeout(() => setShown(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750); return () => clearTimeout(h) }, [r.id])
  const on = items.length > 0 && items.every(id => s.game.worn[ITEM[id].slot] === id), more = list.length - i - 1
  if (all) {
    const got = list.slice(i).map(x => s.game.loot[x.id]).filter(Boolean), things = got.flatMap(l => l.items), relics = [...new Set(got.flatMap(l => l.relic ?? []))], best = wearBest(s.game), better = Object.entries(best.worn).some(([k, id]) => s.game.worn[k as keyof typeof best.worn] !== id)
    return <Sheet title={`${got.length} chests opened`} onClose={onClose}><div className="game loot" style={tint(art, realm)}>
      <ul className="many">{things.map(id => <Thing key={id} id={id} size={64} />)}{relics.map(id => <Relic key={id} s={s} id={id} size={64} />)}</ul>
      <p className="gold"><Coin />+{got.reduce((a, l) => a + l.gold, 0).toLocaleString()} gold</p>
      <div className="prow">{better && <PixelButton main onClick={() => { play(wearBest); onClose() }}>Wear strongest</PixelButton>}<PixelButton main={!better} onClick={onClose}>Done</PixelButton></div>
    </div></Sheet>
  }
  const next = () => more ? setI(i + 1) : onClose()
  return <Sheet title={r.grade === 'boss' ? `${r.title} falls` : r.title} onClose={onClose}>
    <div className="game loot" style={tint(art, realm)}>
      <p className="why">{r.why}</p>
      {!shown || !loot ? <div className="opening"><Chest grade={r.grade} size={144} /></div> : <>
        <ul className={items.length + (loot.relic ? 1 : 0) > 1 ? 'many' : 'one'} aria-live="polite">
          {items.map(id => <Thing key={id} id={id} size={items.length > 1 || loot.relic ? 84 : 132} />)}
          {loot.relic && <Relic s={s} id={loot.relic} size={items.length ? 84 : 132} />}
          {!items.length && !loot.relic && <li><Coin size={84} /><strong>A purse of gold</strong><span>You have found everything here so far</span></li>}
        </ul>
        <p className="gold"><Coin />+{loot.gold.toLocaleString()} gold</p>
        <div className="prow">
          {items.length > 0 && !on && <PixelButton main={!more} onClick={() => play(g => items.reduce((x, id) => wear(x, ITEM[id].slot, id), g))}>{items.length > 1 ? 'Wear both' : 'Wear it'}</PixelButton>}
          {(more > 0 || on || !items.length) && <PixelButton main onClick={next}>{more ? `Open next (${more})` : 'Done'}</PixelButton>}
          {more > 1 && <PixelButton onClick={() => { play(g => list.slice(i + 1).reduce((x, q) => open(x, q, Date.now()), g)); setAll(true) }}>Open all</PixelButton>}
          {!more && !on && items.length > 0 && <PixelButton onClick={onClose}>Keep in bag</PixelButton>}
        </div></>}
    </div>
  </Sheet>
}
