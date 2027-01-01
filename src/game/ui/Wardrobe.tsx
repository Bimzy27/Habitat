import { useState } from 'react'
import { Check, EyeOff, Shirt } from 'lucide-react'
import type { State } from '../../lib/types'
import { Ask, Gives } from '../../components/Hint'
import { toast, Sheet } from '../../components/ui'
import { ITEM, itemSlot, SLOTS } from '../rules/items'
import { poses, STANCES, type StanceId } from '../rules/stances'
import { BARE, chosen, collected, disguised, dress, HIDES, inKit, keep, kitOf, looksFor, lookOf, LOOK_MARKS, ownAt, plain, seenAt, SEEN, wearKit } from '../rules/wardrobe'
import { ARTIFACT, kindOf } from '../rules/artifact'
import { TUNING } from '../rules/tuning'
import type { Game, Item, Slot, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, Portrait, RARITY, tint } from './bits'
import { ItemSheet } from './Items'
import { ChaseSheet } from './Chase'
import { toSet } from './spot'
import type { Go } from '../../App'
import { veiled } from '../rules/quests'
import { isChased } from '../rules/chase'
import { GHOST } from './Signs'
import { GLEAM } from './Artifact'
import { play, useArt } from './useGame'
import { sfx } from '../../lib/sound'
import { pct, tr } from '../../lib/words'
import './wardrobe.css'

const OATH = '#ffd45c', colour = (id?: string) => id?.startsWith('aw-') ? GLEAM : id?.startsWith('oa-') ? OATH : id && ITEM[id] ? RARITY[ITEM[id].rarity].color : undefined
/** Far enough away that a whole greatsword fits between the places. */
const WHOLE: [number, number, number] = [1.42, 10, -66]
/** The stance that shows a place: its own for a weapon, one that leaves the other hand free for a shield. */
const stanceAt = (pos: Slot, g: Game): StanceId => { const look = lookOf(g); return STANCES.find(x => x.arm === pos)?.id ?? (pos === 'off' ? STANCES.find(x => !ITEM[look[x.arm] ?? '']?.two)?.id : undefined) ?? poses(look) }

/** The wardrobe: the hero as everyone sees him with every place around him, all looks for the chosen place, outfits to keep, and what a full wardrobe brings. */
export function Wardrobe({ s, g, v, go }: { s: State; g: Game; v: View; go: Go }) {
  const [pos, setPos] = useState<Slot>('head'), [item, setItem] = useState<Item | null>(null), [kit, setKit] = useState<number | null>(null), [cheer, setCheer] = useState(0), art = useArt()
  const all = looksFor(g, v.owned, pos), have = all.filter(x => x.has), lost = all.filter(x => !x.has), on = chosen(g, pos), nameOf = (id?: string) => all.find(x => x.id === id)?.name, mine = ownAt(g, pos), real = mine?.startsWith('aw-') ? { id: mine, name: ARTIFACT[kindOf(g)!].name } : ITEM[mine ?? '']
  const put = (f: (g: Game) => Game) => { play(f); sfx('equip'); setCheer(n => n + 1) }, pick = (id?: string) => { if (id !== on) put(x => dress(x, pos, id)) }
  const say = (k: Slot) => { const id = seenAt(g, k); return id ? id.startsWith('aw-') ? tr('Artifact weapon') : id.startsWith('oa-') ? tr('Oath Weapon') : ITEM[id]?.name ?? '' : tr('empty') }
  const cell = (k: Slot) => { const id = seenAt(g, k), st = STANCES.find(x => x.arm === k); return <button key={k} role="radio" aria-checked={k === pos} className={id ? 'has' : ''} style={{ ['--r' as string]: colour(id) }} aria-label={`${SLOTS[k]}: ${say(k)}`} onClick={() => setPos(k)}><ItemIcon id={id ?? GHOST[itemSlot(k)]} size={40} hidden={!id} />{st && <span className="badge"><ItemIcon id={`stance-${st.id}`} size={20} /></span>}{id !== ownAt(g, k) && <i className="veiled" aria-hidden />}</button> }
  const { n, of } = collected(g, v.owned), mark = g.looks?.mark ?? 0
  return <>
    <section className="sheet-hero fitting">
      <div className="doll" role="radiogroup" aria-label={tr('Wardrobe')}><div className="col">{SEEN.left.map(cell)}</div><Portrait className="big-hero" worn={lookOf(g)} stance={stanceAt(pos, g)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} cheer={cheer} shot={WHOLE} /><div className="col">{SEEN.right.map(cell)}</div><div className="low">{SEEN.low.map(cell)}</div></div>
      {disguised(g) && <div className="prow"><PixelButton onClick={() => put(plain)}>{tr('Show what you wear')}</PixelButton></div>}
    </section>
    <section className="panel looks"><header><h2>{SLOTS[pos]}</h2><Ask say={tr('What a look does')} title={tr('Only how you look')} tip={<Gives list={[{ art: <ItemIcon id="layer-wardrobe" size={46} />, big: tr('Anything you found'), small: tr('can be shown over your gear') }, { art: <ItemIcon id="layer-gear" size={46} />, big: tr('Same Power'), small: tr('looks never change how strong you are') }]} />} /><small>{have.length}/{all.length}</small></header>
      <p className="worn-look">{on === BARE ? tr('Hidden@look') : on ? nameOf(on) : tr('What you wear')}</p>
      <div className="rail" role="radiogroup" aria-label={tr('Looks for {slot}', { slot: SLOTS[pos] })}>
        <button role="radio" aria-checked={on === undefined} aria-label={`${tr('What you wear')}${real ? `: ${real.name}` : ''}`} className="as-worn" onClick={() => pick()}><ItemIcon id={real?.id ?? GHOST[itemSlot(pos)]} size={56} hidden={!real} /><Shirt size={20} strokeWidth={2.6} aria-hidden /></button>
        {HIDES.includes(pos) && <button role="radio" aria-checked={on === BARE} aria-label={tr('Hidden@look')} onClick={() => pick(BARE)}><EyeOff size={34} strokeWidth={2.4} aria-hidden /></button>}
        {have.map(x => <button key={x.id} role="radio" aria-checked={on === x.id} aria-label={x.name} title={x.name} style={{ ['--r' as string]: colour(x.id) }} onClick={() => pick(x.id)}><ItemIcon id={x.id} size={56} /></button>)}
      </div>
      {lost.length > 0 && <><h3>{tr('{n} still to find', { n: lost.length })}</h3><ul className="lost-bag">{lost.map(x => <li key={x.id}><button aria-label={veiled(g, x.id) ? tr('Still a secret') : tr('{what}, not found yet', { what: x.name })} onClick={() => setItem(ITEM[x.id])}>{veiled(g, x.id) ? <b className="c-dark" aria-hidden>?</b> : <ItemIcon id={x.id} size={40} hidden />}</button></li>)}</ul></>}
    </section>
    <section className="panel outfits"><h2>{tr('Outfits')}</h2><ol>{Array.from({ length: TUNING.wardrobe.outfits }, (_, i) => { const k = kitOf(g, i), is = inKit(g, i); return <li key={i}><button className={is ? 'on' : k ? 'has' : ''} aria-label={k ? `${tr('Outfit {n}', { n: i + 1 })}${is ? `, ${tr('Worn')}` : ''}` : tr('Keep this look as outfit {n}', { n: i + 1 })} onClick={() => { if (k) return setKit(i); play(x => keep(x, i)); sfx('equip'); toast(tr('Outfit {n} kept', { n: i + 1 })) }}>{k ? <><ItemIcon id={k.body ?? 'rags'} size={44} /><b>{i + 1}</b>{is && <Check size={18} strokeWidth={4} aria-hidden />}</> : <span aria-hidden>+</span>}</button></li> })}</ol></section>
    <section className="panel filled"><header><h2>{tr('Found')}</h2><b className="huge">{pct(Math.floor(n / of * 100) / 100)}</b></header><Bar kind="xp" value={n} max={of} label={tr('Wardrobe')} /><small>{tr('{n} of {max} found', { n, max: of })}</small>
      <ul className="rows names marks-got">{LOOK_MARKS.map(m => { const has = mark >= m.at, need = Math.ceil(of * m.at / 100); return <li key={m.at} className={has ? 'on' : 'none'}><b className="share">{pct(m.at / 100)}</b><div className="wide"><b>{m.says}</b></div><span className="wait">{has ? <Check size={24} strokeWidth={4} role="img" aria-label={tr('reached')} /> : `${n}/${need}`}</span></li> })}</ul>
      <div className="prow"><PixelButton onClick={() => { toSet(); go('book') }}><ItemIcon id="of-tome" size={24} />{tr('All item sets')}</PixelButton></div></section>
    {item && isChased(item.id) ? <ChaseSheet brief go={go} g={g} v={v} item={item} motion={s.settings.motion} onClose={() => setItem(null)} /> : item && <ItemSheet s={s} g={g} item={item} pos={pos} v={v} onClose={() => setItem(null)} />}
    {kit !== null && <Sheet title={tr('Outfit {n}', { n: kit + 1 })} onClose={() => setKit(null)} foot={<div className="game prow" style={tint(art, v.realm)}>
      {!inKit(g, kit) && <><PixelButton main onClick={() => { put(x => wearKit(x, kit)); setKit(null) }}>{tr('Wear it')}</PixelButton><PixelButton onClick={() => { play(x => keep(x, kit)); sfx('equip'); setKit(null); toast(tr('Outfit {n} kept', { n: kit + 1 })) }}>{tr('Replace with this look')}</PixelButton></>}
      {inKit(g, kit) && <PixelButton main onClick={() => setKit(null)}>{tr('Close')}</PixelButton>}</div>}>
      <div className="game itemview" style={tint(art, v.realm)}><Portrait className="big-hero" worn={lookOf(wearKit(g, kit))} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Outfit {n}', { n: kit + 1 })} shot={WHOLE} /></div></Sheet>}
  </>
}
