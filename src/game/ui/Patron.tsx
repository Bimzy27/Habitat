import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { fault } from '../../lib/faults'
import { shown } from '../../lib/flags'
import { get, set } from '../../lib/store'
import { sfx } from '../../lib/sound'
import { till } from '../../lib/till'
import { Ask, Hint } from '../../components/Hint'
import { burst, isStill } from '../../components/juice'
import { Sheet, toast } from '../../components/ui'
import { deliver, hasPack, type PackId, PACKS, pointsOf, showsPacks, tell, type Tier, tierAt, tierOf, TIERS, toTell } from '../rules/patron'
import { type Gift, says, thanksWith } from '../rules/tree'
import type { Game } from '../rules/types'
import { Bar, ItemIcon, PixelButton } from './bits'
import { play } from './useGame'
import { num, tr } from '../../lib/words'

/** Whether packs can be bought here at all. Until the store is open and payments work, nothing about them is said anywhere. */
const OPEN = !!till && shown('store')
export const packsHere = (g: Game) => OPEN && showsPacks(g)
const lines = (t: Tier) => (Object.entries(t.gives) as [Gift, number][]).map(([k, n]) => says(k, n))

/** Beside a supporter's name. */
export const Torch = ({ g }: { g: Game }) => { const n = tierOf(g); return n ? <span className="rose" role="img" aria-label={tr('Supporter tier {n}', { n: num(n) })}><ItemIcon id="patron" size={24} />{num(n)}</span> : null }
/** On every page a tier helps, what it does there. Like the sign of Ascension. */
export function Thanked({ g, page }: { g: Game; page: string }) {
  const list = thanksWith(g, page); if (!list.length) return null
  return <Hint className="ascended thanked" say={tr('What your support does here')} title={tr('For supporters')} tip={<ul className="helps">{list.map(l => <li key={l}><ItemIcon id="patron" size={24} /><span>{l}</span></li>)}</ul>}><ItemIcon id="patron" size={30} />{tr('{n} supporter bonus|{n} supporter bonuses', { n: list.length })}</Hint>
}

/** Said once, openly, after a week of habits. It never comes back, and nothing else in the app points to the packs. */
export function PackNews({ s, go }: { s: State; go: Go }) {
  const [open, setOpen] = useState(false), due = OPEN && toTell(s.game, today())
  // What was paid for on another phone, or before starting over, is brought back.
  useEffect(() => { if (OPEN) till!.owned().then(l => { const n = deliver(get().game, l, Date.now()); if (n !== get().game) play(g => deliver(g, l, Date.now())) }, e => fault('packs', e)) }, [])
  // It waits its turn: never on top of a chest, a report or anything else that is open.
  useEffect(() => { if (!due || open) return; const h = setInterval(() => { if (document.hidden || document.querySelector('dialog[open], .trove')) return; setOpen(true); set(x => ({ ...x, game: tell(x.game, Date.now()) })) }, 1200); return () => clearInterval(h) }, [due, open])
  if (!open) return null
  const n = tierOf(s.game), close = () => setOpen(false)
  return <Sheet title={tr('Supporter packs')} onClose={close} foot={<div className="game prow"><PixelButton onClick={() => { close(); go('store') }}>{tr('Have a look')}</PixelButton><PixelButton main onClick={close}>{tr('Carry on')}</PixelButton></div>}>
    <div className="letter"><ItemIcon id="patron" size={104} />
      <p><b>{tr('You have put a full week of habits into this game. Thank you!')}</b></p>
      <p>{tr('I make Streakbound on my own. If you enjoy it and want to help, there are supporter packs in the store now. They come with a few small bonuses as a thank you.')}</p>
      <p>{tr('You never need one. The whole game can be played without paying, and I will not bring this up again.')}</p>
      {n > 0 && <p className="had"><ItemIcon id="patron" size={28} />{tr('What you bought before counts too: you are at tier {n}', { n: num(n) })}</p>}</div>
  </Sheet>
}

/** In the store: the packs, and what each tier adds. Everything is on the page before anyone pays. */
export function Packs({ g }: { g: Game }) {
  const [prices, setPrices] = useState<Partial<Record<PackId, string>>>({}), [busy, setBusy] = useState(false), ref = useRef<HTMLDivElement>(null), points = pointsOf(g), tier = tierOf(g), next = TIERS[tier]
  useEffect(() => { till?.prices().then(setPrices, e => fault('packs', e)) }, [])
  const pay = async (id: PackId) => {
    setBusy(true)
    try {
      const o = await till!.pay(id); if (!o) return
      play(x => deliver(x, [o], Date.now())); sfx('found-3'); burst(ref.current, { n: 26, reach: 130, size: 18, ring: true, colors: ['#ffd45c', '#ffe9a8', '#ff8a2b'] }); toast(tr('Thank you! You are at supporter tier {n} now', { n: num(tierOf(get().game)) })); ref.current?.scrollIntoView({ block: 'center', behavior: isStill() ? 'auto' : 'smooth' })
    } catch (e) { fault('packs', e); toast(tr('That did not work, and nothing was bought. Try again later.')) } finally { setBusy(false) }
  }
  return <div className="patron">
    <div className="panel patron-top" ref={ref}><ItemIcon id="patron" size={84} /><div>
      <h2>{tier ? tr('Supporter tier {n}', { n: num(tier) }) : tr('Supporter packs')}<Ask say={tr('What packs do')} title={tr('A thank you, not a shortcut')} tip={<ul className="helps"><li><ItemIcon id="patron" size={24} /><span>{tr('Small bonuses for what you play already')}</span></li><li><ItemIcon id="lock" size={24} /><span>{tr('No items, chests, gems or streak shields')}</span></li><li><ItemIcon id="layer-level" size={24} /><span>{tr('Only habits raise your level')}</span></li></ul>} /></h2>
      {next ? <div className="barnum"><Bar kind="xp" value={points} max={next.at} label={tr('{n} of {max} points to tier {tier}', { n: points, max: next.at, tier: next.n })} /><small>{points}/{next.at}</small></div> : <p>{tr('You have them all. Thank you!')}</p>}
      {!tier && <p>{tr('A way to support the game, only if you like')}</p>}</div></div>
    <ul className="goods packs">{PACKS.map(p => { const has = hasPack(g, p.id), to = tierAt(points + p.points), price = prices[p.id]; return <li key={p.id} className="panel"><ItemIcon id={`pack-${p.id}`} size={64} />
      <div className="wide"><h3>{p.name}</h3><p>{has ? tr('Yours for good') : <><b>{tr('+{n} points', { n: p.points })}</b> {to > tier ? tr('Brings you to tier {n}', { n: num(to) }) : null}</>}</p></div>
      {!has && <PixelButton label={`${p.name}, ${price ?? ''}`} disabled={!price || busy} onClick={() => pay(p.id)}>{price ?? '…'}</PixelButton>}</li> })}</ul>
    <h2>{tr('What each tier adds')}</h2>
    <ol className="tiers">{TIERS.map(t => <li key={t.n} className={t.n <= tier ? 'on' : ''}><span className="own"><ItemIcon id="patron" size={46} hidden={t.n > tier} /><b>{t.n}</b></span><ul>{lines(t).map(l => <li key={l}>{l}</li>)}</ul><small>{tr('{n} points', { n: t.at })}</small></li>)}</ol>
  </div>
}
