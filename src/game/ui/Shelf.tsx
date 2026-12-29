import { useMemo, useState } from 'react'
import type { Page } from '../rules/book'
import { ITEM, itemSlot, NOUN, RARITIES, SLOTS } from '../rules/items'
import type { ItemSlot, Rarity, Slot } from '../rules/types'
import { ItemIcon, RARITY } from './bits'
import { tr } from '../../lib/words'

type Order = 'found' | 'rarity' | 'slot'
const ORDERS: [Order, string][] = [['found', tr('Found first')], ['rarity', tr('Rarity')], ['slot', tr('Slot')]]
const BEST = [...RARITIES].reverse().filter(r => r !== 'poor'), KINDS = [...new Set((Object.keys(SLOTS) as Slot[]).map(itemSlot))] as ItemSlot[]
const rank = (p: Page) => RARITIES.indexOf(ITEM[p.id].rarity)

/** The gear in the Book of Deeds: far too much for one long list, so it can be put in order and narrowed down to one rarity. */
export function Shelf({ pages }: { pages: Page[] }) {
  const [by, setBy] = useState<Order>('found'), [only, setOnly] = useState<Rarity | null>(null)
  const parts = useMemo(() => {
    const l = pages.filter(p => !only || ITEM[p.id].rarity === only).sort((a, b) => +b.has - +a.has || rank(b) - rank(a)), of = (id: string, name: string, f: (p: Page) => boolean) => { const all = l.filter(f), n = all.filter(p => p.has).length; return { id, name, all, count: `${n}/${all.length}` } }
    const list = by === 'found' ? [{ ...of('has', tr('Found'), p => p.has), count: '' }, { ...of('lost', tr('Still to find'), p => !p.has), count: '' }].map(x => ({ ...x, count: String(x.all.length) })) : by === 'rarity' ? BEST.map(r => of(r, RARITY[r].name, p => ITEM[p.id].rarity === r)) : KINDS.map(k => of(k, NOUN[k], p => ITEM[p.id].slot === k))
    return list.filter(x => x.all.length)
  }, [pages, by, only])
  return <>
    <div className="sift"><div className="slots thirds" role="radiogroup" aria-label={tr('Order by')}>{ORDERS.map(([k, n]) => <button key={k} role="radio" aria-checked={by === k} aria-selected={by === k} onClick={() => setBy(k)}>{n}</button>)}</div>
      <div className="slots thirds rarities" role="radiogroup" aria-label={tr('Rarity')}>{[null, ...BEST].map(r => <button key={r ?? 'all'} role="radio" aria-checked={only === r} aria-selected={only === r} style={r ? { ['--r' as string]: RARITY[r].color } : undefined} onClick={() => setOnly(r)}>{r ? RARITY[r].name : tr('All@rarity')}</button>)}</div></div>
    {parts.map(x => <section key={x.id}><h3 className="split"><span>{x.name}</span><small>{x.count}</small></h3>
      <ul className="bag pages">{x.all.map(p => { const r = RARITY[ITEM[p.id].rarity]; return <li key={p.id} className={'rated' + (p.has ? ' has' : '')} style={{ ['--r' as string]: r.color }} aria-label={`${p.has ? p.name : tr('{what}, not found yet', { what: p.name })}, ${r.name}`}><ItemIcon id={p.icon} size={52} hidden={!p.has} /><span>{p.name}</span><small>{r.name}</small></li> })}</ul></section>)}
  </>
}
