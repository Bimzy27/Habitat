import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import { Rays, burst, Glory, isStill, party } from '../../components/juice'
import type { Reward } from '../rules/types'
import { open, trying, wear, wearBest } from '../rules/game'
import { itemLevel } from '../rules/gear'
import { today } from '../../lib/dates'
import { ITEM, NOUN, RARITIES, RELICS } from '../rules/items'
import { Chest, Coin, Count, ItemIcon, PixelButton, Portrait, Rank, RARITY, tint } from './bits'
import { equip, play, useArt, useToday } from './useGame'

const relicLevel = (s: State, id: string) => Object.values(s.game.loot).filter(l => l.relic === id).length
const TEAL = '#5ff0c8'
/** A prize on its stage: light behind it, stars round it, and it lands with a bounce. i staggers a whole pile. */
const Prize = ({ id, size, color, level }: { id: string; size: number; color: string; level: number }) => <span className="prize" style={{ width: size, height: size }}><Glory color={color} level={level} /><ItemIcon id={id} size={size} /></span>
/** Common finds shine least. What a new hero starts with does not count. */
const shine = (id: string) => Math.max(0, RARITIES.indexOf(ITEM[id].rarity) - 1)
const place = (color: string, i: number) => ({ ['--r' as string]: color, ['--i' as string]: i }) as CSSProperties
function Relic({ s, id, size, i = 0 }: { s: State; id: string; size: number; i?: number }) {
  const r = RELICS.find(x => x.id === id); if (!r) return null
  const n = relicLevel(s, id); return <li style={place('#7ff0c8', i)}><Prize id={`relic-${id}`} size={size} color={TEAL} level={2} /><strong>{r.name}</strong><span>Relic, level {n}. {r.effect(n)}</span></li>
}
const Thing = ({ id, size, level, i = 0, by, on }: { id: string; size: number; level: number; i?: number; by?: number; on?: boolean }) => <li style={place(RARITY[ITEM[id].rarity].color, i)}><Prize id={id} size={size} color={RARITY[ITEM[id].rarity].color} level={shine(id)} /><strong>{ITEM[id].name}</strong><span>{RARITY[ITEM[id].rarity].name}, {NOUN[ITEM[id].slot]}<br />Item level {itemLevel(ITEM[id], 0, level)}</span>{on ? <em className="by">Worn</em> : by !== undefined && by > 0 && <em className="by">+{by.toLocaleString()} Power</em>}</li>

/** Opens rewards one after another. The reward is saved the moment it opens, so closing early loses nothing. */
export function Rewards({ s, list, realm, onClose }: { s: State; list: Reward[]; realm: number; onClose: () => void }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(false), [all, setAll] = useState(false), box = useRef<HTMLDivElement>(null), art = useArt(), { v } = useToday(s), level = v.level, r = list[i], loot = s.game.loot[r.id], items = loot?.items ?? []
  useEffect(() => { play(g => open(g, r, Date.now())); setShown(false); const h = setTimeout(() => setShown(true), isStill() ? 0 : 920); return () => clearTimeout(h) }, [r.id])
  // The lid is off: light and sparks in the colour of the best thing inside.
  const rank = Math.max(loot?.relic ? 2 : 0, ...items.map(shine)), find = Math.max(0, ...items.map(shine)), before = Object.entries(s.game.loot).flatMap(([k, l]) => k === r.id ? [] : l.items).filter(id => id in ITEM)
  const first = find > 0 && !before.some(id => shine(id) >= find) ? RARITIES[find + 1] : null
  useEffect(() => { if (!shown && !all) return; const c = items.length ? RARITY[RARITIES[find + 1]].color : loot?.relic ? TEAL : '#ffd45c', go = () => burst(box.current?.querySelector('.prize, .coin') ?? null, { colors: [c, '#ffffff', '#ffd45c'], n: [14, 18, 26, 38, 52][rank], reach: [90, 105, 125, 150, 180][rank], ring: true, size: 20, ms: 900 }); go(); if (find > 3 || first && find > 1) party(box.current); const h = rank > 2 ? setTimeout(go, 420) : 0; return () => clearTimeout(h) }, [shown, all])
  const put = (g: typeof s.game) => items.reduce((x, id) => wear(x, id), g), key = (g: typeof s.game) => JSON.stringify(Object.entries(g.worn).sort()), on = key(put(s.game)) === key(s.game), more = list.length - i - 1
  if (all) {
    const got = list.slice(i).map(x => s.game.loot[x.id]).filter(Boolean), things = got.flatMap(l => l.items), relics = [...new Set(got.flatMap(l => l.relic ?? []))], better = wearBest(s.game, today()) !== s.game
    return <Sheet title={`${got.length} chests opened`} onClose={onClose}><div className="game loot" ref={box} style={tint(art, realm)}>
      <ul className="many pile">{things.map((id, i) => <Thing key={id} id={id} level={level} size={64} i={i} />)}{relics.map((id, i) => <Relic key={id} s={s} id={id} size={64} i={things.length + i} />)}</ul>
      <p className="gold"><Coin /><span>+<Count from={0} to={got.reduce((a, l) => a + l.gold, 0)} /> gold</span></p>
      <div className="prow">{better && <PixelButton main onClick={() => { equip(g => wearBest(g, today())); onClose() }}>Wear strongest</PixelButton>}<PixelButton main={!better} onClick={onClose}>Done</PixelButton></div>
    </div></Sheet>
  }
  const score = trying(s.game, today()), now = shown ? score(s.game.worn) : 0, wears = (id: string) => Object.values(s.game.worn).includes(id), gain = (id: string) => score(wear(s.game, id).worn) - now
  const many = items.length + (loot?.relic ? 1 : 0), next = () => more ? setI(i + 1) : onClose()
  return <Sheet title={r.grade === 'boss' ? `${r.title} falls` : r.title} onClose={onClose}>
    <div className="game loot" ref={box} style={tint(art, realm)}>
      {shown && first ? <p className="first" style={{ color: RARITY[first].color }}>Your first {RARITY[first].name.toLowerCase()} find</p> : <p className="why">{r.why}</p>}
      {!shown || !loot ? <div className={`opening ${r.grade}`} key={r.id}><Rays /><i className="flare" /><Chest grade={r.grade} size={144} /></div> : <>
        <ul className={many > 1 ? 'many' : 'one'} aria-live="polite">
          {items.map((id, i) => <Thing key={id} id={id} level={level} i={i} by={gain(id)} on={wears(id)} size={many > 2 ? 58 : many > 1 ? 84 : 132} />)}
          {loot.relic && <Relic s={s} id={loot.relic} i={items.length} size={many > 2 ? 58 : many > 1 ? 84 : 132} />}
          {!items.length && !loot.relic && <li><Coin size={84} /><strong>A purse of gold</strong><span>You have found everything here so far</span></li>}
        </ul>
        {items.length > 0 && <div className="wearer"><Portrait worn={s.game.worn} race={s.game.race} realm={realm} tier={v.tier} shot={[1.5, -8, -66]} motion={s.settings.motion} label="Your hero in current gear" cheer={on ? i + 1 : 0} /><div><p>Power <Count to={now} bump /></p><Rank worn={s.game.worn} /></div></div>}
        <p className="gold"><Coin /><span>+<Count key={r.id} from={0} to={loot.gold} /> gold</span></p>
        <div className="prow">
          {items.length > 0 && !on && <PixelButton main={!more} onClick={() => equip(put)}>{items.length > 2 ? 'Wear all' : items.length > 1 ? 'Wear both' : 'Wear it'}</PixelButton>}
          {(more > 0 || on || !items.length) && <PixelButton main onClick={next}>{more ? `Open next (${more})` : 'Done'}</PixelButton>}
          {more > 1 && <PixelButton onClick={() => { play(g => list.slice(i + 1).reduce((x, q) => open(x, q, Date.now()), g)); setAll(true) }}>Open all</PixelButton>}
          {!more && !on && items.length > 0 && <PixelButton onClick={onClose}>Keep in bag</PixelButton>}
        </div></>}
    </div>
  </Sheet>
}
