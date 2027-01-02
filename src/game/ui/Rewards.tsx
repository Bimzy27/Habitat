import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import type { State } from '../../lib/types'
import { onBack } from '../../components/ui'
import { Glory, isStill, party } from '../../components/juice'
import { get } from '../../lib/store'
import { toHeading } from '../../lib/access'
import type { Loot, Mats, Reward } from '../rules/types'
import { coins, inPurse } from '../rules/coin'
import { don, dresses, hope, open, trying, wear } from '../rules/game'
import { itemLevel } from '../rules/gear'
import { today } from '../../lib/dates'
import { ITEM, RARITIES, RELICS, slotsFor, STARTER } from '../rules/items'
import { Coin, Count, Gem, ItemIcon, PixelButton, Portrait, Rank, RARITY, tint } from './bits'
import { Pips } from './Features'
import { ItemSigns, RelicSigns } from './Signs'
import { BOX } from './chest'
import { Donning, dons } from './Donning'
import { DROP, STEP, Trove } from './trove'
import { TRADES } from '../rules/trades'
import { TUNING } from '../rules/tuning'
import { equip, play, useArt, useToday } from './useGame'
import './trades.css'
import { short, tr, tx } from '../../lib/words'
import { sfx, soon } from '../../lib/sound'
import { touch } from '../../lib/touch'
import { knows, SPELL, TEACHES } from '../rules/spells'
import { STANCES } from '../rules/stances'
import { boxOf, hasMouse, isDesk, room, useDesk } from '../../lib/desk'
import { World } from '../../components/World'

/** Ore, timber and fish that came with the gold, the most first. */
const matsIn = (from: Loot[]) => TRADES.map(t => ({ t, n: Math.round(from.reduce((a, l) => a + (l.mats?.[t.id] ?? 0), 0)) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)

const relicLevel = (s: State, id: string) => Object.values(s.game.loot).filter(l => l.relic === id).length
const TEAL = '#5ff0c8', RUBY = '#ff5c86'
/** A prize on its stage: light behind it, stars round it, and it lands with a bounce. i staggers a whole pile. */
const Prize = ({ id, size, color, level }: { id: string; size: number; color: string; level: number }) => <span className="prize" style={{ width: size, height: size }}><Glory color={color} level={level} /><ItemIcon id={id} size={size} /></span>
/** Common finds shine least. What a new hero starts with does not count. */
const shine = (id: string) => Math.max(0, RARITIES.indexOf(ITEM[id].rarity) - 1)
const place = (color: string, i: number) => ({ ['--r' as string]: color, ['--i' as string]: i }) as CSSProperties
function Relic({ s, id, size, i = 0, open }: { s: State; id: string; size: number; i?: number; open?: boolean }) {
  const r = RELICS.find(x => x.id === id); if (!r) return null
  const n = relicLevel(s, id); return <li style={place('#7ff0c8', i)}><Prize id={`relic-${id}`} size={size} color={TEAL} level={2} /><strong>{r.name}</strong><RelicSigns r={r} n={n} open={open} kind /></li>
}
/** fresh: nothing before it taught that spell, so the spell comes first and the numbers after it. */
const Thing = ({ id, size, level, i = 0, by, on, open, fresh }: { id: string; size: number; level: number; i?: number; by?: number; on?: boolean; open?: boolean; fresh?: boolean }) => <li data-item={id} style={place(RARITY[ITEM[id].rarity].color, i)}><Prize id={id} size={size} color={RARITY[ITEM[id].rarity].color} level={shine(id)} /><strong>{ITEM[id].name}</strong>{fresh && <em className="teaches fresh"><ItemIcon id={`spell-${TEACHES[id]}`} size={open ? 46 : 60} /><span><small>{tr('New spell')}</small>{SPELL[TEACHES[id]].name}</span></em>}<ItemSigns item={ITEM[id]} n={itemLevel(ITEM[id], 0, level)} open={open} />{TEACHES[id] && !fresh && <em className="teaches"><ItemIcon id={`spell-${TEACHES[id]}`} size={30} />{SPELL[TEACHES[id]].name}</em>}{on ? <em className="by">{tr('Worn')}</em> : by !== undefined && by > 0 && <em className="by">+{tr('{n} Power', { n: by })}</em>}</li>

/** What stands in the way of a find. */
const worn = (s: State, id: string) => slotsFor(ITEM[id]).flatMap(p => s.game.worn[p] ?? [])[0] ?? id, SET = TUNING.sets.at(-1)![0]

/** What each quality of find sounds like, from a plain one to a legend. */
const CHIME = ['found-0', 'found-1', 'found-2', 'found-3', 'legend']
type Find = { item: string } | { relic: string } | { gems: number } | { gold: number; mats: Mats }
const rankOfFind = (f: Find) => 'item' in f ? shine(f.item) : 'relic' in f ? 2 : 'gems' in f ? f.gems >= TUNING.gems.big ? 3 : 1 : 0, colorOfFind = (f: Find) => 'item' in f ? RARITY[ITEM[f.item].rarity].color : 'relic' in f ? TEAL : 'gems' in f ? RUBY : '#ffd45c'
/** The colours the light climbs through before the lid gives way, so a long build-up is good news. */
const climb = (f: Find) => 'item' in f ? RARITIES.slice(1, Math.max(2, RARITIES.indexOf(ITEM[f.item].rarity) + 1)).map(x => RARITY[x].color) : 'relic' in f ? [RARITY.common.color, RARITY.uncommon.color, TEAL] : 'gems' in f ? [RARITY.common.color, '#ffb3c6', RUBY] : ['#fff6d0', '#ffd45c']
/** What came out of these chests, the best last. */
const findsIn = (s: State, list: Reward[]): Find[] => { const got = list.flatMap(x => s.game.loot[x.id] ?? []), all: Find[] = [...got.flatMap(l => l.items.map(item => ({ item }))), ...[...new Set(got.flatMap(l => l.relic ?? []))].map(relic => ({ relic }))]; const gems = got.reduce((a, l) => a + (l.gems ?? 0), 0); if (!all.length && gems) return [{ gems }]; return all.length ? all.sort((a, b) => rankOfFind(a) - rankOfFind(b)) : [{ gold: got.reduce((a, l) => a + l.gold, 0), mats: Object.fromEntries(matsIn(got).map(x => [x.t.id, x.n])) }] }

/** A chest without a find: what it holds for the professions, or else its gold. */
function Goods({ mats, size, i }: { mats: Mats; size: number; i: number }) {
  const [most, ...rest] = matsIn([{ items: [], gold: 0, at: 0, mats }]), color = '#ffd45c'
  return <li style={place(color, i)}>{most ? <Prize id={most.t.icon} size={size} color={color} level={1} /> : <span className="prize" style={{ width: size, height: size }}><Glory color={color} level={1} /><Coin size={size * .8} /></span>}
    <strong>{most ? `+${short(most.n)} ${most.t.stuff}` : tr('A purse of gold')}</strong>{rest.length > 0 && <span>{rest.map(x => `+${short(x.n)} ${x.t.stuff}`).join(', ')}</span>}</li>
}

/** What a daily chest is full of. */
const Gems = ({ n, size, i }: { n: number; size: number; i: number }) => <li style={place('#ffb3c6', i)}><Prize id="gem" size={size} color={RUBY} level={n >= TUNING.gems.big ? 3 : 1} /><strong>{tr('+{n} gem|+{n} gems', { n })}</strong></li>

/** So many chests left are still opened one by one. A bigger pile opens at once after the first. */
const SINGLY = 4
/** Opens every chest of the list with one tap, one after another, over the whole screen, and shows at the end what was in all of them. The list may grow meanwhile. What is inside is saved the moment the lock gives way, so closing early loses nothing.
 *  wait: the chest stands there. charge: it strains and light gets out. out: each find on its own. done: everything together, and what to do with it. */
export function Rewards({ s, list, realm, onClose, picture }: { s: State; list: Reward[]; realm: number; onClose: () => void; picture?: string }) {
  const [turn, setTurn] = useState({ i: 0, n: 1, from: 0 }), [phase, setPhase] = useState<'wait' | 'charge' | 'out' | 'done'>('wait'), [at, setAt] = useState(0), art = useArt(), { v } = useToday(s), level = v.level, still = isStill(), desk = useDesk()
  const box = useRef<HTMLDialogElement>(null), cv = useRef<HTMLCanvasElement>(null), nook = useRef<HTMLDivElement>(null), show = useRef<HTMLDivElement>(null), trove = useRef<Trove | null>(null), timer = useRef(0), landed = useRef(0), close = useRef(onClose), rush = useRef(() => {}), aim = useRef(() => {}), bag = useRef<string[]>([]), [rose, setRose] = useState({ i: -1, n: 0 }); close.current = onClose
  // from: where this run began. At its end everything since then is shown together.
  const now = list.slice(phase === 'done' ? turn.from : turn.i, turn.i + turn.n), r = now[0], many = now.length > 1, more = list.length - turn.i - turn.n, opened = phase !== 'wait', finds = opened ? findsIn(s, now) : [], items = finds.flatMap(f => 'item' in f ? f.item : [])
  // From a whole pile only the best is worth a moment of its own.
  const stars = many ? finds.slice(-1).filter(f => rankOfFind(f) > 1) : finds, one = phase === 'out' ? stars[at] : undefined
  /** What is found goes on in whatever way makes him the strongest, never weaker, and it says by how much. */
  const dress = (ids: string[], seen = true) => {
    const day = today(), { game: g } = get(), score = trying(g, day), next = don(g, ids, day), n = score(next.worn) - score(g.worn); if (n <= 0) return; if (seen) setRose({ i: turn.i, n })
    const on = [...new Set(ids)].filter(id => Object.values(next.worn).includes(id) && !Object.values(g.worn).includes(id)).slice(0, 4); if (!seen || !dons() || !on.length) return equip(g => don(g, ids, day))
    setFly({ ids: on, was: g.worn, from: on.map(id => { const e = show.current?.querySelector(`[data-item="${id}"] .prize`); return e ? boxOf(e) : undefined }) }); play(g => don(g, ids, day))
  }
  // What is put on here flies onto the hero, large. It is saved first, so leaving early loses nothing.
  const [fly, setFly] = useState<{ ids: string[]; from: (DOMRect | undefined)[]; was: State['game']['worn'] } | null>(null), arm = STANCES.find(x => items.some(i => ITEM[i].slot === x.arm))?.id
  const later = (f: () => void, ms: number) => { clearTimeout(timer.current); rush.current = f; timer.current = window.setTimeout(f, ms) }

  /** The middle of the find on show, in pixels of the screen: it leaps there from the mouth of the chest, and its burst opens round it. */
  const prizeAt = () => { const q = boxOf(show.current!.querySelector('.single .prize') ?? show.current!), o = boxOf(box.current!); return { x: q.left - o.left + q.width / 2, y: q.top - o.top + q.height / 2 } }
  useLayoutEffect(() => {
    soon('chest-drop', 'chest-shake', 'chest-burst', 'coin', 'gem', ...CHIME); const d = box.current!, el = nook.current!; if (!d.open) d.showModal(); const t = trove.current = new Trove(cv.current!, still), off = onBack(() => close.current())
    const fit = () => {
      // Only a list that is really too tall scrolls. Its own height counts, never the light: the rays of a legend turn far past it, and used to bring up a scroll bar with nothing below.
      const ul = show.current!.firstElementChild as HTMLElement | null; const tall = !!ul && d.classList.contains('at-done') && ul.offsetHeight > show.current!.clientHeight + 1
      // Where only a slit would be left for the list (small phone, large letters, a long language), the whole page scrolls instead.
      if (tall && show.current!.clientHeight < 240) d.classList.add('tight'); d.classList.toggle('long', tall && !d.classList.contains('tight'))
      const w = d.clientWidth, h = d.clientHeight, b = boxOf(el), o = boxOf(d), size = Math.min(b.width * .74, b.height / 1.04, isDesk() ? h * .44 : 330)
      // It stands a little above the bottom where there is room to spare, so the way up to its find is short.
      t.place(w, h, b.left - o.left + b.width / 2, b.bottom - o.top - 8 - Math.max(0, b.height - 8 - size * BOX.floor / BOX.w) * .6, size); d.style.setProperty('--mouth', `${t.mouth().y - prizeAt().y}px`) }
    aim.current = fit
    const watch = new ResizeObserver(fit); watch.observe(d); watch.observe(el); watch.observe(show.current!); fit(); t.drop(list[0].grade); if (!still) sfx('chest-drop', { wait: DROP / 1000 }); landed.current = performance.now() + DROP
    return () => { if (bag.current.length) dress(bag.current, false); clearTimeout(timer.current); watch.disconnect(); t.stop(); off() }
  }, [])
  const unseal = (i = turn.i, n = turn.n) => {
    const set = list.slice(i, i + n); play(g => set.reduce((x, q) => open(x, q, Date.now()), g)); const top = findsIn(get(), set).slice(-1)[0], steps = climb(top), rank = rankOfFind(top)
    // The first finds go on by themselves, so a new hero is seen to change before anybody has learned what the button is for. Also when this closes early.
    if (dresses(get().game)) bag.current.push(...set.flatMap(x => get().game.loot[x.id]?.items ?? []))
    const boom = () => { sfx('chest-burst'); touch('heavy'); sfx('coin', { wait: .25 }); trove.current?.burst(colorOfFind(top), rank); if (rank > 3) party(box.current); later(() => { setAt(0); setPhase(n > 1 && rank < 2 ? 'done' : 'out') }, 420) }
    if (still) { sfx('chest-burst'); touch('heavy'); sfx(CHIME[rank], { wait: .3 }); trove.current?.burst(colorOfFind(top), rank); setPhase('done'); return } setPhase('charge'); trove.current?.charge(steps); steps.forEach((_, i) => sfx('chest-shake', { wait: i * STEP / 1000, rate: 1 + i * .07, vol: .7 + i * .12 })); later(boom, steps.length * STEP + 60)
  }
  // With less motion nothing is played, so all of them are open at once.
  const begin = () => { if (still && !turn.i && list.length > 1) { setTurn({ i: 0, n: list.length, from: 0 }); unseal(0, list.length) } else unseal() }
  const tap = () => { if (phase === 'wait') { const ms = landed.current - performance.now(); rush.current = () => {}; if (ms > 0 && !still) later(() => begin(), ms); else begin() } else if (phase !== 'done') { clearTimeout(timer.current); rush.current() } }
  /** Goes on to what is left. fresh: a run of its own, because the one before was shown already. */
  const next = (fresh = false) => { const i = turn.i + turn.n, n = still || more > SINGLY ? more : 1; setTurn({ i, n, from: fresh ? i : turn.from }); setPhase('wait'); trove.current?.drop(list[i].grade); if (!still) sfx('chest-drop', { wait: DROP / 1000 }); landed.current = performance.now() + DROP; if (still) unseal(i, n); else later(() => unseal(i, n), DROP + 260) }
  // Each find has its moment, longer for the rare ones. A tap goes on to the next.
  useEffect(() => { if (phase !== 'out') return; if (!one) { if (more > 0) next(); else setPhase('done'); return } const k = rankOfFind(one), h = setTimeout(() => { sfx('gems' in one && k < 4 ? 'gem' : CHIME[k]); const q = prizeAt(); trove.current?.pop(q.x, q.y, colorOfFind(one), k) }, 230); later(() => setAt(at + 1), [1250, 1350, 1600, 2000, 2600][k]); return () => clearTimeout(h) }, [phase, at])

  useLayoutEffect(() => { if (phase === 'out' || phase === 'done') aim.current() }, [phase, at, turn.i])
  useEffect(() => { if (phase !== 'done') return; if (bag.current.length) { dress(bag.current); bag.current = [] } toHeading(box.current) }, [phase, turn.i]) // with less motion the next chest is open at once, and phase never changes

  const before = Object.entries(s.game.loot).flatMap(([k, l]) => now.some(x => x.id === k) ? [] : l.items).filter(id => id in ITEM), top = Math.max(0, ...items.map(shine)), fresh = knows([...before, ...Object.values(STARTER)]), first = top > 0 && !before.some(id => shine(id) >= top) ? RARITIES[top + 1] : null
  // better: the same as the button does, so what it promises is what comes. wait: a find that does not help yet, and why it is worth keeping.
  const { score, power, better, count, wait, set } = useMemo(() => {
    const day = today(), score = trying(s.game, day), power = opened ? score(s.game.worn) : 0, next = items.length ? don(s.game, items, day) : s.game, left = items.filter(id => !Object.values(s.game.worn).includes(id)), better = next === s.game ? 0 : score(next.worn) - power
    const hopes = better || !left.length ? [] : left.map(id => ({ id, set: hope(s.game, id, day) })), wait = hopes.find(x => x.set) ?? hopes[0]; return { score, power, better, count: left.every(id => Object.values(next.worn).includes(id)) ? left.length : 0, wait: wait?.id, set: wait?.set }
  }, [s.game.worn, s.game.loot, turn.i, phase]), on = !better, wears = (id: string) => Object.values(s.game.worn).includes(id), rise = better || (rose.i === turn.i ? rose.n : 0)
  const gain = (id: string) => many ? undefined : score(wear(s.game, id).worn) - power, gold = now.reduce((a, x) => a + (s.game.loot[x.id]?.gold ?? 0), 0), gems = now.reduce((a, x) => a + (s.game.loot[x.id]?.gems ?? 0), 0), goods = matsIn(now.flatMap(x => s.game.loot[x.id] ?? []))
  const card = (f: Find, size: number, i: number) => 'item' in f ? <Thing key={f.item + i} id={f.item} level={level} i={i} by={phase === 'out' && items.length === 1 ? better : items.length > 1 ? gain(f.item) : undefined} fresh={!!TEACHES[f.item] && !fresh.has(TEACHES[f.item])} on={!many && wears(f.item)} size={size} open={phase === 'done'} /> : 'relic' in f ? <Relic key={f.relic} s={s} id={f.relic} i={i} size={size} open={phase === 'done'} /> : 'gems' in f ? <Gems key="gems" n={f.gems} size={size} i={i} /> : <Goods key="gold" mats={f.mats} size={size} i={i} />
  /** Space and Enter go on, whatever was clicked last: the gold button, once everything lies there. */
  const press = (e: KeyboardEvent<HTMLDialogElement>) => { if (e.key !== 'Enter' && e.key !== ' ' || (e.target as Element).closest('button')) return; e.preventDefault(); if (phase !== 'done') tap(); else box.current!.querySelector<HTMLButtonElement>('footer .pbtn.main')?.click() }
  const title = many ? tr('{n} chest opened|{n} chests opened', { n: now.length }) : r.grade === 'boss' ? tr('{foe} falls', { foe: r.title }) : r.title, size = desk ? finds.length > 9 ? 72 : finds.length > 4 ? 92 : finds.length > 1 ? 120 : 190 : finds.length > 4 ? 60 : finds.length > 1 ? 76 : 120
  return <dialog ref={box} className={`game trove at-${phase}`} aria-label={title} style={tint(art, realm)} onCancel={e => { e.preventDefault(); onClose() }} onKeyDown={press}>
    {desk ? <World realm={realm} className="far" /> : picture && <img className="far" src={picture} alt="" />}
    <div className="in">
      <canvas ref={cv} aria-hidden />
      {phase !== 'done' && <button className="tap" onClick={tap} aria-label={opened ? tr('Go on') : tr('Open the chest')} />}
      <header><div><h2>{title}</h2>{phase === 'done' && first ? <p className="first" style={{ color: RARITY[first].color }}>{tr('Your first find of this quality: {quality}', { quality: RARITY[first].name })}</p> : <p>{many ? tr('All at once') : r.why}</p>}</div><button className="icon-btn" onClick={onClose} aria-label={tr('Close')}><X size={22} /></button></header>
      <div className="show" ref={show} aria-live="polite">
        {one && <ul className="single" key={`${turn.i}/${at}`}>{card(one, desk ? Math.round(Math.max(130, Math.min(240, room().h * .24))) : room().h > 720 ? 168 : 120, 0)}</ul>}
        {phase === 'done' && <ul className={finds.length > 6 ? 'many calm' : finds.length > 1 ? 'many' : 'one'}>{[...finds].reverse().map((f, i) => card(f, size, i))}</ul>}
      </div>
      <div className="nook" ref={nook}>{phase === 'wait' && turn.i === 0 && <b>{hasMouse() ? tr('Click to open') : tr('Tap to open')}</b>}{one && stars.length > 1 && <span className="togo" aria-hidden>{stars.map((_, i) => <i key={i} className={i <= at ? 'on' : ''} />)}</span>}</div>
      {phase === 'done' && <footer>
        {items.length > 0 && <div className="wearer"><Portrait worn={{ ...s.game.worn, as: s.game.as }} stance={arm} race={s.game.race} realm={realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero in current gear')} cheer={on && !wait ? turn.i + 1 : 0} /><div><p>{tx('Power {n}', { n: <Count key="n" to={power} bump /> })}{rise > 0 && <em className="by" key={on ? 'on' : 'off'}>+{tr('{n} Power', { n: rise })}</em>}</p><Rank worn={s.game.worn} title={s.game.title} /></div></div>}
        {wait && <div className="setrow later">{set ? <><b>{tr('{name} set', { name: set.name })}</b><em>{set.have} / {SET}</em><Pips n={set.have} of={SET} label={tr('{n} of {max} found', { n: set.have, max: SET })} /><small>{tr('Stronger once you have more of this set')}</small></> : <><ItemIcon id={worn(s, wait)} size={34} /><small>{tr('What you wear now is stronger')}</small></>}</div>}
        {gold > 0 && <p className="gold"><Coin size={20} /><span>{tx('+{n} gold', { n: <Count key={turn.i} from={0} to={coins(gold)} show={inPurse} /> })}</span></p>}
        {!('gems' in finds[0]) && gems > 0 && <p className="gold ruby"><Gem size={20} /><span>{tr('+{n} gem|+{n} gems', { n: gems })}</span></p>}
        {!('gold' in finds[0]) && goods.length > 0 && <p className="haul">{goods.map(({ t, n }) => <span key={t.id}><ItemIcon id={t.icon} size={24} />+{short(n)} {t.stuff}</span>)}</p>}
        <div className="prow">
          {!on && <PixelButton main onClick={() => dress(items)}>{many || !count ? tr('Wear strongest') : count > 2 ? tr('Wear all') : count > 1 ? tr('Wear both') : tr('Wear it')}</PixelButton>}
          {(more > 0 || on) && <PixelButton main={on} onClick={() => more ? next(true) : onClose()}>{more ? tr('Open next ({n})', { n: more }) : set ? tr('Keep for the set') : wait ? tr('Keep in bag') : tr('Done')}</PixelButton>}
          {!more && !on && <PixelButton onClick={onClose}>{tr('Keep in bag')}</PixelButton>}
        </div>
      </footer>}
      {fly && <Donning s={s} items={fly.ids} from={fly.from} was={{ ...fly.was, as: s.game.as }} now={{ ...s.game.worn, as: s.game.as }} stance={arm} realm={realm} tier={v.tier} onEnd={() => setFly(null)} />}
    </div>
  </dialog>
}
