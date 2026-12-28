import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { get } from '../../lib/store'
import { LAB } from '../../lib/lab'
import { useDayLine } from '../../lib/analytics'
import { claimName, clearBoard, hide, loadBoard, nameOk, nameRule, nextSend, report, sendHero, sendNow, showMe, type Sort, unhideAll, useAccount, useBoard } from '../../lib/ranks'
import { openUrl, RULES } from '../../lib/links'
import { Ask, Gives } from '../../components/Hint'
import { Field, HabitIcon, Sheet, toast } from '../../components/ui'
import { SignIn } from '../../screens/Account'
import { raceOf, SIDES, styleById, type Side } from '../rules/races'
import { renownOf, standing, type Player } from '../rules/standing'
import { Reshape } from './Allegiance'
import { PixelButton, Portrait } from './bits'
import { Bolt, Crest, days, Flame, Nameplate, short } from './Nameplate'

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

/** Choosing a name. */
export function NamePicker({ s, onClose }: { s: State; onClose: () => void }) {
  const user = useAccount().user?.id, me = useBoard().me, [name, setName] = useState(me?.name ?? ''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), side = raceOf(s.game.race).side, mine = standing(s, today(), Date.now())
  const save = async (e?: FormEvent) => {
    e?.preventDefault(); const n = name.trim(); if (!nameOk(n)) return setErr(nameRule); if (!user) return
    setBusy(true); setErr(''); try { await claimName(user, n, standing(get(), today(), Date.now())); toast(me ? 'Name changed' : 'You are on the leaderboard'); onClose() } catch (x) { setErr((x as Error).message); setBusy(false) }
  }
  return <Sheet title={me ? 'Change your name' : 'Choose your name'} onClose={onClose} foot={<button className="btn solid full" disabled={busy || !name.trim()} onClick={() => save()}>{busy ? 'One moment…' : me ? 'Save name' : 'Join the leaderboard'}</button>}>
    <form className="form ranks" onSubmit={save}>
      <Nameplate p={{ ...mine, name: name.trim() || 'Your name', side, renown: renownOf(mine.power, mine.streak), place: me?.place ?? null, joined: '', me: true }} />
      <Field label="Username" hint={nameRule}><input value={name} maxLength={16} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setName(e.target.value); setErr('') }} /></Field>
      {err && <p className="callout" role="alert">{err}</p>}
      {!me && <p className="note">Everyone who is signed in can see your name, side, hero, gear, power and how long your streak is. Your email, your habits, your food and your weight stay private. You can hide yourself at any time.</p>}
      <p className="note">Pick a name that is fine for everyone. By joining you agree to the <button type="button" className="link" onClick={() => openUrl(RULES)}>player rules</button>.</p>
    </form>
  </Sheet>
}

export function Profile({ s, p, onClose }: { s: State; p: Player; onClose: () => void }) {
  const user = useAccount().user?.id, [edit, setEdit] = useState(false), [busy, setBusy] = useState(false), [told, setTold] = useState(false), race = raceOf(p.race), joined = new Date(p.joined)
  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f() } catch (x) { toast((x as Error).message) } setBusy(false) }
  return <Sheet title={p.me ? 'Your profile' : 'Profile'} onClose={onClose}>
    <div className={'game ranks profile ' + p.side}>
      <div className="banner"><Crest side={p.side} size={150} /><Portrait className="big-hero" worn={p.worn} race={p.race} realm={p.side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} label={`${p.name}'s hero`} shot={[1.6, -8, -58]} />
        <h3>{p.name}</h3><p>Level {p.level} {race.name} {styleById(p.style).name}</p><p className="of"><Crest side={p.side} size={20} />{SIDES[p.side].name}</p></div>
      <dl><div><dt>Renown</dt><dd>{p.renown.toLocaleString()}</dd></div><div><dt>Place</dt><dd>{p.place ? `#${p.place}` : p.listed === false ? 'Hidden' : 'Not on this list'}</dd></div><div><dt>Power</dt><dd><Bolt />{short(p.power)}</dd></div><div><dt>Wave</dt><dd>{p.wave.toLocaleString()}</dd></div><div><dt>Streak</dt><dd><Flame />{days(p.streak)}</dd></div><div><dt>Best streak</dt><dd>{days(p.best)}</dd></div></dl>
      {p.bot && <p className="since"><i className="bot">Bot</i>A pretend player, here while the game is being tested</p>}
      {!isNaN(+joined) && <p className="since">Joined {joined.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>}
    </div>
    {p.me ? <><div className="row"><button className="btn" onClick={() => setEdit(true)}>Change name</button><Reshape s={s} className="btn" onDone={() => { if (user) act(() => sendNow(user, standing(get(), today(), Date.now()))) }} /></div>
      <label className="check"><input type="checkbox" checked={p.listed !== false} disabled={busy || !user} onChange={e => { const on = e.target.checked; act(() => showMe(user!, on)) }} />Show me on the leaderboard</label></>
      : !p.bot && <div className="row between"><button className="link" disabled={busy || told} onClick={() => act(async () => { await report(p.name); setTold(true) })}>{told ? 'Reported. Thank you.' : 'Report this name'}</button><button className="link" onClick={() => { hide(p.name); onClose(); toast(`${p.name} is hidden on this device`) }}>Hide this player</button></div>}
    {edit && <NamePicker s={s} onClose={() => setEdit(false)} />}
  </Sheet>
}

/** How the two sides compare, by everyone's renown together. */
function Sides({ sides, quiet }: { sides: Record<Side, { players: number; renown: number }>; quiet?: boolean }) {
  const all = sides.dawn.renown + sides.maw.renown, share = all ? sides.dawn.renown / all : .5
  return <div className="versus" role="img" aria-label={quiet ? 'The Unbroken and the Relentless' : (['dawn', 'maw'] as Side[]).map(k => `${SIDES[k].name}: ${sides[k].players} players, ${sides[k].renown} renown`).join('. ')}>
    {(['dawn', 'maw'] as Side[]).map(k => <div key={k} className={k}><Crest side={k} size={46} /><span><b>{SIDES[k].name}</b>{quiet ? <small>{SIDES[k].motto}</small> : <><strong>{short(sides[k].renown)}</strong><small>{sides[k].players} player{sides[k].players === 1 ? '' : 's'}</small></>}</span></div>)}
    {!quiet && <div className="rope"><i style={{ width: `${Math.min(94, Math.max(6, share * 100))}%` }} /></div>}</div>
}
const SORTS: [Sort, string][] = [['renown', 'Renown'], ['power', 'Power'], ['streak', 'Streak']]
export function RanksScreen({ s }: { s: State }) {
  const a = useAccount(), user = a.user?.id, b = useBoard(), [enter, setEnter] = useState<'in' | 'up' | null>(null), [naming, setNaming] = useState(false), [open, setOpen] = useState<string | null>(null), fresh = useRef(0)
  useEffect(() => {
    if (!user) return
    const load = () => { if (!document.hidden && Date.now() - fresh.current > 20_000) { fresh.current = Date.now(); loadBoard(user) } }
    load(); const h = setInterval(load, 60_000); document.addEventListener('visibilitychange', load); return () => { clearInterval(h); document.removeEventListener('visibilitychange', load) }
  }, [user])
  const see = (p: { sort?: Sort; side?: Side | null }) => { if (user) loadBoard(user, p) }, shown = open && (b.me?.name === open ? b.me : b.rows.find(p => p.name === open)), below = b.me?.place && !b.rows.some(p => p.me)
  if (LAB) return <div className="game ranks"><p className="callout">The leaderboard is off in the test lab, so nothing from here can reach other players.</p></div>
  return <div className="game ranks">
    <header className="rankline"><p>{b.me?.place ? `You are ${b.me.place === 1 ? 'in first place' : `number ${b.me.place}`}${b.side ? ` for ${SIDES[b.side].name.replace('The', 'the')}` : ''}` : 'The Unbroken against the Relentless'}</p><Ask say="What renown is" title="Renown" tip={<Gives list={[{ art: <HabitIcon name="tab-hero" size={44} />, big: 'Power', small: 'how strong you are' }, { art: <HabitIcon name="tab-today" size={44} />, big: '+1% a day', small: 'longest running streak, up to 100' }]} />} />{b.me && <button className="btn small" onClick={() => setOpen(b.me!.name)}>Your profile</button>}</header>
    {!user ? <section className="join"><Sides sides={b.sides} quiet /><p>See how your hero stands against other players. Your power and your streaks decide your place, and your side gives your plate its colors.</p><div className="prow"><PixelButton main onClick={() => setEnter('up')}>Create account</PixelButton><PixelButton onClick={() => setEnter('in')}>Sign in</PixelButton></div></section> : <>
      <Sides sides={b.sides} />
      {b.at && !b.me && <section className="join"><h2>Take your place</h2><p>Choose a name to join. Until you do, nobody can see you.</p><div className="prow"><PixelButton main spark onClick={() => setNaming(true)}>Choose your name</PixelButton></div></section>}
      {b.me && b.me.listed === false && <p className="callout">You are hidden, so nobody sees you on the board. Turn it back on in your profile.</p>}
      <div className="slots three" role="radiogroup" aria-label="Order by">{SORTS.map(([k, n]) => <button key={k} role="radio" aria-checked={b.sort === k} aria-selected={b.sort === k} onClick={() => see({ sort: k })}>{n}</button>)}</div>
      <div className="slots three sidepick" role="radiogroup" aria-label="Players">{([[null, 'Everyone'], ['dawn', 'Unbroken'], ['maw', 'Relentless']] as [Side | null, string][]).map(([k, n]) => <button key={n} role="radio" aria-checked={b.side === k} aria-selected={b.side === k} className={k ?? ''} onClick={() => see({ side: k })}>{k && <Crest side={k} size={20} />}{n}</button>)}</div>
      {b.error && <div className="callout" role="alert"><p>{b.error}</p><button className="link" onClick={() => see({})}>Try again</button></div>}
      {!b.at && b.busy ? <p className="wait" role="status">Calling the heralds…</p> : b.at && !b.rows.length && !b.error ? <p className="wait">{b.side ? `Nobody fights for ${SIDES[b.side].name} yet.` : 'Nobody is here yet. The first place is free.'}</p>
        : <ol className={'plates' + (b.busy ? ' busy' : '')}>{b.rows.filter(p => !b.hidden.includes(p.name)).map(p => <li key={p.name}><Nameplate p={p} sort={b.sort} onClick={() => setOpen(p.name)} /></li>)}{below && <li className="mine"><Nameplate p={b.me!} sort={b.sort} onClick={() => setOpen(b.me!.name)} /></li>}</ol>}
      {b.hidden.length > 0 && <button className="link" onClick={unhideAll}>Show {b.hidden.length} hidden player{b.hidden.length === 1 ? '' : 's'} again</button>}
</>}
    {enter && <SignIn first={enter} onClose={() => setEnter(null)} />}
    {naming && <NamePicker s={s} onClose={() => setNaming(false)} />}
    {shown && <Profile s={s} p={shown} onClose={() => setOpen(null)} />}
  </div>
}
/** In the account card: the name other players see. */
export function NameRow({ s }: { s: State }) {
  const b = useBoard(), [open, setOpen] = useState(false)
  if (!b.at) return null
  return <><div className="row between"><span>{b.me ? <>Player name <b>{b.me.name}</b></> : 'Not on the leaderboard'}</span><button className="btn small" onClick={() => setOpen(true)}>{b.me ? 'Profile' : 'Choose a name'}</button></div>
    {open && (b.me ? <Profile s={s} p={b.me} onClose={() => setOpen(false)} /> : <NamePicker s={s} onClose={() => setOpen(false)} />)}</>
}
