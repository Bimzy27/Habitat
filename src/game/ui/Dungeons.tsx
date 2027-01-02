import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { toHeading } from '../../lib/access'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { get, set } from '../../lib/store'
import { today } from '../../lib/dates'
import { LAB } from '../../lib/lab'
import { useAccount } from '../../lib/cloud'
import { clearRaid, loadRaid, runsOf, useRaid } from '../../lib/raid'
import { useBoard } from '../../lib/ranks'
import { Ask, Gives } from '../../components/Hint'
import { burst, isStill, party, punch } from '../../components/juice'
import { HabitIcon, onBack } from '../../components/ui'
import { gather } from '../rules/layers'
import { inCoins } from '../rules/coin'
import { fighter } from '../rules/game'
import { type Bar as Life, blowsAt, blowsOf, BOON, type BoonId, delveAll, type Door, DOORS, doorsFor, enter, type Haul, leader, plainPicks, raidBoss, raidRealm, ROOMS, roomsOf, settleRaid, shareOf, weekOf } from '../rules/dungeon'
import { lead, longestShown } from '../rules/purse'
import { raceOf, SIDES, type Side } from '../rules/races'
import { standing } from '../rules/standing'
import { TRADES } from '../rules/trades'
import { TUNING } from '../rules/tuning'
import type { View } from '../rules/types'
import { Bar, Chest, Coin, Count, ItemIcon, PixelButton, realmStill, span } from './bits'
import { Arena, type Hit } from './Arena'
import { Crest } from './Nameplate'
import { foe } from './Road'
import { NamePicker } from './Ranks'
import { SignIn } from '../../screens/Account'
import { play } from './useGame'
import { locale, num, pct, spell, tr } from '../../lib/words'
import { borrow, sfx, soon } from '../../lib/sound'
import './dungeons.css'

const D = TUNING.delve

/** Hands in what was done in the dungeons and brings back how the fight stands, for someone with a name on the leaderboard. Nothing is lost while offline: the runs stay with the hero. */
export function RaidRunner({ s }: { s: State }) {
  const user = useAccount().user?.id, named = !!useBoard().me, r = useRaid(), runs = s.game.delve?.runs, last = runs?.at(-1)?.at, open = !!s.game.delve, sent = useRef<number | undefined>(undefined)
  useEffect(() => { if (!user) { clearRaid(); sent.current = undefined } }, [user])
  useEffect(() => {
    if (!user || !open) return
    const go = async () => {
      const now = Date.now(), x = get(), mine = runsOf(x.game, weekOf(now)), top = mine.at(-1)?.at
      if (await loadRaid(user, named && mine.length ? { hero: { ...standing(x, today(), now), held: lead(x, today()) }, runs: mine } : undefined)) sent.current = top
    }
    const h = setTimeout(go, 900), look = () => { if (!document.hidden && Date.now() - at.current > 600_000) go() }; document.addEventListener('visibilitychange', look)
    return () => { clearTimeout(h); document.removeEventListener('visibilitychange', look) }
  }, [user, named, open, last, s.game.race])
  const at = useRef(0); at.current = r.at
  // A week that is over puts its chest among the others.
  useEffect(() => { const past = r.raid?.past; if (r.user === user && past?.length) set(x => { const g = settleRaid(x.game, past); return g === x.game ? x : { ...x, game: g } }) }, [r.raid, user])
  return null
}

export const Blade = ({ list, max = Math.max(1, ...list), now = -1 }: { list: number[]; max?: number; now?: number }) => <i className="edges" aria-hidden>{list.map((b, i) => <i key={i} className={i < now ? 'spent' : i === now ? 'now' : ''} style={{ height: `${Math.round(26 + 74 * Math.sqrt(b / max))}%` }} />)}</i>
const life = (b: Life) => { const down = Math.floor(b.damage / b.health); return { down, left: b.health - b.damage % b.health } }

/** How both sides stand against the boss of the week. */
function Raid({ s, week, go }: { s: State; week: string; go: Go }) {
  const user = useAccount().user?.id, name = useBoard().me, r = useRaid(), raid = r.user === user && r.raid?.week === week ? r.raid : null, own = raceOf(s.game.race).side, [naming, setNaming] = useState(false), [enter, setEnter] = useState(false), realm = raidRealm(week), ahead = raid && leader(raid.sides), ends = (raid?.ends || Date.parse(week) + 7 * 86_400_000) - Date.now()
  useEffect(() => { if (!user) return; const load = () => { if (!document.hidden) loadRaid(user) }; const h = setInterval(load, 60_000); return () => clearInterval(h) }, [user])
  return <section className="raid">
    <img className="far" src={realmStill(realm)} alt="" /><img className="fiend" src={foe(realm)} alt="" />
    <header><div><h3>{raidBoss(week)}</h3><small>{tr('{time} left', { time: span(ends / 1000) })}</small></div><Ask say={tr('How the raid works')} title={tr('The weekly boss')} tip={<Gives list={[{ art: <ItemIcon id="runeblade" size={44} />, big: tr('Finish a dungeon'), small: tr('every run hurts the boss for your side') }, { art: <Chest grade="raid" size={48} />, big: tr('Get a chest'), small: tr('on Monday, if you fought') }, { art: <Crest side={own} size={44} />, big: `+${pct(D.bonus)}`, small: tr('more in the chest for the side that got further') }]} />} /></header>
    {raid ? <div className="lives">{(['dawn', 'maw'] as Side[]).map(k => { const b = raid.sides[k], { down, left } = life(b); return <div key={k} className={`${k}${k === own ? ' ours' : ''}`}><Crest side={k} size={38} /><div><p><b>{SIDES[k].name}</b><em>{pct(Math.floor(shareOf(b) * 1000) / 1000)}</em></p><Bar kind="boss" value={left} max={b.health} label={SIDES[k].name} /><small><span>{num(left)}</span>{down > 0 && <span className="gold">{tr('{n} down@bosses', { n: down })}</span>}<span>{tr('{n} fighter|{n} fighters', { n: b.fighters })}</span></small></div></div> })}
      <p className="tally">{ahead && <span>{tr('In front: {side}', { side: SIDES[ahead].name })}</span>}{raid.mine.damage > 0 && <span className="teal">{tr('Your damage: {n}', { n: num(raid.mine.damage) })}</span>}</p></div>
      : <div className="lives"><Bar kind="boss" value={1} max={1} label={raidBoss(week)} /></div>}
    {LAB ? <p className="say">The raid is off in the test lab. The dungeons work.</p> : !user ? <div className="prow"><PixelButton main onClick={() => setEnter(true)}>{tr('Sign in and fight for your side')}</PixelButton></div> : raid && !raid.named && !name ? <div className="prow"><PixelButton main spark onClick={() => setNaming(true)}>{tr('Choose a name and join in')}</PixelButton></div> : r.bad && !raid ? <p className="say">{tr('No word from the front. Your runs are kept and count later.')}</p> : null}
    {naming && <NamePicker s={s} onClose={() => setNaming(false)} />}{enter && <SignIn onClose={() => setEnter(false)} />}
  </section>
}

export function Dungeons({ s, v, go }: { s: State; v: View; go: Go }) {
  const day = today(), streak = lead(s, day), hero = fighter(v, streak), [door, setDoor] = useState<Door | null>(null), week = weekOf(Date.now()), open = doorsFor(streak), longest = useMemo(() => longestShown(s), [s.habits, s.logs, s.skips, s.game.guards]), [got, setGot] = useState<{ n: number; haul: Haul } | null>(null)
  const all = () => { const was = get().game.gold; let n = 0, haul: Haul = { gold: 0 }; play(x => { const f = gather(x, day), y = delveAll(f, hero, Date.now()); n = (y.delve?.spent ?? 0) - (x.delve?.spent ?? 0); haul = { gold: Math.round(y.gold - x.gold), mats: Object.fromEntries(TRADES.map(t => [t.id, Math.round((y.trades[t.id]?.s ?? 0) - (x.trades[t.id]?.s ?? 0))])) }; return y }); if (get().game.gold !== was) setGot({ n, haul }) }
  return <>
    <Raid s={s} week={week} go={go} />
    <section className="craft">
      <h2><ItemIcon id="key" size={28} /><span>{tr('Four gates')}</span><Ask say={tr('How dungeons work')} title={tr('How dungeons work')} tip={<Gives list={[{ art: <HabitIcon name="tab-today" size={44} />, big: tr('Keep your streak'), small: tr('a longer one opens harder dungeons with better rewards') }, { art: <ItemIcon id="key" size={46} />, big: tr('{n} key|{n} keys', { n: TUNING.fullDay / D.effort }), small: tr('for a full day of habits') }, { art: <ItemIcon id="layer-dungeons" size={46} />, big: tr('1 key'), small: tr('is what one run costs') }]} />} /></h2>
      <div className="gauge"><span className={v.keys ? 'have' : ''}><ItemIcon id="key" size={30} />{tr('{n} key|{n} keys', { n: v.keys })}</span><span className={streak ? 'have' : ''}><HabitIcon name="tab-today" size={28} />{tr('Streak: {days}', { days: spell(streak, 'day') })}</span></div>
      <ol className="doors">{DOORS.map(d => { const free = streak >= d.days, n = blowsAt(d, v.power); return <li key={d.days} className={free ? '' : 'shut'}>
        <img src={realmStill(d.realm)} alt="" /><span className="gate" aria-hidden><ItemIcon id="layer-dungeons" size={62} hidden={!free} /><b>{d.days}</b></span>
        <div><h3>{d.name}</h3>{free ? <><p className="pays"><span><ItemIcon id="runeblade" size={20} />{tr('{n} of {max} blows', { n, max: D.blows[1] })}</span><span><Coin size={17} />{tr('up to {n}', { n: inCoins(v.rate * d.hours) })}</span></p></> : <><p>{tr('Opens with a streak of {days}', { days: spell(d.days, 'day') })}</p><Bar kind="wave" value={streak} max={d.days} label={tr('Way there')} /></>}</div>
        {free && <PixelButton main={d === open.at(-1)} disabled={!v.keys} label={tr('Enter {place}', { place: d.name })} onClick={() => { setGot(null); setDoor(d) }}>{tr('Enter')}</PixelButton>}</li> })}</ol>
      <p className="says" role="status">{got ? <><span>{tr('{n} run done|{n} runs done', { n: got.n })}</span><Loot haul={got.haul} /></> : !streak ? tr('One habit today opens the first door') : DOORS.some(d => d.days > streak && d.days <= longest) ? tr('Rest and skipped days hold a streak, but open no gate.') : v.keys ? '' : tr('Your habits bring new keys')}</p>
      {open.length > 0 && v.keys > 0 && <div className="prow"><PixelButton onClick={all}>{tr('Fight for me')}</PixelButton></div>}
    </section>
    {door && <Run key={door.days} s={s} v={v} door={door} streak={streak} week={week} onClose={() => setDoor(null)} />}
  </>
}
export const Loot = ({ haul }: { haul: Haul }) => <span className="haul">{haul.gold > 0 && <span><Coin size={20} />+{inCoins(haul.gold)}</span>}{TRADES.map(t => { const n = haul.mats?.[t.id] ?? 0; return n > 0 && <span key={t.id}><ItemIcon id={t.icon} size={24} />+{n.toLocaleString(locale)}</span> })}</span>

/** One run over the whole screen: a choice in each room, then the boss. The key is only used when the last choice is made, and what was won is safe before the first blow. */
function Run({ s, v, door, streak, week, onClose }: { s: State; v: View; door: Door; streak: number; week: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), pit = useRef<HTMLDivElement>(null), close = useRef(onClose), [picks, setPicks] = useState<BoonId[]>([]), [end, setEnd] = useState<{ score: number; damage: number; blows: number[]; haul: Haul; bar: Life | null } | null>(null), [at, setAt] = useState(0), [over, setOver] = useState(false), [turn, setTurn] = useState(0), [top, setTop] = useState(0); close.current = onClose
  const r = useRaid(), own = raceOf(s.game.race).side, rooms = useRef(roomsOf(s.game, door)), realm = raidRealm(week), blows = blowsOf(blowsAt(door, v.power), picks), full = blowsOf(D.blows[1], ['flurry', 'finish']), room = picks.length, done = !!end && over
  useLayoutEffect(() => { soon('found-1', 'swing', 'hit', 'thump', 'crit', 'parry', 'slam', 'land', 'bow', 'block', 'bolt', 'fell', 'victory', 'roar-' + realm); const d = box.current!; if (!d.open) d.showModal(); return onBack(() => close.current()) }, [])
  const take = (all: BoonId[], el?: Element) => {
    if (end || room >= ROOMS) return
    if (el) { sfx('found-1'); punch(el); burst(el, { n: 16, reach: 80, ring: true }) } setPicks(all); if (all.length < ROOMS) return
    // Read before the runner hands this run in, so his own blows are still to come.
    const bar = r.raid?.week === week && r.raid.named ? r.raid.sides[own] : null; let out: ReturnType<typeof enter> = null
    play(g => { out = enter(gather(g, today()), fighter(v, streak), door, all, Date.now()); return out?.g ?? g }); const won = out as ReturnType<typeof enter>
    if (!won) return onClose(); setAt(isStill() ? won.blows.length : 0); setOver(isStill()); setEnd({ ...won, bar })
  }
  const sum = end ? end.blows.reduce((a, b) => a + b, 0) : 1, hit = (i: number) => end ? Math.max(1, Math.round(end.damage * end.blows[i] / sum)) : 0
  // What the fight shows of each blow (Arena.tsx). It tells when one has landed, and the health of the boss follows.
  const hits = useMemo<Hit[] | null>(() => end && end.blows.map((b, i) => ({ text: num(hit(i)), top: b >= Math.max(...end.blows) * .99 })), [end])
  useEffect(() => { if (done) { toHeading(box.current); sfx('victory'); if (!isStill()) party(box.current) } }, [done])
  // The picture keeps its size, or every pose would have to be painted again. Afterwards it slides up, and its sky goes behind the health of the boss.
  useLayoutEffect(() => { const p = pit.current, a = box.current?.querySelector<HTMLElement>('.bout'); if (!p || !a) return; const fit = () => setTop(p.offsetTop + p.offsetHeight - a.offsetHeight), eye = new ResizeObserver(fit); fit(); eye.observe(p); eye.observe(a); eye.observe(box.current!); return () => eye.disconnect() }, [end, done])
  const fighting = !!end && !done; useEffect(() => { if (fighting) return borrow('boss') }, [fighting])
  const dealt = end ? done ? end.damage : end.blows.slice(0, at).reduce((a, _, i) => a + hit(i), 0) : 0, max = end?.bar?.health ?? (end ? Math.round(end.damage / Math.max(1, end.score) * 100) : 1), start = end?.bar ? life(end.bar).left : max, left = start - dealt > 0 ? start - dealt : end?.bar ? ((start - dealt) % max + max) % max || max : 0
  const again = () => { rooms.current = roomsOf(get().game, door); setPicks([]); setEnd(null); setAt(0); setOver(false); setTurn(turn + 1) }
  const card = (b: BoonId): ReactNode => <button key={b} className="offer" onClick={e => take([...picks, b], e.currentTarget)}><ItemIcon id={BOON[b].icon} size={74} /><b>{BOON[b].name}</b><small>{BOON[b].says}</small></button>
  return <dialog ref={box} className={`game delve ${end ? done ? 'is-over' : 'is-fight' : 'is-choose'}`} aria-label={door.name} onCancel={e => { e.preventDefault(); onClose() }}>
    <img className="far" src={realmStill(end ? realm : door.realm)} alt="" />
    <div className="in">
      <Arena key={turn} s={s} v={v} realm={realm} label={raidBoss(week)} hits={hits} over={over} at={at} top={top} onHit={n => setAt(a => Math.max(a, n))} onOver={() => { setAt(end?.blows.length ?? 0); setOver(true) }} />
      <header><div><h2>{end ? raidBoss(week) : door.name}</h2>{!end && <p>{tr('Room {n} of {max}', { n: Math.min(ROOMS, room + 1), max: ROOMS })}</p>}</div><button className="icon-btn" onClick={onClose} aria-label={tr('Close')}><X size={22} /></button></header>
      {!end ? <>
        <ol className="rooms" aria-hidden>{Array.from({ length: ROOMS + 1 }, (_, i) => <li key={i} className={i < room ? 'done' : i === room ? 'here' : ''}>{i < room ? <ItemIcon id={BOON[picks[i]].icon} size={30} /> : i === ROOMS ? <img src={foe(realm)} alt="" /> : <b>{i + 1}</b>}</li>)}</ol>
        <div className="offers" key={room} role="group" aria-label={tr('Take one')}>{rooms.current[Math.min(room, ROOMS - 1)].map(card)}</div>
        <div className="tally"><p>{tr('Your blows against the boss')}</p><Blade list={blows} max={Math.max(...full, ...blows)} /></div>
        <footer><PixelButton onClick={() => take([...picks, ...plainPicks(s.game, door).slice(room)])}>{tr('Choose for me')}</PixelButton></footer>
      </> : <>
        <div className="bosslife"><Bar kind="boss" value={left} max={max} label={tr('Health of the boss')} /><p>{end.bar && <Crest side={own} size={22} />}<b>{num(left)}</b>{end.bar && <small>{SIDES[own].name}</small>}</p></div>
        <div className="pit" ref={pit} />
        {!done ? <><div className="tally"><Blade list={end.blows} now={at} /></div><button className="tap" aria-label={tr('Skip the fight')} onClick={() => { setAt(end.blows.length); setOver(true) }} /></> : <div className="outcome" aria-live="polite">
          <strong><Count from={0} to={end.damage} /></strong><p>{tr('damage to the boss')}</p>
          <div className="gauged"><Bar kind="xp" value={end.score} max={100} label={tr('Against a perfect run')} /><small>{pct(end.score / 100)}</small></div>
          <Loot haul={end.haul} />
          <div className="prow">{v.keys > 0 && <PixelButton main onClick={again}><ItemIcon id="key" size={24} />{tr('Again ({n})', { n: v.keys })}</PixelButton>}<PixelButton main={!v.keys} onClick={onClose}>{tr('Done')}</PixelButton></div></div>}
      </>}
    </div>
  </dialog>
}
