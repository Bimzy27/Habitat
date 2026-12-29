import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Sheet } from '../../components/ui'
import { bookOf, callHim, type Section } from '../rules/book'
import type { Game, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, RealmArt, tint } from './bits'
import { play, useArt } from './useGame'
import { pct, tr } from '../../lib/words'

/** Everything he has met on one page, and the titles it brings. What is still missing stands there as a shadow with its name, so there is something to look for. */
export function Book({ g, v }: { g: Game; v: View }) {
  const [open, setOpen] = useState<Section | null>(null), art = useArt(), b = useMemo(() => bookOf(g, v), [g.water, g.dig, g.pets, g.chapters, v.owned.size, v.best, JSON.stringify(v.relics), v.trades.map(t => t.found).join()])
  return <>
    <div className="panel center"><b className="huge">{pct(Math.floor(b.n / b.of * 100) / 100)}</b><Bar kind="xp" value={b.n} max={b.of} label={tr('Book of Deeds')} /><small>{tr('{n} of {max} found', { n: b.n, max: b.of })}</small></div>
    <ul className="rows shelves">{b.sections.map(x => <li key={x.id}><button onClick={() => setOpen(x)}>{<ItemIcon id={x.icon} size={42} hidden={!x.n} />}<span className="wide"><b>{x.name}</b><Bar kind="xp" value={x.n} max={x.pages.length} label={x.name} /></span><small>{x.n}/{x.pages.length}</small><ChevronRight size={20} /></button></li>)}</ul>
    <section><h2><ItemIcon id="of-tome" size={28} />{tr('Titles')}</h2>
      <ul className="rows names">{b.titles.map(t => { const has = t.at >= t.of, on = has && g.byname === t.id; return <li key={t.id} className={has ? on ? 'on' : '' : 'none'}><div className="wide"><b>{t.name}</b><small>{t.from}</small>{!has && <Bar kind="xp" value={t.at} max={t.of} label={t.name} />}</div>{has ? <PixelButton main={!on} label={`${on ? tr('Take off') : tr('Wear it')}, ${t.name}`} onClick={() => play(x => callHim(x, v, t.id))}>{on ? tr('Take off') : tr('Wear it')}</PixelButton> : <span className="wait">{t.at}/{t.of}</span>}</li> })}</ul></section>
    {open && <Sheet title={`${open.name}, ${tr('{n} of {max}', { n: open.n, max: open.pages.length })}`} onClose={() => setOpen(null)}><div className="game itemview" style={tint(art, v.realm)}>
      <ul className="bag pages">{open.pages.map(p => <li key={p.id} className={p.has ? 'has' : ''} aria-label={p.has ? p.name : tr('{what}, not found yet', { what: p.name })}>{p.realm === undefined ? <ItemIcon id={p.icon} size={52} hidden={!p.has} /> : <RealmArt i={p.realm} />}<span>{p.name}</span></li>)}</ul>
    </div></Sheet>}
  </>
}
