import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { FastForward, Lock, Pause, Play, SkipForward, X } from 'lucide-react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { get, patchSettings, set } from '../../lib/store'
import { fault } from '../../lib/faults'
import { toHeading } from '../../lib/access'
import { useAccount } from '../../lib/cloud'
import { reportClan, setBanner, setSide, useClans } from '../../lib/clans'
import { useBoard } from '../../lib/ranks'
import { noteBattle } from '../../lib/battlecall'
import { isPhone } from '../../lib/native'
import { allowReminders, scheduleReminders } from '../../lib/reminders'
import { clearWar, loadClanRanks, loadReplay, loadWar, march, sawBattle, unseen, untold, useWar } from '../../lib/war'
import { isStill, party } from '../../components/juice'
import { Ask, Gives } from '../../components/Hint'
import { onBack, Sheet, toast } from '../../components/ui'
import { type Flag, LISTS, missing, type Part, PARTS, saysFlag, TRIMS } from '../rules/banner'
import type { War, Way } from '../rules/battle'
import type { Clan } from '../rules/clan'
import { SIDES, type Side } from '../rules/races'
import { readWorn } from '../rules/standing'
import { STANCES } from '../rules/stances'
import { type Battle, type Card, RANKS, rankAt, type Ranked, type Replay, settleWar, weekFor } from '../rules/war'
import { bannerSheet, emblem } from '../art/banner.js'
import type { Field, Gathered } from '../art/battle'
import { Chest, Gem, ItemIcon, PixelButton, realmStill, span } from './bits'
import { Crest } from './Nameplate'
import { pct, locale, num, tr } from '../../lib/words'
import { TUNING } from '../rules/tuning'
import { borrow, fought, sfx, soon } from '../../lib/sound'
import './war.css'

const why = (e: unknown) => toast((e as Error).message)
/** The rank a clan shows. Before its first battle it has none, and its banner a plain iron trim. */
const held = (c: { rating: number; battles: number }) => c.battles ? rankAt(c.rating) : null
export const trimOf = (c: { rating: number; battles: number }) => held(c) ?? 0

/** A clan's banner. */
export function Banderole({ b, side, trim, size, label }: { b: Flag; side: Side; trim: number; size: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), key = JSON.stringify([b, side, trim])
  useEffect(() => { const c = ref.current; if (!c) return; let over = false; bannerSheet(b, side, trim, size / 140 * Math.min(3, devicePixelRatio || 1)).then(x => { if (over) return; c.width = x.width; c.height = x.height; c.getContext('2d')!.drawImage(x, 0, 0); x.width = 0 }, () => {}); return () => { over = true } }, [key, size])
  return <canvas ref={ref} className="banderole" style={{ width: size, height: size / 140 * 180 }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
}
/** The rank as a word on a plate of its metal. */
export const RankPlate = ({ c }: { c: { rating: number; battles: number } }) => { const r = held(c); return r === null ? null : <span className="rankplate" style={{ '--a': TRIMS[r][0], '--b': TRIMS[r][1] } as CSSProperties}>{RANKS[r]}</span> }

// ---- in the background
/** Hands in the week of whoever marches, hears how the battles went and puts what they bring into the purse. */
export function WarRunner({ s }: { s: State }) {
  const user = useAccount().user?.id, named = !!useBoard().me, inOne = useClans().mine.length > 0, w = useWar(), day = today(), mine = weekFor(s.game, day), key = `${mine.week} ${mine.done} ${mine.usual}`, on = !!w.front?.march, at = useRef(0); at.current = w.at
  useEffect(() => { if (!user) clearWar() }, [user])
  useEffect(() => {
    if (!user || !named || !inOne) return
    const go = () => loadWar(user, weekFor(get().game, today())), h = setTimeout(go, 1500), look = () => { if (!document.hidden && Date.now() - at.current > 600_000) go() }; document.addEventListener('visibilitychange', look)
    return () => { clearTimeout(h); document.removeEventListener('visibilitychange', look) }
  }, [user, named, inOne, key, on, s.game.race])
  useEffect(() => {
    const f = w.front; if (!f || w.user !== user) return; const next = f.march && f.clans[f.march.clan]?.battles.some(b => b.won === null) ? f.at - f.skew : null
    if (noteBattle(next)) scheduleReminders(get()).catch(() => {})
  }, [w.front, user])
  useEffect(() => {
    const past = w.front?.past; if (w.user !== user || !past?.length || unseen()) return // what a battle brought would tell how it ended
    const got = settleWar(get().game, past, Date.now()); if (!got) return
    set(x => { const r = settleWar(x.game, past, Date.now()); return r ? { ...x, game: r.g } : x })
    const { gems, rank, end } = got.won; if (gems) { toast(end !== null ? tr('Season over: {rank}. +{n} gems', { rank: RANKS[end], n: num(gems) }) : tr('Your clan reached {rank}. +{n} gems', { rank: RANKS[rank!], n: num(gems) })); sfx('gem') }
  }, [w.front, w.seen, user])
  return null
}

// ---- the banner maker
export function BannerMaker({ clan, onClose }: { clan: Clan; onClose: () => void }) {
  const [b, setB] = useState(clan.banner), [part, setPart] = useState<Part>('emblem'), [busy, setBusy] = useState(false), [err, setErr] = useState(''), l = LISTS[clan.side], NAME: Record<Part, string> = { emblem: tr('Emblem'), pattern: tr('Pattern'), field: tr('Cloth'), second: tr('Accent@banner'), shape: tr('Shape@banner') }
  const pick = (n: number) => { const more = missing(part, n, clan.battles); if (more) return setErr(tr('Opens after {n} more battle, won or lost.|Opens after {n} more battles, won or lost.', { n: more })); setErr(''); setB(x => ({ ...x, [part]: n })) }
  const save = async () => { setBusy(true); try { await setBanner(clan.id, b); sfx('equip'); toast(tr('Your clan has a new banner')); onClose() } catch (e) { setErr((e as Error).message); setBusy(false) } }
  const says = (n: number) => part === 'emblem' ? l.emblem[n][1] : part === 'field' || part === 'second' ? l.field[n][0] : l[part][n], count = part === 'second' ? l.field.length : l[part].length
  return <Sheet title={tr('Clan banner')} onClose={onClose} foot={<button className="btn solid full" disabled={busy} onClick={save}>{busy ? tr('One moment…') : tr('Raise this banner')}</button>}>
    <div className={`game bannermaker ${clan.side}`}>
      <Banderole b={b} side={clan.side} trim={trimOf(clan)} size={168} label={saysFlag(b, clan.side)} />
      <p className="note" role="status">{err}</p>
      <div className="slots" role="radiogroup" aria-label={tr('Part of the banner')}>{PARTS.map(p => <button key={p} role="radio" aria-checked={p === part} onClick={() => { setPart(p); setErr('') }}>{NAME[p]}</button>)}</div>
      <div className={`choices ${part}`} role="radiogroup" aria-label={NAME[part]}>{Array.from({ length: count }, (_, n) => { const shut = missing(part, n, clan.battles) > 0; return <button key={part + n} role="radio" aria-checked={b[part] === n} className={shut ? 'shut' : ''} aria-label={shut ? `${says(n)}, ${tr('locked')}` : says(n)} onClick={() => pick(n)}>
        {part === 'emblem' ? <Emblem side={clan.side} n={n} /> : part === 'field' || part === 'second' ? <i style={{ background: l.field[n][1] }} /> : <Banderole b={{ ...b, [part]: n }} side={clan.side} trim={0} size={52} />}{shut && <Lock size={18} aria-hidden />}</button> })}</div>
    </div>
  </Sheet>
}
function Emblem({ side, n }: { side: Side; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { emblem(side, n).then(im => { const c = ref.current; if (!c) return; c.width = c.height = 144; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 144, 144) }, () => {}) }, [side, n])
  return <canvas ref={ref} aria-hidden />
}

/** Which side the clan is on. Its members may be of either, so this only decides the banner and who it meets. While a battle waits the change comes after it. */
export function Siding({ clan, onClose }: { clan: Clan; onClose: () => void }) {
  const [to, setTo] = useState<Side>(clan.turn ?? clan.side), [busy, setBusy] = useState(false), [err, setErr] = useState(''), waits = !!useWar().front?.clans[clan.id]?.battles.some(b => b.won === null)
  const save = async () => { setBusy(true); try { await setSide(clan.id, to); sfx('equip'); onClose() } catch (e) { setErr((e as Error).message); setBusy(false) } }
  return <Sheet title={tr('Side of the clan')} onClose={onClose} foot={<button className="btn solid full" disabled={busy || to === (clan.turn ?? clan.side)} onClick={save}>{busy ? tr('One moment…') : tr('Change the side')}</button>}>
    <div className="game sidings" role="radiogroup" aria-label={tr('Side of the clan')}>{(['dawn', 'maw'] as Side[]).map(x => <button key={x} role="radio" aria-checked={to === x} className={x} onClick={() => setTo(x)}><Banderole b={clan.banner} side={x} trim={trimOf(clan)} size={110} /><b>{SIDES[x].name}</b></button>)}</div>
    <p className="note">{tr('The side decides the banner and who you meet in battle. Heroes of both sides can march with the clan.')}</p>
    {waits && to !== clan.side && <p className="callout" role="status">{tr('This week the clan still fights for {side}. The change comes right after the battle.', { side: SIDES[clan.side].name })}</p>}
    {err && <p className="callout" role="alert">{err}</p>}
  </Sheet>
}

// ---- this week
const when = (t: number) => new Date(t).toLocaleString(locale, { weekday: 'long', hour: 'numeric', minute: '2-digit' })
const Side_ = ({ c, own, n, sum }: { c: Card; own?: boolean; n: string; sum?: string }) => <div className={`warcamp ${c.side}${own ? ' us' : ''}`}><Banderole b={c.banner} side={c.side} trim={trimOf(c)} size={96} label={saysFlag(c.banner, c.side)} /><b>{c.name}</b><span className="tags"><RankPlate c={c} />{c.bot && <i className="bot">{tr('Bots')}</i>}</span><small>{n}</small>{sum && <small>{sum}</small>}</div>
/** The battle of the week: against whom, when, who marches, and how the player's own week stands. */
export function WarPanel({ s, clan, onWatch }: { s: State; clan: Clan; onWatch: (b: Battle) => void }) {
  const user = useAccount().user?.id, w = useWar(), f = w.front, own = f?.clans[clan.id], [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [, tick] = useState(0)
  useEffect(() => { const h = setInterval(() => tick(n => n + 1), 30_000); return () => clearInterval(h) }, [])
  const mine = weekFor(s.game, today()); useEffect(() => { if (user && f && !own) loadWar(user, mine) }, [user, clan.id])
  if (!user) return null
  if (!f || !own) return <section className="war"><h2><ItemIcon id="runeblade" size={28} />{tr('Clan battle')}</h2><p className="wait" role="status">{w.bad ? tr('No word from the battlefield. It comes back when you are connected.') : tr('Calling the heralds…')}</p></section>
  const now = Date.now() + f.skew, b = own.battles.find(x => x.won === null && x.week === f.week), last = own.battles.find(x => x.won !== null), marches = f.march?.clan === clan.id ? f.march : null, news = last && last.came[last.own] > 0 && !w.seen.includes(last.id), over = now >= f.at, pips = Math.min(5, mine.usual), full = Math.min(1, mine.done / mine.usual)
  const go = async (yes: boolean, way: Way) => { setBusy(true); try { await march(user, clan.id, yes, way, mine); setAsk(false); if (yes && !marches) sfx('surge') } catch (e) { why(e) } setBusy(false) }
  const people = (n: number) => tr('{n} marching', { n: num(n) })
  return <section className="war">
    <h2><ItemIcon id="runeblade" size={28} /><span>{tr('Clan battle')}</span><Ask say={tr('How battles work')} title={tr('Clan battles')} what={tr('Every week your clan fights another clan')} tip={<Gives list={[{ art: <ItemIcon id="runeblade" size={44} />, big: tr('Do your habits'), small: tr('as many full days as usual let you fight at full strength') }, { art: <Chest grade="raid" size={48} />, big: tr('Get a chest'), small: tr('everyone who fights gets one, with {p} more after a win', { p: pct(TUNING.war.win) }) }, { art: <Gem size={40} />, big: tr('Earn gems'), small: tr('for each new clan rank, and more for top clans when a season ends') }]} />} /></h2>
    {news && last && <div className="fought"><p>{tr('The battle against {name} is over.', { name: last.cards[1 - last.own].name })}</p><PixelButton main spark onClick={() => onWatch(last)}>{last.watch ? tr('Watch the battle') : tr('See the result')}</PixelButton></div>}
    {b ? <div className={`versus-clans ${clan.side}`}><img src={realmStill(b.id.charCodeAt(0) % 2 ? 4 : 2)} alt="" aria-hidden /><Side_ c={untold({ ...b.cards[b.own], id: clan.id, wins: 0 })} own n={people(own.marching.length)} /><span className="vs" aria-hidden>{tr('VS')}</span><Side_ c={b.cards[1 - b.own]} n={b.cards[1 - b.own].bot ? tr('ready to fight') : people(b.foes)} />
      <p className="clock">{over ? tr('The armies are meeting now.') : <><b>{tr('{time} left', { time: span((f.at - now) / 1000) })}</b> <span>{when(f.at - f.skew)}</span></>}</p></div>
      : <p className="rest">{own.marching.length ? over ? tr('The next battle is drawn on Monday.') : tr('No clan to meet yet. The next one is drawn on Monday.') : tr('Nobody marches yet. The first one to step forward calls the clan to battle.')}</p>}
    {marches ? <div className="myweek"><div><b>{marches.now ? tr('You march with this clan') : tr('You march from Monday on')}</b><span className="pips" role="img" aria-label={tr('{done} of {all} full days', { done: num(mine.done), all: num(pips) })}>{Array.from({ length: pips }, (_, i) => <i key={i} className={mine.done / mine.usual * pips >= i + .999 ? 'on' : ''} />)}</span><small>{full >= 1 ? tr('You fight at full strength') : mine.done < 1 ? tr('One full day of habits and you are in') : tr('Each full day makes you stronger')}</small></div>
        <div className="slots ways" role="radiogroup" aria-label={tr('How you fight')}>{STANCES.map(x => <button key={x.id} role="radio" aria-checked={marches.way === x.id} disabled={busy} onClick={() => go(true, x.id)}><ItemIcon id={`stance-${x.id}`} size={30} />{x.name}</button>)}</div>
        {isPhone && <label className="check"><input type="checkbox" checked={s.settings.battle} onChange={async e => { const on = e.target.checked; if (on && !(await allowReminders())) return toast(tr('Reminders need notification access. You can allow it in the settings of your phone.')); patchSettings({ battle: on }) }} />{tr('Remind me when the battle is fought')}</label>}
        <button className="link" disabled={busy} onClick={() => go(false, marches.way)}>{tr('Stay at home')}</button></div>
      : <div className="prow"><PixelButton main spark={!f.march} disabled={busy} onClick={() => setAsk(true)}>{tr('March with this clan')}</PixelButton></div>}
    {ask && <Sheet title={tr('March with {name}', { name: clan.name })} onClose={() => setAsk(false)} foot={<button className="btn solid full" disabled={busy} onClick={() => go(true, 'melee')}>{busy ? tr('One moment…') : tr('March with this clan')}</button>}>
      <p>{tr('Members of both clans see your name, your hero and your gear in the battle, even if you are hidden on the leaderboard. Nobody sees your habits or how your week went.')}</p>{f.march && <p className="callout">{tr('You march with another clan now. You can fight for one at a time, and the change counts from Monday.')}</p>}</Sheet>}
  </section>
}

/** What a clan has done so far, for its members. */
export function Record({ clan, onWatch }: { clan: Clan; onWatch: (b: Battle) => void }) {
  const w = useWar(), l = (w.front?.clans[clan.id]?.battles ?? []).filter(b => b.won !== null && (w.seen.includes(b.id) || !b.came[b.own])); if (!l.length) return null
  return <section className="record"><h2>{tr('Battles')}</h2><ul>{l.map(b => { const foe = b.cards[1 - b.own], there = b.came[b.own] > 0, d = b.after - b.before; return <li key={b.id}><Banderole b={foe.banner} side={foe.side} trim={trimOf(foe)} size={40} /><div><b>{foe.name}</b><small>{!there ? tr('Your clan stayed at home') : b.won ? tr('Won') : tr('Lost')}{there && d ? ` · ${d > 0 ? '+' : '−'}${num(Math.abs(d))}` : ''}</small></div>{b.watch && there && <PixelButton label={tr('Watch the battle against {name}', { name: foe.name })} onClick={() => onWatch(b)}>{tr('Watch')}</PixelButton>}</li> })}</ul></section>
}

/** The clans of everybody, best first. */
export function ClanRanks() {
  const w = useWar(), [open, setOpen] = useState<Ranked | null>(null), [told, setTold] = useState(''), [err, setErr] = useState(''), load = (side: Side | null) => { setErr(''); loadClanRanks(side).catch(e => setErr((e as Error).message)) }; useEffect(() => load(null), [])
  return <section className="clanranks"><h2><ItemIcon id="layer-clans" size={28} />{tr('The strongest clans')}</h2>
    {w.front && <p className="note">{tr('Season {n}, {time} left', { n: w.front.season, time: span((w.front.ends - Date.now() - w.front.skew) / 1000) })}</p>}
    <div className="slots three sidepick" role="radiogroup" aria-label={tr('Side')}>{([null, 'dawn', 'maw'] as (Side | null)[]).map(x => <button key={x ?? 'all'} role="radio" className={x ?? ''} aria-checked={w.side === x} onClick={() => load(x)}>{x && <Crest side={x} size={20} />}{x ? SIDES[x].short : tr('Everyone')}</button>)}</div>
    {err ? <div className="callout" role="alert"><p>{err}</p><button className="link" onClick={() => load(w.side)}>{tr('Try again')}</button></div> : !w.ranks ? <p className="wait" role="status">{tr('Calling the heralds…')}</p> : !w.ranks.length ? <p className="rest">{tr('No clan has fought yet.')}</p>
      : <ol>{w.ranks.map(c => <li key={c.id}><button className={`clanrow ${c.side}${c.mine ? ' mine' : ''}`} onClick={() => { setTold(''); setOpen(c) }}><b className="place">{num(c.place)}</b><Banderole b={c.banner} side={c.side} trim={trimOf(c)} size={44} /><span className="who3"><strong>{c.name}</strong><small>{c.bot ? <i className="bot">{tr('Bots')}</i> : tr('{n} win|{n} wins', { n: c.wins })}</small></span><span className="score"><RankPlate c={c} /><b>{num(c.rating)}</b></span></button></li>)}</ol>}
    {open && <Sheet title={open.name} onClose={() => setOpen(null)}><div className={`game clancard ${open.side}`}><Banderole b={open.banner} side={open.side} trim={trimOf(open)} size={150} label={saysFlag(open.banner, open.side)} /><div><RankPlate c={open} /><p><Crest side={open.side} size={20} /> {SIDES[open.side].name}</p>{open.bot ? <p>{tr('A clan of bots. It stands in where no other clan is free.')}</p> : <><p>{tr('{n} member|{n} members', { n: open.members })}</p><p>{tr('{won} of {all} battles won', { won: num(open.wins), all: num(open.battles) })}</p></>}</div></div>
      {!open.bot && !open.mine && <button className="link" disabled={told === open.id} onClick={() => reportClan(open.id).then(() => setTold(open.id), why)}>{told === open.id ? tr('Reported. Thank you.') : tr('Report this name')}</button>}</Sheet>}
  </section>
}

// ---- watching it
type Result = { won: boolean; name: string; foe: string; before: number; after: number }
/** What is worth telling afterwards: only good things, and by name. */
function praise(w: War, own: 0 | 1) {
  const l = w.all.filter(u => u.side === own && u.f.n), top = [...l].sort((a, b) => b.felled - a.felled || b.dealt - a.dealt)[0], last = l.filter(u => u.hp > 0).sort((a, b) => b.dealt - a.dealt)[0], me = l.find(u => (u.f as { me?: boolean }).me)
  return [top && top.felled > 0 && tr('{name} brought down the most: {n}', { name: top.f.n, n: num(top.felled) }), last && last !== top && tr('{name} was still standing at the end', { name: last.f.n }), me && me !== top && me.felled > 0 && tr('You brought down {n}', { n: num(me.felled) })].filter((x): x is string => !!x)
}
/** A battle from the first horn to the last blow. Everything the page needs stands in the replay, so it looks the same for everybody. */
export function BattleView({ id, replay: given, own, cards, result, onClose }: { id: string; replay?: Replay; own: 0 | 1; cards: [Card, Card]; result: Result; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), cv = useRef<HTMLCanvasElement>(null), field = useRef<Field | null>(null), still = useMemo(isStill, []), [part, setPart] = useState(0), [stage, setStage] = useState<'gather' | 'fight' | 'over'>('gather'), [left, setLeft] = useState<[number, number]>([1, 1]), [all, setAll] = useState<[number, number]>([1, 1]), [paused, setPaused] = useState(false), [fast, setFast] = useState(false), [good, setGood] = useState<string[]>([]), [bad, setBad] = useState('')
  const run = useRef({ paused, fast }); run.current = { paused, fast }; const over = useRef(false)
  const finish = () => { const f = field.current; if (over.current) return; over.current = true; if (f) { f.t = Math.max(f.t, 0); while (f.w.over === null) f.go(.1); for (let i = 0; i < 12; i++) f.go(.05); f.draw(true); setLeft([...f.w.left]); setGood(praise(f.w, own)) } sawBattle(id); setPaused(false); setStage('over'); sfx(result.won ? 'victory' : 'found-0'); if (result.won) party() }
  const end = useRef(finish); end.current = finish
  useLayoutEffect(() => { const d = box.current!; d.showModal(); soon('hit', 'crit', 'bow', 'bolt', 'slam', 'swing', 'victory'); const back = onBack(onClose), quiet = borrow('boss'); return () => { back(); quiet() } }, [])
  useEffect(() => {
    let gone = false, art: Gathered | null = null, frame = 0, last = 0
    const RING: Record<string, string> = { melee: 'hit', ranged: 'bow', magic: 'bolt', crit: 'crit', clash: 'slam' }
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick); const f = field.current!, dt = Math.min(.1, (t - last) / 1000); last = t; if (document.hidden) return
      if (!run.current.paused) f.go(dt * (run.current.fast ? 2.5 : 1)); f.draw(true); setLeft(l => l[0] === f.w.left[0] && l[1] === f.w.left[1] ? l : [...f.w.left])
      if (f.heard.length) { fought(f.heard.map(n => RING[n]).join(' ')); f.heard.length = 0 }
      if (f.w.over !== null && f.w.t - f.w.end > 1.6 && !over.current) end.current()
    }
    ;(async () => {
      const r = given ?? await loadReplay(id); for (const a of r.armies) for (const f of a) f.w = readWorn(f.w) as Record<string, string>
      const m = await import('../art/battle.js'), wide = Math.min(1400, innerWidth) * Math.min(2, devicePixelRatio || 1); if (gone) return
      art = await m.gather({ armies: r.armies, realm: m.PLACES[r.seed % m.PLACES.length], banners: cards.map(c => [c.banner, c.side, trimOf(c)]) as [Flag, Side, number][], z: Math.max(.62, Math.min(1.1, wide / 1100)) }, x => { if (!gone) setPart(x) }, () => gone)
      if (gone) return art.drop(); setAll([r.armies[0].length, r.armies[1].length]); setLeft([r.armies[0].length, r.armies[1].length]); const f = field.current = new m.Field(cv.current!, art, r.armies, r.seed)
      if (still) { end.current(); return } setStage('fight'); sfx('surge'); last = performance.now(); f.draw(true); frame = requestAnimationFrame(tick)
    })().catch(e => { if (gone) return; fault('battle', e); setBad((e as Error).message); sawBattle(id); setStage('over') })
    return () => { gone = true; cancelAnimationFrame(frame); field.current = null; art?.drop() }
  }, [])
  useEffect(() => { if (stage === 'over') toHeading(box.current) }, [stage])
  const Bar_ = ({ n }: { n: 0 | 1 }) => <div className={`host ${cards[n].side}`}><b>{cards[n].name}</b><span role="img" aria-label={tr('{n} still standing', { n: num(left[n]) })}><i style={{ width: `${left[n] / all[n] * 100}%` }} /><em aria-hidden>{num(left[n])}</em></span></div>
  const d = result.after - result.before, up = rankAt(result.after) > rankAt(result.before)
  return <dialog ref={box} className={`battle ${stage}`} aria-label={tr('{a} against {b}', { a: cards[0].name, b: cards[1].name })} onCancel={e => { e.preventDefault(); onClose() }}>
    <header className="hosts">{stage !== 'gather' && !bad && <><Bar_ n={0} /><Bar_ n={1} /></>}<button className="icon-btn" aria-label={tr('Close')} onClick={onClose}><X size={24} /></button></header>
    <canvas ref={cv} role="img" aria-label={tr('The battle')} />
    {stage === 'gather' && <div className="gathering"><div>{cards.map((c, i) => <Side_ key={i} c={c} own={i === own} n={SIDES[c.side].cry} />)}</div><p role="status">{tr('The armies gather…')}</p><span className="fill" aria-hidden><i style={{ width: `${part * 100}%` }} /></span></div>}
    {stage === 'fight' && <footer><button className="icon-btn" aria-label={paused ? tr('Go on') : tr('Pause')} onClick={() => setPaused(!paused)}>{paused ? <Play size={24} /> : <Pause size={24} />}</button><button className="icon-btn" aria-label={tr('Faster')} aria-pressed={fast} onClick={() => setFast(!fast)}><FastForward size={24} /></button><button className="icon-btn" aria-label={tr('To the end')} onClick={finish}><SkipForward size={24} /></button></footer>}
    {stage === 'over' && <div className="verdict"><div className={result.won ? 'won' : 'lost'}><h2>{result.won ? tr('Victory') : tr('Defeat')}</h2>{bad && <p>{bad}</p>}<p>{result.won ? tr('The field belongs to {name}.', { name: result.name }) : tr('{name} was stronger this week.', { name: result.foe })}</p>
      {d !== 0 && <p className="rating"><RankPlate c={{ rating: result.after, battles: 1 }} /><b>{num(result.after)}</b><em className={d > 0 ? 'up' : ''}>{d > 0 ? '+' : '−'}{num(Math.abs(d))}</em></p>}{up && <p className="gold">{tr('A new rank: {rank}', { rank: RANKS[rankAt(result.after)] })}</p>}
      {good.length > 0 && <ul>{good.map(x => <li key={x}>{x}</li>)}</ul>}<PixelButton main onClick={onClose}>{tr('Done')}</PixelButton></div></div>}
  </dialog>
}
export const Watch = ({ b, onClose }: { b: Battle; onClose: () => void }) => <BattleView id={b.id} own={b.own} cards={b.cards} result={{ won: !!b.won, name: b.cards[b.own].name, foe: b.cards[1 - b.own].name, before: b.before, after: b.after }} onClose={onClose} />
