import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Lock } from 'lucide-react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { cloudReady } from '../../lib/cloud'
import { askStore, letGo, linkWith, myCode, setMyCode, shareLink, useCarried } from '../../lib/invite'
import { LAB } from '../../lib/lab'
import { clearNews, inviterOf, loadNews, takeInvite, useNews } from '../../lib/news'
import { useAccount, useBoard } from '../../lib/ranks'
import { Ask, Steps } from '../../components/Hint'
import { party } from '../../components/juice'
import { Field, HabitIcon, toast } from '../../components/ui'
import { SignIn } from '../../screens/Account'
import { collectPacks, gemsOfPacks, giftDue, type Guest, hasGift, hasPackOf, heralds, MARKS, packsFor, plateOf, rowsOf, takeGift } from '../rules/invite'
import { bestStreak } from '../rules/standing'
import { TUNING as T } from '../rules/tuning'
import type { Game } from '../rules/types'
import { Gem, ItemIcon, PixelButton } from './bits'
import { useMe } from './Me'
import { days, Face, Nameplate } from './Nameplate'
import { play, useToday } from './useGame'
import { sfx } from '../../lib/sound'
import { num, tr } from '../../lib/words'
import './invite.css'

const HOUR = 3600_000
/** Takes the invite somebody arrived with once they have an account, says how long their streak is, and hears how one's own friends are doing. */
export function Envoy({ s }: { s: State }) {
  const user = useAccount().user?.id, code = useCarried('invite'), was = useRef(user), streak = bestStreak(s, today()).days
  useEffect(() => { askStore() }, [])
  useEffect(() => { if (was.current && !user) setMyCode(null); was.current = user; if (!user) clearNews() }, [user])
  useEffect(() => {
    if (!user) return
    const load = () => { if (!document.hidden) loadNews(user, streak) }, soon = setTimeout(load, 2500), each = setInterval(load, HOUR); return () => { clearTimeout(soon); clearInterval(each) }
  }, [user, streak])
  useEffect(() => {
    if (!user || !code) return
    const go = () => takeInvite(code).then(name => { /* taking it lets go of the code, so this effect is over by now */ toast(name ? tr('{name} invited you', { name }) : tr('A friend invited you')); loadNews(user, streak) }, () => { /* an old account, or no connection: then it is tried again */ })
    go(); addEventListener('online', go); return () => removeEventListener('online', go)
  }, [user, code])
  // The first streak of one's own pays too. Nothing to collect: nobody new would look for it here.
  const by = useNews().by, due = !!by && giftDue(s.game, by.reached)
  useEffect(() => { if (!due) return; play(g => takeGift(g, Date.now())); toast(tr('{d} days in a row: {n} gems for you, because a friend invited you', { d: T.invite.guest.mark, n: T.invite.guest.gems })); sfx('gem') }, [due])
  return null
}
/** On the front page of the game: an invite only counts with an account, and nobody would know that otherwise. */
export function Waiting({ go }: { go: Go }) {
  const user = useAccount().user, code = useCarried('invite')
  return code && !user && cloudReady ? <button className="follows" onClick={() => go('invite')}><ItemIcon id="layer-invite" size={46} />{tr('Create an account, so your invite counts')}</button> : null
}
/** On the very first page: who asked them here, what that person will see. The way to Google Play under it brings the invite along (Welcome.tsx). */
export function Invited() {
  const code = useCarried('invite'), [name, setName] = useState('')
  useEffect(() => { askStore() }, [])
  useEffect(() => { let over = false; if (code && cloudReady) inviterOf(code).then(x => { if (!over) setName(x) }); return () => { over = true } }, [code])
  if (!code || !cloudReady) return null
  return <div className="invited"><b>{name ? tr('{name} invited you', { name }) : tr('A friend invited you')}</b><p className="note">{tr('They see when your streak reaches 3, 7 and 30 days, never your habits.')} {tr('At {n} days in a row you both get gems.', { n: T.invite.guest.mark })} <button className="link" onClick={() => letGo('invite')}>{tr('No, thanks')}</button></p></div>
}

/** One friend and the three packs their streak brings. */
function Row({ g, f }: { g: Game; f: Guest }) {
  return <li><span className="bust">{f.race ? <Face race={f.race} size={46} /> : <HabitIcon name="tab-hero" size={46} />}</span><b>{f.name || tr('A friend')}</b>
    <ol>{MARKS.map(m => { const has = hasPackOf(g, f.id, m), ready = !has && f.reached >= m; return <li key={m} className={has ? 'has' : ready ? 'ready' : ''} aria-label={`${days(m)}, ${tr('{n} gem|{n} gems', { n: T.invite.packs[m] })}${has ? ', ' + tr('collected') : ready ? ', ' + tr('ready@pack') : ''}`}><small>{days(m)}</small><span><Gem size={18} />{T.invite.packs[m]}</span>{has ? <Check size={16} strokeWidth={4} aria-hidden /> : !ready && <Lock size={13} aria-hidden />}</li> })}</ol></li>
}
function Code({ user, streak }: { user: string; streak: number }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const send = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { const name = await takeInvite(code.trim().toLowerCase()); toast(name ? tr('{name} invited you', { name }) : tr('A friend invited you')); await loadNews(user, streak) } catch (x) { setErr((x as Error).message) } setBusy(false) }
  return <form className="craft typed" onSubmit={send}><Field label={tr('Did a friend give you a code?')}><input value={code} maxLength={8} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setCode(e.target.value); setErr('') }} /></Field><button className="pbtn" disabled={busy || code.trim().length !== 8}>{tr('Use code')}</button>{err && <p className="callout" role="alert">{err}</p>}</form>
}

export function Invite({ s, g, go }: { s: State; g: Game; go: Go }) {
  const user = useAccount().user?.id, news = useNews(), { v } = useToday(s), { p } = useMe(s, v), named = useBoard().me?.name, [enter, setEnter] = useState(false), streak = bestStreak(s, today()).days
  useEffect(() => { if (user) loadNews(user, streak) }, [user])
  const guests = rowsOf(g, news.friends)
  const packs = packsFor(g, news.friends), n = heralds(g), has = !!plateOf(g), code = news.code ?? (user ? myCode() : null)
  const collect = () => { const first = !has && !!plateOf(collectPacks(g, news.friends, Date.now())); play(x => collectPacks(x, news.friends, Date.now())); party(); sfx(first ? 'found-3' : 'coin'); if (first) toast(tr("The Herald's nameplate is yours")) }
  const send = async () => { try { if (await shareLink(linkWith(named ? { friend: named } : {}), tr('Play Streakbound with me: our real habits power our heroes.')) === 'copied') toast(tr('Link copied')) } catch { toast(tr('Could not copy it')) } }
  return <div className="inviting">
    <section className="craft herald"><h2><ItemIcon id="layer-invite" size={30} /><span>{tr("Herald's nameplate")}</span><Ask say={tr('How inviting works')} title={tr('Invite friends')} tip={<Steps list={[
      { art: <ItemIcon id="layer-invite" size={40} />, big: tr('Send your link'), small: tr('It counts for new players who create an account.') }, { art: <HabitIcon name="tab-today" size={40} />, big: tr('They keep their habits'), small: tr('You see how long a streak they reached, never their habits.') }, { art: <Gem size={36} />, big: tr('You get gems'), small: tr('When their streak reaches {a}, {b} and {c} days.', { a: MARKS[0], b: MARKS[1], c: MARKS[2] }) }]} />} /></h2>
      <Nameplate p={{ ...p, worn: { ...p.worn, plate: 'herald' } }} />
      <div className="tolls"><span className="steps10 teal" role="img" aria-label={tr('{n} of {max}', { n, max: T.invite.plate })}>{Array.from({ length: T.invite.plate }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span><b aria-hidden>{n}/{T.invite.plate}</b></div>
      <p className="says">{has ? tr('Everyone sees that you brought your people along.') : tr('{n} friend with 7 days in a row|{n} friends with 7 days in a row each', { n: T.invite.plate })}</p>
      {LAB ? <p className="note">Links are off in the test lab.</p> : !user ? cloudReady && <div className="prow"><PixelButton main onClick={() => setEnter(true)}>{tr('Sign in or create account')}</PixelButton></div>
        : code ? <><div className="prow"><PixelButton main spark onClick={send}>{tr('Send your link')}</PixelButton></div><p className="mycode">{tr('Your code')} <b>{code}</b></p></> : <p className="wait" role="status">{news.bad ? tr('You are offline. Your link is here once you are connected.') : tr('One moment…')}</p>}</section>
    <section className="craft guests"><h2><Gem size={26} /><span>{tr('Your friends')}</span><small>{guests.length}/{T.invite.friends}</small></h2>
      {packs.length > 0 && <div className="prow"><PixelButton main spark onClick={collect}>{tr('Collect {n}', { n: num(gemsOfPacks(packs)) })}<Gem size={20} /></PixelButton></div>}
      <ul className={guests.length ? '' : 'nobody'}>{(guests.length ? guests : [{ id: '', reached: 0, name: tr('Your first friend'), race: null }]).map(f => <Row key={f.id} g={g} f={f} />)}</ul></section>
    {news.by && <p className="since">{news.by.name ? tr('{name} invited you', { name: news.by.name }) : tr('A friend invited you')}{!hasGift(g) && <> · {tr('At {n} days in a row you both get gems.', { n: T.invite.guest.mark })}</>}</p>}
    {user && news.open && <Code user={user} streak={streak} />}
    {user && named && <button className="link" onClick={() => go('friends')}>{tr('Add a friend')}</button>}
    {user && !named && <button className="link" onClick={() => go('ranks')}>{tr('Choose a name, so friends know who invites them')}</button>}
    {enter && <SignIn onClose={() => setEnter(false)} />}
  </div>
}
