import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Moon } from 'lucide-react'
import type { Go, Tab } from '../../App'
import { Gives } from '../../components/Hint'
import { burst, party } from '../../components/juice'
import { Sheet } from '../../components/ui'
import { agedLeft, aim, canCut, chasedOf, chaseOf, chestsUp, cut, nearTo, RECIPES, SETS } from '../rules/chase'
import { isOpen } from '../rules/chapters'
import { gather } from '../rules/layers'
import { gives, questOf, type Seeker, veiled } from '../rules/quests'
import { streaksOf } from '../rules/signals'
import { HabitIcon } from '../../components/ui'
import { get } from '../../lib/store'
import { today } from '../../lib/dates'
import { useDesk } from '../../lib/desk'
import { WOOD } from '../rules/grove'
import { type ChaseId, CHASED, slotsFor } from '../rules/items'
import { TRADE } from '../rules/trades'
import { TUNING } from '../rules/tuning'
import { dress, lookOf, seenAt } from '../rules/wardrobe'
import type { Game, Item, TradeId, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, Portrait, RARITY, tint } from './bits'
import { Compare, FOCUS, KitSteps, stanceFor, Tooltip } from './Items'
import { spot, toSet } from './spot'
import { equip, play, useArt } from './useGame'
import { takeOff, wear, wearSet } from '../rules/game'
import { KITS } from '../rules/kits'
import { sfx, soon } from '../../lib/sound'
import { locale, tr } from '../../lib/words'
import './chase.css'

const C = TUNING.chase, at = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(locale, { hour: 'numeric' }), HOURS = C.fish.hours.map(([a, b]) => `${at(a)} – ${at(b)}`)
type Tips = Parameters<typeof Gives>[0]['list']
const tip = (id: string, big: string, small: string) => ({ art: <ItemIcon id={id} size={46} />, big, small })
/** How each set is found, in pictures. */
const HOW: Record<ChaseId, () => Tips> = {
  mine: () => [tip(CHASED.mine[0].id, tr('{n} pieces', { n: C.mine.pieces }), tr('make one item')), { art: <ItemIcon id="way" size={44} />, big: tr('Go deeper'), small: tr('some floors hide a piece') }],
  wood: () => [{ art: <ItemIcon id="tree-oak-ancient" size={48} />, big: tr('Fell ancient trees'), small: tr('let ripe trees stand until they are ancient') }, { art: <ItemIcon id="heartwood" size={44} />, big: tr('Carve an item'), small: tr('you choose which one') }],
  fish: () => [tip('tool-fish', tr('Perfect pulls'), tr('each one brings an item closer')), { art: <Moon size={40} aria-hidden />, big: tr('Dawn and dusk'), small: tr('then every pull counts: {hours}', { hours: HOURS.join(', ') }) }],
  hunt: () => [tip('layer-hunt', tr('Reach the highest rank'), tr('each enemy drops one item there'))],
  delve: () => [tip('layer-dungeons', tr('Do well in a run'), tr('each dungeon has its own items')), tip('relic-tooth', tr('Fight the weekly boss'), tr('for one more item each week'))],
  pets: () => [tip('treat', tr('Level {n}', { n: TUNING.quests.pet }), tr('a pet that reaches it brings an item')), tip('layer-pets', tr('Last form'), tr('a pet that reaches it brings a better item'))],
  streak: () => [{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Keep one habit going'), small: tr('longer streaks bring more items, and you keep them') }],
  march: () => [tip('layer-march', tr('Take a fortress'), tr('each holds one item')), tip('relic-horn', tr('Beat a captain'), tr('for one more item on each march'))],
  rivals: () => [tip('layer-rivals', tr('First win@rival'), tr('against a rival brings their helmet')), tip('rival-5', tr('Win {n} times', { n: TUNING.rivals.wins }), tr('and you get their weapon'))],
  feathers: () => [tip('ascension', tr('Ascend after {n} full days', { n: TUNING.feathers.full }), tr('each time brings one item')), tip('of-tome', tr('Keep your vows'), tr('for the last three items'))],
  weekly: () => [tip('sigil-wolf', tr('Different sigils'), tr('every second new sigil brings a cloak'))],
  secret: () => [tip('layer-wardrobe', tr('Solve the riddles'), tr('try everything, in any part of the game'))]
}
/** The page each set belongs to, and the picture of the set. */
const PAGE: Record<Exclude<ChaseId, TradeId>, [icon: string, name: string, front: string]> = {
  hunt: ['layer-hunt', tr('Bestiary'), 'he-fang'], delve: ['layer-dungeons', tr('Dungeons'), 'he-jail'], pets: ['layer-pets', tr('Pets'), 'ne-tusk'], streak: ['tab', tr('Streaks'), 'he-link'], march: ['layer-march', tr('The Long March'), 'he-siege'],
  rivals: ['layer-rivals', tr('Rivals'), 'he-horn'], feathers: ['ascension', tr('Ascension'), 'he-sky'], weekly: ['layer-spirit', tr('Weekly challenge'), 'ba-wolf'], secret: ['layer-wardrobe', tr('Wardrobe'), 'layer-wardrobe']
}
const crafted = (set: ChaseId): set is TradeId => set in TRADE
/** What the rules need to know how far one is. Streaks are only worked out when something asks for them. */
const seeker = (g: Game): Seeker => { let l: ReturnType<typeof streaksOf> | null = null; return { f: gather(g, today()), streaks: () => l ??= streaksOf(get()) } }
/** What is still missing for one of them. */
function Needs({ g, item }: { g: Game; item: Item }) {
  const { set, n } = chaseOf(item.id)!, has = chasedOf(g).has(item.id), before = CHASED[set][n - 1], q = questOf(seeker(g), item.id)
  if (q) return q.riddle ? <p className="c-riddle">{q.riddle}</p> : <><p className={'c-deed' + (has ? ' on' : '')}>{has && <Check size={22} strokeWidth={4} aria-hidden />}{q.says}</p>{!has && q.goal.of > 1 && <div className="closer"><Bar kind="xp" value={q.goal.n} max={q.goal.of} label={q.says} /><b>{q.goal.n}/{q.goal.of}</b></div>}</>
  if (has) return null
  if (set === 'wood') { const o = g.grove, r = RECIPES[item.id], row = [...r.trees.map(t => ({ id: `tree-${t.k}-ancient`, name: tr('Ancient {tree}', { tree: WOOD[t.k].name }), have: o ? agedLeft(o, t.k) : 0, need: t.n })), { id: 'heartwood', name: tr('Heartwood'), have: o?.heart ?? 0, need: r.heart }]
    return <ul className="needs">{row.map(x => <li key={x.id} className={x.have >= x.need ? 'on' : ''}><ItemIcon id={x.id} size={46} /><span>{x.name}</span><b>{Math.min(x.have, x.need)}/{x.need}</b></li>)}</ul> }
  if (before && !chasedOf(g).has(before.id)) return <p className="after"><ItemIcon id={before.id} size={40} hidden />{tr('Comes after {what}', { what: before.name })}</p>
  if (set === 'fish') { const u = chestsUp(g.water); return <div className="closer"><Bar kind="xp" value={u.into} max={u.need} label={tr('The next chest')} /><b>{u.into}/{u.need}</b></div> }
  const k = (g.dig?.pieces ?? 0) - n * C.mine.pieces; return <div className="shards" role="img" aria-label={tr('{n} of {max} pieces', { n: k, max: C.mine.pieces })}>{Array.from({ length: C.mine.pieces }, (_, i) => <i key={i} className={i < k ? 'on' : ''}><ItemIcon id={item.id} size={38} hidden={i >= k} /></i>)}</div>
}
/** One of them: the hero with it on, what is missing, and a way to show it or to carve it. Opened from the wardrobe (brief) it shows how it looks, and the book says how to get it. */
export function ChaseSheet({ g, v, item, motion, fresh, brief, go, onClose }: { g: Game; v: View; item: Item; motion: boolean; fresh?: boolean; brief?: boolean; go?: Go; onClose: () => void }) {
  const { set, n } = chaseOf(item.id)!, art = useArt(), slot = slotsFor(item)[0], has = chasedOf(g).has(item.id), shown = seenAt(g, slot) === item.id, on = slotsFor(item).find(p => g.worn[p] === item.id), look = { ...lookOf(g), [slot]: item.id }, ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (fresh) { sfx('found-3'); burst(ref.current, { n: 26, reach: 130, size: 20, ring: true }); party(ref.current) } }, [fresh])
  if (look.oath) { const mine = { weapon: 'blade', ranged: 'bow', magic: 'staff' }[slot as 'weapon']; if (mine) look.oath = look.oath.split(' ').filter(x => !x.startsWith(mine)).join(' ') || undefined }
  const book = brief && go && !has && <PixelButton main onClick={() => { toSet(set); go('book') }}>{tr('How to get it')}</PixelButton>
  if (veiled(g, item.id)) return <Sheet title={tr('Still a secret')} onClose={onClose} foot={<div className="game prow" style={tint(art, v.realm)}>{book || <PixelButton main onClick={onClose}>{tr('Close')}</PixelButton>}</div>}><div className="game itemview chased" style={tint(art, v.realm)}><b className="c-dark" aria-hidden>?</b>{!brief && <Needs g={g} item={item} />}</div></Sheet>
  const foot = <div className="game prow" style={tint(art, v.realm)}>
    {has ? <>{!brief && <PixelButton main onClick={() => { equip(x => on ? takeOff(x, on) : wear(x, item.id)); onClose() }}>{on ? tr('Take off') : tr('Equip')}</PixelButton>}{shown ? brief && <PixelButton main onClick={onClose}>{tr('Close')}</PixelButton> : !on && <PixelButton main={brief} onClick={() => { play(x => dress(x, slot, item.id)); sfx('equip'); onClose() }}>{tr('Only the look')}</PixelButton>}</>
      : book || (set === 'wood' && g.grove ? <><PixelButton main spark disabled={!canCut(g, item.id)} onClick={() => play(x => cut(x, item.id))}>{tr('Carve it')}</PixelButton>{!canCut(g, item.id) && <PixelButton onClick={() => play(x => aim(x, item.id))}>{g.grove.aim === item.id ? tr('Stop saving up') : tr('Save up for it')}</PixelButton>}</> : <PixelButton main onClick={onClose}>{tr('Close')}</PixelButton>)}</div>
  return <Sheet title={item.name} onClose={onClose} foot={foot}><div className="game itemview chased" ref={ref} style={{ ...tint(art, v.realm), ['--r' as string]: RARITY[item.rarity].color }}>
    <Portrait className="big-hero" worn={look} stance={stanceFor(item, look)} race={g.race} realm={v.realm} tier={v.tier} part={FOCUS[item.slot]} motion={motion} label={tr('Your hero with {what}', { what: item.name })} cheer={+has} />
    <p className="whence">{set === 'streak' ? <HabitIcon name="tab-today" size={28} /> : <ItemIcon id={crafted(set) ? `tool-${set}` : PAGE[set][0]} size={30} />}{crafted(set) ? TRADE[set].name : PAGE[set][1]}<span>{n + 1}/{CHASED[set].length}</span></p>
    {!brief && <Needs g={g} item={item} />}
    {!brief && <><Tooltip item={item} g={g} level={v.level} />{has && !on && <Compare g={g} item={item} pos={slot} level={v.level} />}</>}
    {(brief || !item.note) && <p className="saying">{item.note ?? SETS[set].about}</p>}
    {!has && g.grove?.aim === item.id && <p className="dim">{tr('The trees it needs are left to grow ancient when you let the grove be tended for you.')}</p>}
  </div></Sheet>
}
/** Shows one the moment it is found. Only for the professions: the others turn up in the middle of something else, so there a toast says it (Keeper). */
function useFound(g: Game, set: ChaseId) {
  const has = chasedOf(g), n = CHASED[set].filter(i => has.has(i.id)).length, [item, setItem] = useState<Item | null>(null), [fresh, setFresh] = useState(false), was = useRef(has)
  useEffect(() => soon('found-3', 'equip'), [])
  useEffect(() => { const got = CHASED[set].find(i => has.has(i.id) && !was.current.has(i.id)); was.current = has; if (!got || !crafted(set)) return; const t = setTimeout(() => { setFresh(true); setItem(got) }, set === 'wood' ? 0 : 1100); return () => clearTimeout(t) }, [n])
  return { has, n, item, fresh, show: (i: Item | null) => { setFresh(false); setItem(i) } }
}
/** On the page of a profession: nothing at all, until an item was found there. */
export function Found({ g, v, set, motion }: { g: Game; v: View; set: TradeId; motion: boolean }) {
  const f = useFound(g, set); return f.item && <ChaseSheet g={g} v={v} item={f.item} motion={motion} fresh={f.fresh} onClose={() => f.show(null)} />
}
/** Where a set is found: the page, what it is called there, and the wave that opens it. */
const WAY: Record<Exclude<ChaseId, 'secret'>, [tab: Tab, name: string, opens?: keyof typeof TUNING.opens]> = {
  mine: ['trades', TRADE.mine.name, 'mine'], wood: ['trades', TRADE.wood.name, 'wood'], fish: ['trades', TRADE.fish.name, 'fish'], hunt: ['hunt', PAGE.hunt[1], 'hunt'], delve: ['dungeons', PAGE.delve[1], 'dungeons'], pets: ['pets', PAGE.pets[1]], streak: ['home', tr('Today')],
  march: ['march', PAGE.march[1], 'march'], rivals: ['rivals', PAGE.rivals[1], 'rivals'], feathers: ['feathers', PAGE.feathers[1], 'feathers'], weekly: ['weekly', PAGE.weekly[1], 'weekly']
}
/** The way to where a set is found, or the wave that opens it. Secrets have none: that is the secret. */
function GoThere({ g, set, go }: { g: Game; set: ChaseId; go: Go }) {
  if (set === 'secret') return null
  const [to, name, opens] = WAY[set]
  if (opens && !isOpen(g, opens)) return <PixelButton disabled onClick={() => {}}><ItemIcon id="lock" size={24} />{tr('{what}, opens at wave {n}', { what: name, n: TUNING.opens[opens] })}</PixelButton>
  return <PixelButton main onClick={() => { toSet(set); if (crafted(set)) spot.trade = set; spot.ascend = set === 'feathers'; go(to, 'book') }}>{tr('Go to {what}', { what: name })}<ChevronRight size={22} strokeWidth={3.4} aria-hidden /></PixelButton>
}
/** One set: how its items are found, the way there, all of them, and what the whole set gives. */
function OneSet({ g, set, go, show }: { g: Game; set: ChaseId; go: Go; show: (i: Item) => void }) {
  const has = chasedOf(g), list = CHASED[set], n = list.filter(i => has.has(i.id)).length, k = useMemo(() => seeker(g), [g])
  return <div className="chase" id={`set-${set}`}>
    <Gives list={HOW[set]()} />
    <div className="twelve">{list.map(i => { const got = has.has(i.id), q = questOf(k, i.id), part = q ? q.riddle ? 0 : q.goal.n / q.goal.of : nearTo(g, i.id), dark = veiled(g, i.id), ready = canCut(g, i.id); return <button key={i.id} className={got ? 'has' : ready ? 'ready' : ''} style={{ ['--r' as string]: RARITY[i.rarity].color, ['--part' as string]: part }} aria-label={dark ? tr('Still a secret') : got ? i.name : ready ? `${i.name}, ${tr('Carve it')}` : tr('{what}, not found yet', { what: i.name })} onClick={() => show(i)}>{dark ? <b className="c-dark" aria-hidden>?</b> : <ItemIcon id={i.id} size={46} hidden={!got} />}{got && seenAt(g, slotsFor(i)[0]) === i.id && <Check size={16} strokeWidth={4} aria-hidden />}{!got && part > 0 && <i aria-hidden />}{g.grove?.aim === i.id && <em aria-hidden><ItemIcon id="heartwood" size={18} /></em>}</button> })}</div>
    <div className={'itip kitcard whole' + (n === list.length ? ' on' : '')}><h3>{n === list.length && <Check size={20} strokeWidth={4} aria-hidden />}{tr('Whole set')}<span>{n}/{list.length}</span></h3>{gives(set).map(x => <p key={x} className={n === list.length ? 'green' : ''}>{x}</p>)}<p className="dim">{n === list.length ? tr('Yours for good, worn or not') : tr('For good, worn or not, once you have found all {n}', { n: list.length })}</p></div>
    {KITS.filter(x => x.set === set).map(x => { const mine = x.items.filter(id => has.has(id)).length, next = mine >= x.tiers[0].at ? wearSet(g, x, today()) : g; return <div className="itip kitcard" key={x.id}><KitSteps g={g} kit={x} />{next !== g && <PixelButton onClick={() => equip(y => wearSet(y, x, today()))}>{tr('Wear the set')}</PixelButton>}</div> })}
    {set !== 'secret' && <div className="prow"><GoThere g={g} set={set} go={go} /></div>}
  </div>
}
/** Every set of items in the game in one list, in the Book of Deeds. One is open at a time: below its name on the phone, beside the list on a desktop. */
export function ItemSets({ g, v, motion, go, children }: { g: Game; v: View; motion: boolean; go: Go; children?: ReactNode }) {
  const desk = useDesk(), has = chasedOf(g), [open, setOpen] = useState<ChaseId | null>(spot.set ?? (desk ? 'mine' : null)), at = open ?? (desk ? 'mine' : null), ref = useRef<HTMLDivElement>(null), f = useFound(g, at ?? 'mine')
  useEffect(() => { if (spot.set && !desk) ref.current?.querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'center' }) }, [])
  const pick = (set: ChaseId) => { const next = !desk && open === set ? null : set; spot.set = next ?? undefined; setOpen(next); if (next && !desk) requestAnimationFrame(() => ref.current?.querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'nearest' })) }
  const one = at && <OneSet key={at} g={g} set={at} go={go} show={f.show} />
  // The sheet stands outside of the list, or it would take on the look of a row.
  return <><div className="sets" ref={ref}><ul className="rows shelves">{children}{(Object.keys(CHASED) as ChaseId[]).map(set => { const list = CHASED[set], n = list.filter(i => has.has(i.id)).length, on = at === set, ready = set === 'wood' && !!g.grove?.aim && canCut(g, g.grove.aim)
    return <li key={set} className={on ? 'on' : ''}><button aria-expanded={on} aria-controls={on ? `set-${set}` : undefined} onClick={() => pick(set)}><ItemIcon id={crafted(set) ? list[10].id : PAGE[set][2]} size={42} /><span className="wide"><b>{SETS[set].name} {set !== 'secret' && <em>{set === 'streak' ? PAGE.streak[1] : WAY[set][1]}</em>}</b><Bar kind="xp" value={n} max={list.length} label={SETS[set].name} /></span>{ready && <i className="ping" role="img" aria-label={tr('Something is ready')} />}{n === list.length && <Check className="done" size={22} strokeWidth={4} aria-hidden />}<small>{n}/{list.length}</small><ChevronDown size={20} aria-hidden /></button>{on && !desk && one}</li> })}</ul>
    {desk && at && <section className="panel one-set"><h2>{SETS[at].name}</h2>{one}</section>}</div>
    {f.item && <ChaseSheet g={g} v={v} item={f.item} motion={motion} fresh={f.fresh} go={go} onClose={() => f.show(null)} />}</>
}
