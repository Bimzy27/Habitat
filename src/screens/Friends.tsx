import { way } from '../lib/trail'
import { useEffect, useRef, useState } from 'react'
import { Check, Eye, Link2, Plus, X } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import type { Go } from '../App'
import { get, set } from '../lib/store'
import { today } from '../lib/dates'
import { LAB } from '../lib/lab'
import { useAccount } from '../lib/cloud'
import { report, useBoard } from '../lib/ranks'
import { isCode, letGo, linkWith, myCode, shareLink, useCarried, useLinks } from '../lib/invite'
import { useNews } from '../lib/news'
import { answerFriend, askFriend, blockPlayer, clearFriends, dropFriend, findPlayers, loadFriends, nextTell, tell, tellNow, useFriends, type Friend } from '../lib/friends'
import { byHand, hasHabit, leaves, takeOver, type Theirs } from '../lib/together'
import { Back, Field, HabitIcon, Sheet, toast } from '../components/ui'
import { WeekLine } from '../components/WeekLine'
import { calling, days, Face, Flame, Joined } from '../game/ui/Nameplate'
import { NamePicker, Poster } from '../game/ui/Ranks'
import type { Player } from '../game/rules/standing'
import { SignIn } from './Account'
import { describe } from './HabitEditor'
import { CheerNews, OathKeeper, offerOath, OathOffer, OathPart, PalActs } from './Bonds'
import { bondsNow, useBonds } from '../lib/bonds'
import { spell, tr } from '../lib/words'
import '../friends.css'

const oops = (e: unknown) => toast((e as Error).message)
const told = (name: string, now: 'asked' | 'friends') => toast(now === 'friends' ? tr('You and {name} are friends now', { name }) : tr('{name} has been asked', { name }))

/** What becoming friends means, wherever somebody is about to. The privacy policy says the same: keep them in step. */
const Before = () => <p className="note">{tr('Friends see your hero, your streak and how many habits you kept each day. Which ones stays private unless you show them. They can cheer for you.')}</p>

/** Whether the server knows oaths at all. */
const offers = () => bondsNow().on

let followed = 0 // links that opened the app and were followed here already
/** Keeps the list of friends fresh, sends what this player shows, and asks about a link that somebody sent. */
export function FriendsKeeper({ s, go }: { s: State; go: Go }) {
  const user = useAccount().user?.id, named = !!useBoard().me, f = useFriends(), from = useCarried('friend'), link = useLinks()
  // A friend's link that opened the app leads to this page, which also says what is missing when there is no account yet.
  useEffect(() => { if (link <= followed) return; followed = link; if (from) go('friends') }, [link])
  useEffect(() => {
    if (!user || !named) return clearFriends()
    const load = () => { if (!document.hidden) loadFriends(user) }
    load(); const h = setInterval(load, 5 * 60_000); document.addEventListener('visibilitychange', load); return () => { clearInterval(h); document.removeEventListener('visibilitychange', load) }
  }, [user, named])
  useEffect(() => { if (!f.at) return; const h = setTimeout(tell, Math.max(4000, nextTell())); return () => clearTimeout(h) }, [s, f])
  const me = useBoard().me?.name, known = !!from && (from.toLowerCase() === me?.toLowerCase() || f.friends.some(p => p.name.toLowerCase() === from.toLowerCase()))
  useEffect(() => { if (known && f.at) letGo('friend') }, [known, f.at])
  const [pal, setPal] = useState(''), rest = <><CheerNews s={s} /><OathKeeper />{pal && <OathOffer s={s} name={pal} onClose={() => setPal('')} />}</>
  if (!from || !f.at || known) return rest
  const yes = async () => { try { const now = await askFriend(from); if (now === 'friends' && offers()) offerOath(from, setPal); else told(from, now) } catch (e) { oops(e) } letGo('friend') }
  return <>{rest}<Sheet title={tr('Friends')} onClose={() => letGo('friend')} foot={<button className="btn solid full" onClick={yes}>{tr('Be friends')}</button>}><p>{tr('You followed a link from {name}. Do you want to be friends?', { name: from })}</p><Before /></Sheet></>
}

/** On anybody's profile. */
export function AddFriend({ p }: { p: Player }) {
  const f = useFriends(), [busy, setBusy] = useState(false), [err, setErr] = useState(''); if (!f.at || p.me || p.bot) return null
  const now = f.friends.some(x => x.name === p.name) ? tr('You are friends') : f.asked.includes(p.name) ? tr('Asked. Waiting for an answer.') : null
  if (now) return <p className="note befriended"><Check size={17} aria-hidden />{now}</p>
  return <>{err && <p className="callout" role="alert">{err}</p>}<button className="btn full" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await askFriend(p.name) } catch (e) { setErr((e as Error).message) } setBusy(false) }}><Plus size={18} />{f.asking.some(x => x.name === p.name) ? tr('Accept as a friend') : tr('Add as a friend')}</button></>
}

const Who = ({ p, children }: { p: Player; children?: React.ReactNode }) => <><span className={'pal ' + p.side}><Face race={p.race} worn={p.worn} size={48} /></span><span className="palname"><b>{p.name}</b><small>{calling(p)}</small>{children}</span></>

/** Looking for a player by name or by the code they gave, or sending a link. The code is the one under Invite friends, and find_players knows it. */
function Find({ me, onClose }: { me: string; onClose: () => void }) {
  const [name, setName] = useState(''), [list, setList] = useState<Player[] | null>(null), [err, setErr] = useState(''), [copied, setCopied] = useState(false), n = name.trim(), turn = useRef(0), fresh = useNews().code, mine = fresh ?? myCode()
  useEffect(() => {
    const t = ++turn.current; setErr(''); if (n.length < 3) return setList(null)
    const h = setTimeout(() => findPlayers(n).then(r => { if (t === turn.current) setList(r) }, e => { if (t === turn.current) setErr((e as Error).message) }), 350); return () => clearTimeout(h)
  }, [n])
  const send = async () => { try { if (await shareLink(linkWith({ friend: me }), tr('Be my friend on Streakbound. I am {name}.', { name: me })) === 'copied') setCopied(true) } catch { setErr(tr('That did not work. Try again in a moment.')) } }
  return <Sheet title={tr('Add a friend')} onClose={onClose} foot={<button className="btn full" onClick={send}>{copied ? <Check size={18} /> : <Link2 size={18} />}{copied ? tr('Link copied') : tr('Send a link instead')}</button>}>
    <Field label={tr('Player name or code')}><input value={name} maxLength={16} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} autoFocus onChange={e => setName(e.target.value)} /></Field>
    {err && <p className="callout" role="alert">{err}</p>}
    <div role="status">{list && !list.length && <p className="note">{isCode(n) ? tr('Nobody has that code. Look at it once more.') : tr('Nobody has that name. Check how it is written.')}</p>}</div>
    {!!list?.length && <ul className="pals">{list.map(p => <li key={p.name}><div className="palrow"><Who p={p} /></div><AddFriend p={p} /></li>)}</ul>}
    <Before />
    {mine && <p className="owncode">{tr('Your code')} <b>{mine}</b></p>}
  </Sheet>
}

/** What friends see: the week in numbers, and each habit only when it is ticked here. */
function Shows({ s, onClose }: { s: State; onClose: () => void }) {
  const live = s.habits.filter(h => !h.archived), [late, setLate] = useState(false), oaths = useBonds().oaths.some(o => !o.ended)
  // A choice about what others see holds at once, and it says so when it could not be sent.
  const pick = (f: (x: State) => State) => { set(f); setLate(false); tellNow().catch(() => setLate(true)) }
  const share = (h: Habit, on: boolean) => pick(x => ({ ...x, habits: x.habits.map(y => y.id === h.id ? { ...y, share: on || undefined } : y) }))
  return <Sheet title={tr('What friends see')} onClose={onClose}>
    {late && <p className="callout" role="alert">{tr('Saved here. It reaches your friends when you are connected again.')}</p>}
    {s.profile.showWeek === false && oaths && <p className="callout" role="status">{tr('Without these numbers your shared oaths get no more links.')}</p>}
    <div className="extras"><ul><li><label className="check"><HabitIcon name="tab-today" size={34} /><span>{tr('How my week goes')}<small>{tr('Only how many habits you kept. Your clans see it too.')}</small></span><input type="checkbox" checked={s.profile.showWeek !== false} onChange={e => { const on = e.target.checked; pick(x => ({ ...x, profile: { ...x.profile, showWeek: on } })) }} /></label></li></ul></div>
    <h3>{tr('Habits friends can see and copy')}</h3>
    {live.length ? <div className="extras"><ul>{live.map(h => <li key={h.id}><label className="check"><HabitIcon name={h.icon} size={34} /><span>{h.name}{!byHand(h) && <small>{tr('Without your progress, because it is linked')}</small>}</span><input type="checkbox" checked={!!h.share} onChange={e => share(h, e.target.checked)} /></label></li>)}</ul></div> : <p className="note">{tr('You have no habits yet.')}</p>}
  </Sheet>
}

/** Taking over habits: the ones that are missing, or instead of one's own, which asks again and archives rather than deletes. */
function Copy({ s, p, onClose, onDone }: { s: State; p: Friend; onClose: () => void; onDone: () => void }) {
  const [off, setOff] = useState<string[]>(() => p.habits.filter(h => hasHabit(s, h.name)).map(h => h.name)), [sure, setSure] = useState(false), t = today()
  const picked = p.habits.filter(h => !off.includes(h.name)), fresh = picked.filter(h => !hasHabit(s, h.name))
  // Replacing leaves exactly what the friend shows, so the ones both have count as picked whatever is ticked.
  const kept = p.habits.filter(h => hasHabit(s, h.name) || picked.includes(h)), out = leaves(s, kept)
  const take = (list: Theirs[], only: boolean) => {
    const { habits, logs } = get(); set(x => takeOver(x, list, t, only)); onDone() // the way to undo it is on the page below
    toast(only ? tr('Your habits are replaced') : tr('{n} habit added|{n} habits added', { n: fresh.length }), () => set(x => ({ ...x, habits, logs })))
  }
  if (sure) return <Sheet title={tr('Replace my habits')} onClose={() => setSure(false)} foot={<div className="prow stack"><button className="btn full danger" onClick={() => take(kept, true)}>{tr('Archive {n} and replace', { n: out.length })}</button><button className="btn full" onClick={() => setSure(false)}>{tr('Keep my habits')}</button></div>}>
    <p>{tr('These go to your archive. Their history stays, and you can bring them back under Your habits, but their streaks stop.')}</p>
    <ul className="plainlist">{out.map(h => <li key={h.id}><HabitIcon name={h.icon} size={30} />{h.name}</li>)}</ul>
  </Sheet>
  return <Sheet title={tr('Copy habits')} onClose={onClose} foot={<button className="btn solid full" disabled={!fresh.length} onClick={() => take(fresh, false)}>{fresh.length ? tr('Add {n} habit|Add {n} habits', { n: fresh.length }) : tr('Nothing to add')}</button>}>
    <div className="extras"><ul>{p.habits.map(h => { const have = hasHabit(s, h.name); return <li key={h.name}><label className="check"><HabitIcon name={h.icon} size={34} /><span>{h.name}<small>{have ? tr('You have this one') : describe({ ...h, source: { kind: 'manual' } } as unknown as Habit)}</small></span><input type="checkbox" disabled={have} checked={have || !off.includes(h.name)} onChange={e => { const on = e.target.checked; setOff(x => on ? x.filter(n => n !== h.name) : [...x, h.name]) }} /></label></li> })}</ul></div>
    {out.length > 0 && <button className="link" onClick={() => setSure(true)}>{tr('Replace my habits instead')}</button>}
  </Sheet>
}

function FriendSheet({ s, p, onClose }: { s: State; p: Friend; onClose: () => void }) {
  const [copy, setCopy] = useState(false), [end, setEnd] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const act = async (f: () => Promise<unknown>, says: string) => { setBusy(true); setErr(''); try { await f(); toast(says); onClose() } catch (e) { setErr((e as Error).message) } setBusy(false) }
  return <Sheet title={p.name} onClose={onClose} foot={p.habits.length > 0 && <button className="btn solid full" onClick={() => setCopy(true)}>{tr('Copy habits')}</button>}>
    <div className={'game ranks profile ' + p.side}><Poster s={s} p={p} /></div>
    <div className="palstats"><p><Flame />{tr('Streak')} <b>{days(p.streak)}</b></p>{p.week && <WeekLine week={p.week} />}</div>
    <OathPart s={s} p={p} />
    {p.habits.length ? <ul className="shown">{p.habits.map(h => <li key={h.name} style={{ ['--c' as string]: `var(--s-${h.color})` }}><span className="blob"><HabitIcon name={h.icon} size={36} /></span><div><b>{h.name}</b><small>{describe({ ...h, source: { kind: 'manual' } } as unknown as Habit)}</small>
      {h.days && <span className="strip" role="img" aria-label={tr('Done on {k} of the last 7 days', { k: h.days.filter(Boolean).length })}>{h.days.map((d, i) => <i key={i} className={d ? 'on' : d === null ? 'gap' : ''} />)}</span>}</div>{h.run > 0 && <span className="run"><Flame />{spell(h.run, h.weeks ? 'week' : 'day')}</span>}</li>)}</ul>
      : <p className="note">{tr('{name} shows no habits yet.', { name: p.name })}</p>}
    <button className="link danger" onClick={() => setEnd(true)}>{tr('Remove or block')}</button>
    {copy && <Copy s={s} p={p} onClose={() => setCopy(false)} onDone={onClose} />}
    {end && <Sheet title={p.name} onClose={() => setEnd(false)}>{err && <p className="callout" role="alert">{err}</p>}<button className="btn full" disabled={busy} onClick={() => act(() => dropFriend(p.name), tr('You are no longer friends'))}>{tr('Remove friend')}</button><button className="btn full danger" disabled={busy} onClick={() => act(() => blockPlayer(p.name, true), tr('{name} is blocked', { name: p.name }))}>{tr('Block')}</button><button className="link" disabled={busy} onClick={() => act(() => report(p.name), tr('Reported. Thank you.'))}>{tr('Report this name')}</button><p className="note">{tr('Neither is told. Someone you block cannot ask you again.')}</p></Sheet>}
  </Sheet>
}

export function Friends({ s, go }: { s: State; go: Go }) {
  const user = useAccount().user?.id, b = useBoard(), f = useFriends(), from = useCarried('friend'), [enter, setEnter] = useState(false), [open, setOpen] = useState<'name' | 'find' | 'shows' | null>(null), [who, setWho] = useState<string | null>(null), [busy, setBusy] = useState(false)
  const me = b.me?.name, seen = f.friends.find(p => p.name === who), bonds = useBonds(), swears = f.friends.filter(p => bonds.asking.includes(p.name)), [pal, setPal] = useState('')
  useEffect(() => { if (user && me) loadFriends(user) }, [user, me])
  const act = async (x: () => Promise<unknown>) => { setBusy(true); try { await x() } catch (e) { oops(e) } setBusy(false) }, met = (name: string) => offers() ? offerOath(name, setPal) : told(name, 'friends')
  return <div className="friends">
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Friends')}</h1><p>{f.friends.length ? tr('{n} friend|{n} friends', { n: f.friends.length }) : tr('Keep going together')}</p></div>{me && <button className="btn solid" onClick={() => setOpen('find')}><Plus size={18} />{tr('Add@friend')}</button>}</header>
    {LAB ? <p className="callout">{tr('Friends are off in the test lab, so nothing from here can reach other players.')}</p>
      : !user || (b.at && !me) ? <div className="empty art"><HabitIcon name="tab-friends" size={96} /><p>{from ? tr('{name} wants to be friends. You need an account and a player name.', { name: from }) : tr('See how your friends are doing, and copy habits from each other.')}</p>
        {user ? <button className="btn solid" onClick={() => setOpen('name')}>{tr('Choose your name')}</button> : <button className="btn solid" onClick={() => setEnter(true)}>{tr('Sign in or create account')}</button>}</div>
      : <>
        {(f.error || b.error) && <div className="callout" role="alert"><p>{f.error || b.error}</p></div>}
        {f.asking.length > 0 && <section><h2>{tr('Want to be friends')}</h2><ul className="pals">{f.asking.map(p => <li key={p.name}><div className="palrow"><Who p={p} /><button className="icon-btn" disabled={busy} aria-label={tr('Decline {name}', { name: p.name })} onClick={() => act(() => answerFriend(p.name, false))}><X size={20} /></button><button className="btn small solid" disabled={busy} aria-label={tr('Accept {name}', { name: p.name })} onClick={() => act(async () => { await answerFriend(p.name, true); met(p.name) })}>{tr('Accept')}</button></div></li>)}</ul><Before /></section>}
        {swears.length > 0 && <section><h2>{tr('Want to share an oath')}</h2><ul className="pals">{swears.map(p => <li key={p.name}><button onClick={() => setWho(p.name)}><Who p={p} /><Joined at="30" size={34} /></button></li>)}</ul></section>}
        {f.friends.length > 0 ? <ul className="pals">{f.friends.map(p => <li key={p.name}><button onClick={() => setWho(p.name)}><Who p={p}>{p.week && <WeekLine week={p.week} />}</Who><span className="run"><Flame />{days(p.streak)}</span></button><PalActs p={p} /></li>)}</ul>
          : f.at && !f.asking.length && <div className="empty art"><HabitIcon name="tab-friends" size={96} /><p>{tr('See how your friends are doing, and copy habits from each other.')}</p><button className="btn solid" onClick={() => setOpen('find')}><Plus size={17} />{tr('Add a friend')}</button></div>}
        {f.asked.length > 0 && <section><h2>{tr('Waiting for an answer')}</h2><ul className="plainlist">{f.asked.map(n => <li key={n}><span>{n}</span><button className="link" disabled={busy} aria-label={tr('Take back the question to {name}', { name: n })} onClick={() => act(() => dropFriend(n))}>{tr('Take back')}</button></li>)}</ul></section>}
        {f.at && <button className="btn full" onClick={() => setOpen('shows')}><Eye size={18} />{tr('What friends see')}</button>}
        {f.blocked.length > 0 && <section><h2>{tr('Blocked')}</h2><ul className="plainlist">{f.blocked.map(n => <li key={n}><span>{n}</span><button className="link" disabled={busy} aria-label={tr('Unblock {name}', { name: n })} onClick={() => act(() => blockPlayer(n, false))}>{tr('Unblock')}</button></li>)}</ul></section>}
      </>}
    {enter && <SignIn onClose={() => setEnter(false)} />}
    {open === 'name' && <NamePicker s={s} onClose={() => setOpen(null)} />}
    {open === 'find' && me && <Find me={me} onClose={() => setOpen(null)} />}
    {open === 'shows' && <Shows s={s} onClose={() => setOpen(null)} />}
    {pal && <OathOffer s={s} name={pal} onClose={() => setPal('')} />}
    {seen && <FriendSheet s={s} p={seen} onClose={() => setWho(null)} />}
  </div>
}
