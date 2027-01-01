import { useEffect, useRef, useState } from 'react'
import { Check, Moon } from 'lucide-react'
import { Ask, Gives } from '../../components/Hint'
import { burst, party } from '../../components/juice'
import { Sheet } from '../../components/ui'
import { agedLeft, aim, canCut, chasedOf, chaseOf, chestsUp, cut, nearTo, RECIPES, SETS } from '../rules/chase'
import { WOOD } from '../rules/grove'
import { type ChaseId, CHASED, slotsFor } from '../rules/items'
import { TRADE } from '../rules/trades'
import { TUNING } from '../rules/tuning'
import { dress, lookOf, seenAt } from '../rules/wardrobe'
import type { Game, Item, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, Portrait, RARITY, tint } from './bits'
import { FOCUS, stanceFor } from './Items'
import { play, useArt } from './useGame'
import { sfx, soon } from '../../lib/sound'
import { locale, tr } from '../../lib/words'
import './chase.css'

const C = TUNING.chase, at = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(locale, { hour: 'numeric' }), HOURS = C.fish.hours.map(([a, b]) => `${at(a)} – ${at(b)}`)
/** How each set is found, in pictures. */
const HOW: Record<ChaseId, () => Parameters<typeof Gives>[0]['list']> = {
  mine: () => [{ art: <ItemIcon id={CHASED.mine[0].id} size={46} />, big: tr('{n} pieces', { n: C.mine.pieces }), small: tr('make one item') }, { art: <ItemIcon id="way" size={44} />, big: tr('Go deeper'), small: tr('a floor hides one now and then') }],
  wood: () => [{ art: <ItemIcon id="tree-oak-ancient" size={48} />, big: tr('Ancient'), small: tr('let trees stand, then fell them') }, { art: <ItemIcon id="heartwood" size={44} />, big: tr('Carve'), small: tr('the item you like best') }],
  fish: () => [{ art: <ItemIcon id="tool-fish" size={46} />, big: tr('Perfect pull'), small: tr('brings a chest closer') }, { art: <Moon size={40} aria-hidden />, big: tr('Dawn and dusk'), small: HOURS.join(', ') }]
}
/** What is still missing for one of them. */
function Needs({ g, item }: { g: Game; item: Item }) {
  const { set, n } = chaseOf(item.id)!, has = chasedOf(g).has(item.id), before = CHASED[set][n - 1]; if (has) return null
  if (set === 'wood') { const o = g.grove, r = RECIPES[item.id], row = [...r.trees.map(t => ({ id: `tree-${t.k}-ancient`, name: tr('Ancient {tree}', { tree: WOOD[t.k].name }), have: o ? agedLeft(o, t.k) : 0, need: t.n })), { id: 'heartwood', name: tr('Heartwood'), have: o?.heart ?? 0, need: r.heart }]
    return <ul className="needs">{row.map(x => <li key={x.id} className={x.have >= x.need ? 'on' : ''}><ItemIcon id={x.id} size={46} /><span>{x.name}</span><b>{Math.min(x.have, x.need)}/{x.need}</b></li>)}</ul> }
  if (before && !chasedOf(g).has(before.id)) return <p className="after"><ItemIcon id={before.id} size={40} hidden />{tr('Comes after {what}', { what: before.name })}</p>
  if (set === 'fish') { const u = chestsUp(g.water); return <div className="closer"><Bar kind="xp" value={u.into} max={u.need} label={tr('The next chest')} /><b>{u.into}/{u.need}</b></div> }
  const k = (g.dig?.pieces ?? 0) - n * C.mine.pieces; return <div className="shards" role="img" aria-label={tr('{n} of {max} pieces', { n: k, max: C.mine.pieces })}>{Array.from({ length: C.mine.pieces }, (_, i) => <i key={i} className={i < k ? 'on' : ''}><ItemIcon id={item.id} size={38} hidden={i >= k} /></i>)}</div>
}
/** One of them: the hero with it on, what is missing, and a way to show it or to carve it. */
export function ChaseSheet({ g, v, item, motion, fresh, onClose }: { g: Game; v: View; item: Item; motion: boolean; fresh?: boolean; onClose: () => void }) {
  const { set, n } = chaseOf(item.id)!, art = useArt(), slot = slotsFor(item)[0], has = chasedOf(g).has(item.id), shown = seenAt(g, slot) === item.id, look = { ...lookOf(g), [slot]: item.id }, ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (fresh) { sfx('found-3'); burst(ref.current, { n: 26, reach: 130, size: 20, ring: true }); party(ref.current) } }, [fresh])
  if (look.oath) { const mine = { weapon: 'blade', ranged: 'bow', magic: 'staff' }[slot as 'weapon']; if (mine) look.oath = look.oath.split(' ').filter(x => !x.startsWith(mine)).join(' ') || undefined }
  const foot = <div className="game prow" style={tint(art, v.realm)}>
    {has ? shown ? <PixelButton main onClick={onClose}>{tr('Close')}</PixelButton> : <PixelButton main onClick={() => { play(x => dress(x, slot, item.id)); sfx('equip'); onClose() }}>{tr('Wear this look')}</PixelButton>
      : set === 'wood' && g.grove ? <><PixelButton main spark disabled={!canCut(g, item.id)} onClick={() => play(x => cut(x, item.id))}>{tr('Carve it')}</PixelButton>{!canCut(g, item.id) && <PixelButton onClick={() => play(x => aim(x, item.id))}>{g.grove.aim === item.id ? tr('Stop saving up') : tr('Save up for it')}</PixelButton>}</> : <PixelButton main onClick={onClose}>{tr('Close')}</PixelButton>}</div>
  return <Sheet title={item.name} onClose={onClose} foot={foot}><div className="game itemview chased" ref={ref} style={{ ...tint(art, v.realm), ['--r' as string]: RARITY[item.rarity].color }}>
    <Portrait className="big-hero" worn={look} stance={stanceFor(item, look)} race={g.race} realm={v.realm} tier={v.tier} shot={FOCUS[item.slot]} motion={motion} label={tr('Your hero with {what}', { what: item.name })} cheer={+has} />
    <p className="whence"><ItemIcon id={`tool-${set}`} size={30} />{TRADE[set].name}<span>{n + 1}/{CHASED[set].length}</span></p>
    <Needs g={g} item={item} />
    <p className="saying">{item.note ?? SETS[set].about}</p>
    {!has && g.grove?.aim === item.id && <p className="dim">{tr('The trees it needs are left to grow ancient when you let the grove be tended for you.')}</p>}
  </div></Sheet>
}
/** All twelve of a set on the page of their profession. A new one opens by itself the moment it is found. */
export function Chase({ g, v, set, motion }: { g: Game; v: View; set: ChaseId; motion: boolean }) {
  const has = chasedOf(g), list = CHASED[set], n = list.filter(i => has.has(i.id)).length, [item, setItem] = useState<Item | null>(null), [fresh, setFresh] = useState(false), was = useRef(has)
  useEffect(() => soon('found-3', 'equip'), [])
  useEffect(() => { const got = list.find(i => has.has(i.id) && !was.current.has(i.id)); was.current = has; if (!got) return; const t = setTimeout(() => { setFresh(true); setItem(got) }, set === 'wood' ? 0 : 1100); return () => clearTimeout(t) }, [n])
  return <section className="chase"><h2><ItemIcon id={list[10].id} size={32} /><span>{SETS[set].name}</span><small>{n}/{list.length}</small><Ask say={`${SETS[set].name}, ${tr('How it works')}`} title={SETS[set].name} tip={<Gives list={HOW[set]()} />} /></h2>
    <div className="twelve">{list.map(i => { const got = has.has(i.id), part = nearTo(g, i.id), ready = canCut(g, i.id); return <button key={i.id} className={got ? 'has' : ready ? 'ready' : ''} style={{ ['--r' as string]: RARITY[i.rarity].color, ['--part' as string]: part }} aria-label={got ? i.name : ready ? `${i.name}, ${tr('Carve it')}` : tr('{what}, not found yet', { what: i.name })} onClick={() => { setFresh(false); setItem(i) }}><ItemIcon id={i.id} size={46} hidden={!got} />{got && seenAt(g, slotsFor(i)[0]) === i.id && <Check size={16} strokeWidth={4} aria-hidden />}{!got && part > 0 && <i aria-hidden />}{g.grove?.aim === i.id && <em aria-hidden><ItemIcon id="heartwood" size={18} /></em>}</button> })}</div>
    {item && <ChaseSheet g={g} v={v} item={item} motion={motion} fresh={fresh} onClose={() => { setItem(null); setFresh(false) }} />}
  </section>
}
