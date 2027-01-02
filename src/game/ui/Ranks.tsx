import { way } from '../../lib/trail'
import { addDays } from '../../lib/dates'
import { loadClans, useClans } from '../../lib/clans'
import { loadFriends, useFriends } from '../../lib/friends'
import { monday, weekSum } from '../rules/rivals'
import { rankAmong } from '../rules/clan'
import type { Game } from '../rules/types'
import { nameOk, nearName } from '../rules/naming'
import { calm, remember } from './news'
import { play } from './useGame'
import { askTurn } from '../../lib/turn'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { namesOf } from '../rules/oath'
import { sigilName } from '../rules/weekly'
import { frameName } from '../rules/war'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { get } from '../../lib/store'
import { LAB } from '../../lib/lab'
import { useDayLine } from '../../lib/analytics'
import { claimName, clearBoard, hide, loadBoard, nameRule, nameTaken, nextSend, report, sendHero, sendNow, showMe, type Sort, unhideAll, useAccount, useBoard } from '../../lib/ranks'
import { openUrl, RULES } from '../../lib/links'
import { Ask, Gives, Hint } from '../../components/Hint'
import { Field, HabitIcon, Sheet, toast } from '../../components/ui'
import { AddFriend } from '../../screens/Friends'
import { SignIn } from '../../screens/Account'
import { raceOf, SIDES, type Side } from '../rules/races'
import { renownOf, standing, type Player } from '../rules/standing'
import { Reshape } from './Allegiance'
import { ItemIcon, PixelButton, Portrait } from './bits'
import { Seal } from './Seal'
import { Banner, Bolt, Crest, calling, days, Flame, Nameplate, Oath } from './Nameplate'
import { locale, num, pct, short, tr, tx } from '../../lib/words'

/** Sends the hero to the leaderboard when something changed, and only for someone who chose a name. Also sends the day's numbers for the analytics. */
export function Herald({ s }: { s: State }) {
  const user = useAccount().user?.id, b = useBoard(), named = !!b.me; useDayLine(s)
  useEffect(() => { if (user) loadBoard(user); else clearBoard() }, [user])
  useEffect(() => {
    if (!named || !s.game.race) return
    const h = setTimeout(() => sendHero(standing(get(), today(), Date.now())), Math.max(4000, nextSend())); return () => clearTimeout(h)
  }, [s, named])
  return null
}

/** Choosing a name. It begins with the one the hero was given while being made, which others see only from here on. Without an account it is changed on this device alone. */
export function NamePicker({ s, onClose }: { s: State; onClose: () => void }) {
  const user = useAccount().user?.id, me = useBoard().me, [name, setName] = useState(me?.name ?? s.game.name ?? ''), [near, setNear] = useState<string[]>([]), had = !!me || (!user && !!s.game.name), [err, setErr] = useState(''), [busy, setBusy] = useState(false), side = raceOf(s.game.race).side, mine = standing(s, today(), Date.now())
  const save = async (e?: FormEvent) => {
    e?.preventDefault(); const n = name.trim(); if (!nameOk(n)) return setErr(nameRule); const keep = () => play(g => ({ ...g, name: n }))
    if (!user) { keep(); if (had) toast(tr('Name changed')); return onClose() }
    setBusy(true); setErr(''); setNear([]); try { await claimName(user, n, standing(get(), today(), Date.now())); keep(); toast(me ? tr('Name changed') : tr('You are on the leaderboard')); onClose() } catch (x) { const why = (x as Error).message; setErr(why); if (why === nameTaken) setNear(nearName(n)); setBusy(false) }
  }
  return <Sheet title={had ? tr('Change your name') : tr('Choose your name')} onClose={onClose} foot={<button className="btn solid full" disabled={busy || !name.trim()} onClick={() => save()}>{busy ? tr('One moment…') : me || !user ? tr('Save name') : tr('Join the leaderboard')}</button>}>
    <form className="form ranks" onSubmit={save}>
      <Nameplate p={{ ...mine, name: name.trim() || tr('Your name'), side, renown: renownOf(mine.power, mine.streak), place: me?.place ?? null, joined: '', me: true }} />
      <Field label={tr('Username')} hint={nameRule}><input value={name} maxLength={16} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setName(e.target.value); setErr(''); setNear([]) }} /></Field>
      {err && <p className="callout" role="alert">{err}</p>}
      {near.length > 0 && <div className="chips near">{near.map(n => <button key={n} type="button" onClick={() => { setName(n); setErr(''); setNear([]) }}>{n}</button>)}</div>}
      {user && !me && <p className="note">{tr('Everyone who is signed in can see your name, side, hero, gear, power, how long your streak is and how full your Book of Deeds is. Your email, your food and your weight stay private, and so do your habits unless you show some to friends. You can hide yourself at any time.')}</p>}
      {user && <p className="note">{tx('Pick a name that is fine for everyone. By joining you agree to the {rules}.', { rules: <button key="rules" type="button" className="link" onClick={() => openUrl(RULES)}>{tr('player rules')}</button> })}</p>}
    </form>
  </Sheet>
}

/** Right after making an account, once: the name of the hero is there to take along or to change. Closing it is a fine answer too, then nobody sees them. */
export function NameCall({ s }: { s: State }) {
  const a = useAccount(), b = useBoard(), [open, setOpen] = useState(false), due = !LAB && !!a.user && !a.choose && b.user === a.user.id && !!b.at && !b.me && !!s.game.race && !!s.game.name && !s.game.ledger['name-told'] && !calm()
  useEffect(() => { if (!due || open) return; return askTurn('name', () => { setOpen(true); remember(g => ({ ...g, ledger: { ...g.ledger, 'name-told': { at: Date.now() } } })) }, 900) }, [due, open])
  return open ? <NamePicker s={s} onClose={() => setOpen(false)} /> : null
}

/** The hero between the banners of his side, with his name and what he is. On a profile and on the page about oneself. */
export const Poster = ({ s, p }: { s: State; p: Player }) => <div className="banner"><Banner side={p.side} className="left" /><Banner side={p.side} className="right" /><Portrait className="big-hero" worn={p.worn} race={p.race} realm={p.side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} label={tr("{name}'s hero", { name: p.name })} floor={.74} />
  <h3>{p.name}<Seal at={p.book} size={30} /></h3><p>{calling(p)}</p><p className="of"><Crest side={p.side} size={20} />{SIDES[p.side].name}</p>{p.worn.sigil && <p className="wields"><span><ItemIcon id={`sigil-${p.worn.sigil}`} size={34} />{sigilName(p.worn.sigil)}</span></p>}{p.worn.plate && <p className="wields"><span><ItemIcon id="layer-invite" size={30} />{tr('Herald@title')}</span></p>}{p.worn.frame && <p className="wields"><span><ItemIcon id="runeblade" size={30} />{tr('Clan battles: {rank}', { rank: frameName(p.worn.frame) })}</span></p>}{namesOf(p.worn).length > 0 && <p className="wields">{namesOf(p.worn).map(x => <span key={x.kind}><ItemIcon id={`oa-${x.kind}-3`} size={28} />{x.name}</span>)}</p>}</div>
/** more: what else can be done from here, such as what a clan's leader decides. */
export function Profile({ s, p, onClose, more }: { s: State; p: Player; onClose: () => void; more?: ReactNode }) {
  const user = useAccount().user?.id, [edit, setEdit] = useState(false), [busy, setBusy] = useState(false), [told, setTold] = useState(false), joined = new Date(p.joined)
  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f() } catch (x) { toast((x as Error).message) } setBusy(false) }
  return <Sheet title={p.me ? tr('Your profile') : tr('Profile')} onClose={onClose}>
    <div className={'game ranks profile ' + p.side}>
      <Poster s={s} p={p} />
      <dl><div><dt>{tr('Renown')}</dt><dd>{short(p.renown)}</dd></div><div><dt>{tr('Place@rank')}</dt><dd>{p.place ? `#${p.place}` : p.listed === false ? tr('Hidden@player') : tr('Not on this list')}</dd></div><div><dt>{tr('Power')}</dt><dd><Bolt />{short(p.power)}</dd></div><div><dt>{tr('Wave')}</dt><dd>{num(p.wave)}</dd></div><div><dt>{tr('Streak')}</dt><dd><Flame />{days(p.streak)}</dd></div><div><dt>{tr('Best streak')}</dt><dd>{days(p.best)}</dd></div>{p.book > 0 && <div className="whole"><dt>{tr('Book of Deeds')}</dt><dd><Seal at={p.book} size={24} />{tr('{p} full', { p: pct(p.book / 100) })}</dd></div>}</dl>
      {p.bot && <p className="since"><i className="bot">{tr('Bot')}</i>{tr('A pretend player, here while the game is being tested')}</p>}
      {!isNaN(+joined) && <p className="since">{tr('Joined {month}', { month: joined.toLocaleDateString(locale, { month: 'long', year: 'numeric' }) })}</p>}
    </div>
    {more}
    {p.me ? <><div className="row"><button className="btn" onClick={() => setEdit(true)}>{tr('Change name')}</button><Reshape s={s} className="btn" onDone={() => { if (user) act(() => sendNow(user, standing(get(), today(), Date.now()))) }} /></div>
      <label className="check"><input type="checkbox" checked={p.listed !== false} disabled={busy || !user} onChange={e => { const on = e.target.checked; act(() => showMe(user!, on)) }} />{tr('Show me on the leaderboard')}</label></>
      : !p.bot && <><AddFriend p={p} /><div className="row between"><button className="link" disabled={busy || told} onClick={() => act(async () => { await report(p.name); setTold(true) })}>{told ? tr('Reported. Thank you.') : tr('Report this name')}</button><button className="link" onClick={() => { hide(p.name); onClose(); toast(tr('{name} is hidden on this device', { name: p.name })) }}>{tr('Hide this player')}</button></div></>}
    {edit && <NamePicker s={s} onClose={() => setEdit(false)} />}
  </Sheet>
}

/** How the two sides compare, by everyone's renown together. */
function Sides({ sides, quiet }: { sides: Record<Side, { players: number; renown: number }>; quiet?: boolean }) {
  const all = sides.dawn.renown + sides.maw.renown, share = all ? sides.dawn.renown / all : .5
  return <div className="versus" role="group" aria-label={quiet ? tr('The Unbroken and the Relentless') : (['dawn', 'maw'] as Side[]).map(k => `${SIDES[k].name}: ${tr('{n} player|{n} players', { n: sides[k].players })}, ${tr('Renown {n}', { n: sides[k].renown })}`).join('. ')}>
    {(['dawn', 'maw'] as Side[]).map(k => <Hint key={k} className={k} say={SIDES[k].name} title={SIDES[k].name} tip={<Oath side={k} />}><Banner side={k} /><span><b>{SIDES[k].name}</b>{quiet ? <small>{SIDES[k].motto}</small> : <><strong>{short(sides[k].renown)}</strong><small>{tr('{n} player|{n} players', { n: sides[k].players })}</small></>}</span></Hint>)}
    {!quiet && <div className="rope"><i style={{ width: `${Math.min(94, Math.max(6, share * 100))}%` }} /></div>}</div>
}
const SORTS: [Sort, string][] = [['renown', tr('Renown')], ['power', tr('Power')], ['streak', tr('Streak')]]
/** A leaderboard: what it is ordered by, which side, and the nameplates. The big one and those of the clans are the same. me: the player, when the list ends before them. known: a list of people who know each other, which is short and not about sides. */
export function Plates({ rows, me, sort, side, at, busy, error, onSee, onOpen, under, known }: { known?: boolean; rows: Player[]; me?: Player | null; sort: Sort; side: Side | null; at: number | null; busy: boolean; error: string; onSee: (p: { sort?: Sort; side?: Side | null }) => void; onOpen: (name: string) => void; under?: (p: Player) => ReactNode }) {
  const away = useBoard().hidden
  return <>
    <div className="slots three" role="radiogroup" aria-label={tr('Order by')}>{SORTS.map(([k, n]) => <button key={k} role="radio" aria-checked={sort === k} onClick={() => onSee({ sort: k })}>{n}</button>)}</div>
    {!known && <div className="slots three sidepick" role="radiogroup" aria-label={tr('Players')}>{([[null, tr('Everyone')], ['dawn', SIDES.dawn.short], ['maw', SIDES.maw.short]] as [Side | null, string][]).map(([k, n]) => <button key={n} role="radio" aria-checked={side === k} className={k ?? ''} onClick={() => onSee({ side: k })}>{k && <Crest side={k} size={20} />}{n}</button>)}</div>}
    {error && <div className="callout" role="alert"><p>{error}</p><button className="link" onClick={() => onSee({})}>{tr('Try again')}</button></div>}
    {!at && busy ? <p className="wait" role="status">{tr('Calling the heralds…')}</p> : at && !rows.length && !error ? <p className="wait">{side ? tr('Nobody fights for this side yet.') : tr('Nobody is here yet. The first place is free.')}</p>
      : <ol className={'plates' + (busy ? ' busy' : '')}>{rows.filter(p => !away.includes(p.name)).map(p => <li key={p.name}><Nameplate p={p} sort={sort} onClick={() => onOpen(p.name)} />{under?.(p)}</li>)}{me && <li className="mine"><Nameplate p={me} sort={sort} onClick={() => onOpen(me.name)} /></li>}</ol>}
    {away.length > 0 && <button className="link" onClick={unhideAll}>{tr('Show {n} hidden player again|Show {n} hidden players again', { n: away.length })}</button>}
  </>
}
/** The last four weeks of the person's own, which is the one comparison that is always there. Full days of habits, as links. */
function OwnWeeks({ g }: { g: Game }) {
  const w = monday(today()), full = [0, 1, 2, 3].map(i => Math.min(7, Math.round(weekSum(g, addDays(w, -7 * i))))), since = full.findLastIndex(n => n > 0)
  return <section className="craft ownweeks"><h2><HabitIcon name="tab-today" size={30} /><span>{tr('Your last weeks')}</span></h2><ul>{full.slice(0, Math.max(0, since) + 1).map((n, i) => <li key={i}><span>{i === 0 ? tr('This week') : i === 1 ? tr('Last week') : tr('{n} weeks ago', { n: i })}</span><i className="parts" aria-hidden>{Array.from({ length: 7 }, (_, d) => <i key={d} className={d < n ? 'on' : ''} />)}</i><b>{tr('{n} full day|{n} full days', { n })}</b></li>)}</ul></section>
}
/** An empty list is a reason to ask somebody along, not an empty room. */
const Lonely = ({ says, act, go }: { says: string; act: string; go: () => void }) => <section className="craft lonely"><ItemIcon id="layer-invite" size={72} /><p>{says}</p><div className="prow"><PixelButton main onClick={go}>{act}</PixelButton></div></section>
/** Small lists first: friends when there are any, then the clan, then everyone who was here in the last thirty days. */
export function RanksScreen({ s }: { s: State }) {
  const f = useFriends(), c = useClans(), [view, setView] = useState<'friends' | 'clan' | 'world' | null>(null), at = view ?? (f.friends.length ? 'friends' : c.mine.length ? 'clan' : 'world')
  const a = useAccount(), user = a.user?.id, b = useBoard(), [enter, setEnter] = useState(false), [naming, setNaming] = useState(false), [open, setOpen] = useState<string | null>(null), [self, setMe] = useState(false), fresh = useRef(0)
  useEffect(() => {
    if (!user) return
    const load = () => { if (!document.hidden && Date.now() - fresh.current > 20_000) { fresh.current = Date.now(); loadBoard(user) } }
    load(); const h = setInterval(load, 60_000); document.addEventListener('visibilitychange', load); return () => { clearInterval(h); document.removeEventListener('visibilitychange', load) }
  }, [user])
  const named = !!b.me, clan = c.mine.find(x => x.id === c.pick)
  useEffect(() => { if (user && named && at === 'friends') loadFriends(user); if (user && named && at === 'clan') loadClans(user) }, [user, named, at])
  const see = (p: { sort?: Sort; side?: Side | null }) => { if (user) loadBoard(user, p) }, mates = b.me ? rankAmong([b.me, ...f.friends], b.sort) : [], rows = at === 'friends' ? mates : at === 'clan' ? (c.of === c.pick ? c.rows : []) : b.rows, mine = at === 'world' ? b.me : rows.find(p => p.me)
  const shown = open && (at === 'world' && b.me?.name === open ? b.me : rows.find(p => p.name === open)), below = b.me?.place && !b.rows.some(p => p.me), alone = !!b.at && !b.error && !b.side && b.rows.every(p => p.me)
  if (LAB) return <div className="game ranks"><p className="callout">{tr('The leaderboard is off in the test lab, so nothing from here can reach other players.')}</p></div>
  return <div className="game ranks">
    <header className="rankline"><p>{mine?.place && rows.length > 1 ? (at === 'world' && b.side ? `${SIDES[b.side].name}: ` : '') + (mine.place === 1 ? tr('You are in first place') : tr('You are number {n}', { n: mine.place })) : tr('The Unbroken against the Relentless')}</p><Ask say={tr('What renown is')} title={tr('Renown')} what={tr('Your score on the leaderboard')} tip={<Gives list={[{ art: <HabitIcon name="tab-hero" size={44} />, big: tr('Power'), small: tr('the stronger your hero, the more renown') }, { art: <HabitIcon name="tab-today" size={44} />, big: tr('+{p} a day', { p: pct(.01) }), small: tr('for your longest running streak, up to 100%') }]} />} />{b.me && <button className="btn small" onClick={() => setMe(true)}>{tr('Your profile')}</button>}</header>
    {!user ? <section className="join"><Sides sides={b.sides} quiet /><div className="prow"><PixelButton main onClick={() => setEnter(true)}>{tr('Sign in or create account')}</PixelButton></div></section> : <>
      {b.at && !b.me && <section className="join"><h2>{tr('Take your place')}</h2><p>{tr('Choose a name to join. Until you do, nobody can see you.')}</p><div className="prow"><PixelButton main spark onClick={() => setNaming(true)}>{tr('Choose your name')}</PixelButton></div></section>}
      {b.me && <div className="slots three" role="radiogroup" aria-label={tr('Who is on the list')}>{([['friends', tr('Friends')], ['clan', tr('Clan')], ['world', tr('All players')]] as const).map(([k, n]) => <button key={k} role="radio" aria-checked={at === k} onClick={() => { setView(k); setOpen(null) }}>{n}</button>)}</div>}
      {at === 'friends' ? f.friends.length ? <Plates known rows={mates} sort={b.sort} side={null} at={f.at} busy={f.busy} error={f.error} onSee={p => p.sort ? see(p) : loadFriends(user)} onOpen={setOpen} /> : f.at || f.error ? <Lonely says={tr('A short list of people you know is the most fun. Ask the first one along.')} act={tr('Add a friend')} go={() => way.go('friends')} /> : <p className="wait" role="status">{tr('Calling the heralds…')}</p>
        : at === 'clan' ? clan || (c.busy && !c.at) ? <>{clan && <h2 className="clanname">{clan.name}</h2>}<Plates known rows={rows} sort={c.sort} side={null} at={c.of === c.pick ? c.at : null} busy={c.busy} error={c.error} onSee={p => loadClans(user, p.sort ? { sort: p.sort } : {})} onOpen={setOpen} /></> : <Lonely says={tr('A clan is a list of its own, for people who know each other.')} act={tr('Clans')} go={() => way.go('clans')} />
        : <>{!alone && <Sides sides={b.sides} />}
          {b.me && b.me.listed === false && <p className="callout">{tr('You are hidden, so nobody sees you on the board. Turn it back on in your profile.')}</p>}
          {alone ? <><OwnWeeks g={s.game} /><Lonely says={tr('Nobody else was here in the last 30 days. Bring somebody along.')} act={tr('Invite friends')} go={() => way.go('invite')} /></>
            : <Plates rows={b.rows} me={below ? b.me : null} sort={b.sort} side={b.side} at={b.at} busy={b.busy} error={b.error} onSee={see} onOpen={setOpen} />}</>}
    </>}
    {enter && <SignIn onClose={() => setEnter(false)} />}
    {naming && <NamePicker s={s} onClose={() => setNaming(false)} />}
    {self && b.me ? <Profile s={s} p={b.me} onClose={() => setMe(false)} /> : shown && <Profile s={s} p={shown} onClose={() => setOpen(null)} />}
  </div>
}
/** In the account card: the name other players see. */
export function NameRow({ s }: { s: State }) {
  const b = useBoard(), [open, setOpen] = useState(false)
  if (!b.at) return null
  return <><div className="row between"><span>{b.me ? tx('Player name {name}', { name: <b key="name">{b.me.name}</b> }) : tr('Not on the leaderboard')}</span><button className="btn small" onClick={() => setOpen(true)}>{b.me ? tr('Profile') : tr('Choose a name')}</button></div>
    {open && (b.me ? <Profile s={s} p={b.me} onClose={() => setOpen(false)} /> : <NamePicker s={s} onClose={() => setOpen(false)} />)}</>
}
