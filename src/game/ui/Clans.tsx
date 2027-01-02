import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { LAB } from '../../lib/lab'
import { answerClan, clanNameRule, clearClans, endClan, handOver, inviteTo, joinClan, leaveClan, loadClans, lookClan, makeClan, newLink, removeFrom, renameClan, reportClan, toldLetIn, useClans } from '../../lib/clans'
import { untold, useWar } from '../../lib/war'
import { get, set } from '../../lib/store'
import { needWeek, useFriends } from '../../lib/friends'
import { letGo, linkWith, shareLink, useCarried, useLinks } from '../../lib/invite'
import { nameOk, nameRule, type Sort, useAccount, useBoard } from '../../lib/ranks'
import { Ask, Gives } from '../../components/Hint'
import { Field, HabitIcon, Sheet, toast } from '../../components/ui'
import { WeekLine } from '../../components/WeekLine'
import { SignIn } from '../../screens/Account'
import { CLAN, type Clan, clanNameOk, codeIn, type Found, placed } from '../rules/clan'
import type { Side } from '../rules/races'
import { Chest, ItemIcon, PixelButton } from './bits'
import { NamePicker, Plates, Profile } from './Ranks'
import { num, tr } from '../../lib/words'
import { askTurn } from '../../lib/turn'
import { sfx } from '../../lib/sound'
import { BannerMaker, Banderole, ClanRanks, RankPlate, Record, Siding, trimOf, WarPanel, Watch } from './War'
import { LabBattle } from './LabBattle'
import { type Battle, settleGoal } from '../rules/war'
import { news, see } from './Found'
import { saysFlag } from '../rules/banner'
import { Bad, Finder, Opening, Openness, people, Together, useDoing, useFightsFor, Waits, WantIn, why } from './ClanFind'
import { useDesk } from '../../lib/desk'
import './clans.css'

/** Starting a clan, or giving it another name. */
function Naming({ clan, onClose }: { clan?: Clan; onClose: () => void }) {
  const [name, setName] = useState(clan?.name ?? ''), [listed, setListed] = useState(false), { busy, err, setErr, run } = useDoing()
  const save = async (e?: FormEvent) => { e?.preventDefault(); const n = name.trim(); if (!clanNameOk(n)) return setErr(clanNameRule); if (await run(() => clan ? renameClan(clan.id, n) : makeClan(n, listed))) { if (clan) toast(tr('Name changed')); else sfx('found-3'); onClose() } }
  return <Sheet title={clan ? tr('Rename the clan') : tr('Start your clan')} onClose={onClose} foot={<button className="btn solid full" disabled={busy || !name.trim()} onClick={() => save()}>{busy ? tr('One moment…') : clan ? tr('Save name') : tr('Start your clan')}</button>}>
    <form className="form" onSubmit={save}>
      <Field label={tr('Name of the clan')} hint={clanNameRule}><input value={name} maxLength={24} autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setName(e.target.value); setErr('') }} /></Field>
      {!clan && <Openness open={listed} onPick={setListed} />}
      <Bad err={err} />
    </form>
  </Sheet>
}
/** Bringing people in: a link for any app, or a player asked by name. */
function Inviting({ clan, onClose }: { clan: Clan; onClose: () => void }) {
  const [name, setName] = useState(''), [sent, setSent] = useState<string[]>([]), { busy, err, setErr, run } = useDoing(), c = useClans(), pals = useFriends().friends.filter(p => !sent.includes(p.name) && !(c.of === clan.id && c.rows.some(r => r.name === p.name)))
  const share = () => shareLink(linkWith({ clan: clan.code }), tr('Join my clan {name} in Streakbound.', { name: clan.name })).then(how => { if (how === 'copied') toast(tr('Copied')) }, () => toast(tr('Could not copy it')))
  const copy = () => (navigator.clipboard?.writeText(clan.code) ?? Promise.reject()).then(() => toast(tr('Copied')), () => toast(tr('Could not copy it')))
  const invite = async (e?: FormEvent) => { e?.preventDefault(); const n = name.trim(); if (!nameOk(n)) return setErr(nameRule); if (await call(n)) setName('') }, call = async (n: string) => { const ok = await run(() => inviteTo(clan.id, n)); if (ok) setSent(l => [...l, n]); return ok }
  return <Sheet title={tr('Invite to {name}', { name: clan.name })} onClose={onClose}>
    <button className="btn solid full" onClick={share}>{tr('Share the link')}</button>
    <div className="clan-code"><span><small>{tr('Or this code, for whoever has the app')}</small><b>{clan.code}</b></span><button className="btn small" onClick={copy}>{tr('Copy code')}</button></div>
    {pals.length > 0 && <ul className="plainlist" aria-label={tr('Friends')}>{pals.map(p => <li key={p.name}><span>{p.name}</span><button className="btn small" disabled={busy} aria-label={tr('Invite {name}', { name: p.name })} onClick={() => call(p.name)}>{tr('Invite')}</button></li>)}</ul>}
    <form className="form" onSubmit={invite}>
      <Field label={tr('Or ask a player by name')}><input value={name} maxLength={16} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setName(e.target.value); setErr('') }} /></Field>
      <Bad err={err} />
      <button className="btn full" disabled={busy || !name.trim()}>{busy ? tr('One moment…') : tr('Send invitation')}</button>
      {sent.length > 0 && <p className="note" role="status">{tr('Invited: {names}', { names: sent.join(', ') })}</p>}
    </form>
  </Sheet>
}
/** What an invitation leads to, before anybody joins, and what the others will see. */
function Joining({ code, onClose, onIn, onNo }: { code: string; onClose: (dead: boolean) => void; onIn: () => void; onNo?: () => void }) {
  const [found, setFound] = useState<Found | null | undefined>(undefined), { busy, err, run } = useDoing()
  useEffect(() => { let over = false; run(async () => { const f = await lookClan(code); if (!over) setFound(f) }); return () => { over = true } }, [code])
  const join = async () => { if (found?.in || await run(() => joinClan(code))) { if (!found?.in) { sfx('found-3'); toast(tr('Welcome to {name}', { name: found!.name })) } onIn() } }
  return <Sheet title={tr('A clan invites you')} onClose={() => onClose(found === null)} foot={found ? <><button className="btn solid full" disabled={busy} onClick={join}>{busy ? tr('One moment…') : found.in ? tr('You are in this clan. Open it') : tr('Join {name}', { name: found.name })}</button>{onNo && !found.in && <button className="link" onClick={onNo}>{tr('No thanks')}</button>}</> : undefined}>
    {found ? <><div className="game clan-card"><Banderole b={found.banner} side={found.side} trim={trimOf(found)} size={84} label={saysFlag(found.banner, found.side)} /><div><h3>{found.name}</h3><p>{people(found.members)}</p>{found.leader && <p>{tr('Led by {name}', { name: found.leader })}</p>}</div></div><p className="note">{SEEN}</p></>
      : found === null ? <p role="status">{tr('This invitation does not work any more. Ask for a new one.')}</p> : !err && <p role="status">{tr('One moment…')}</p>}
    <Bad err={err} />
  </Sheet>
}
const SEEN = tr('Everyone in a clan sees your name, hero, power, streaks and how many habits you kept each day, even if you are hidden on the leaderboard. They never see which habits you have.')
/** For whoever got a code instead of a link, such as in the app, which links do not open. */
function Code({ onClose, onCode }: { onClose: () => void; onCode: (c: string) => void }) {
  const [text, setText] = useState(''), [err, setErr] = useState('')
  const go = (e?: FormEvent) => { e?.preventDefault(); const c = codeIn(text); if (c) onCode(c); else setErr(tr('That is not a clan code. It has 10 letters and numbers.')) }
  return <Sheet title={tr('Join with a code')} onClose={onClose} foot={<button className="btn solid full" disabled={!text.trim()} onClick={() => go()}>{tr('Look it up')}</button>}>
    <form className="form" onSubmit={go}><Field label={tr('Code or link')}><input value={text} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => { setText(e.target.value); setErr('') }} /></Field><Bad err={err} /></form>
  </Sheet>
}
/** What cannot be taken back is asked once more. */
function Sure({ title, says, yes, onYes, onClose }: { title: string; says: string; yes: string; onYes: () => Promise<unknown>; onClose: () => void }) {
  const { busy, err, run } = useDoing()
  return <Sheet title={title} onClose={onClose} foot={<button className="btn danger full" disabled={busy} onClick={async () => { if (await run(onYes)) onClose() }}>{busy ? tr('One moment…') : yes}</button>}><p>{says}</p><Bad err={err} /></Sheet>
}
/** What the leader decides, and the way out for everyone. */
function Manage({ clan, onClose, onBanner }: { clan: Clan; onClose: () => void; onBanner: () => void }) {
  const [ask, setAsk] = useState<'name' | 'side' | 'open' | 'link' | 'end' | 'leave' | null>(null), [told, setTold] = useState(false), alone = clan.members < 2
  if (ask === 'name') return <Naming clan={clan} onClose={onClose} />
  if (ask === 'side') return <Siding clan={clan} onClose={onClose} />
  if (ask === 'open') return <Opening clan={clan} onClose={onClose} />
  if (ask === 'link') return <Sure title={tr('Make a new link')} says={tr('The old link and code stop working. Everyone who is in the clan stays.')} yes={tr('Make a new link')} onYes={() => newLink(clan.id).then(() => toast(tr('The clan has a new link')))} onClose={onClose} />
  if (ask === 'end') return <Sure title={tr('End the clan')} says={tr('{name} is gone for good, for all its members. Heroes and habits stay as they are.', { name: clan.name })} yes={tr('End the clan')} onYes={() => endClan(clan.id)} onClose={onClose} />
  if (ask === 'leave') return <Sure title={tr('Leave the clan')} says={clan.leads ? tr('The clan passes to the member who has been there longest and leads no other. Without one it ends.') : tr('You can come back with an invitation.')} yes={tr('Leave the clan')} onYes={() => leaveClan(clan.id)} onClose={onClose} />
  return <Sheet title={clan.name} onClose={onClose}><div className="clan-acts">
    {clan.leads && <><button className="btn full" onClick={() => setAsk('open')}>{tr('Private or public')}</button><button className="btn full" onClick={onBanner}>{tr('Change the banner')}</button><button className="btn full" onClick={() => setAsk('side')}>{tr('Change the side')}</button><button className="btn full" onClick={() => setAsk('name')}>{tr('Rename the clan')}</button><button className="btn full" onClick={() => setAsk('link')}>{tr('Make a new link')}</button></>}
    {!(clan.leads && alone) && <button className="btn full" onClick={() => setAsk('leave')}>{tr('Leave the clan')}</button>}
    {clan.leads ? <button className="btn danger full" onClick={() => setAsk('end')}>{tr('End the clan')}</button> : <button className="link" disabled={told} onClick={() => reportClan(clan.id).then(() => setTold(true), why)}>{told ? tr('Reported. Thank you.') : tr('Report this name')}</button>}
    {clan.leads && !alone && <p className="note">{tr('Tap a member on the list to remove them or hand them the clan.')}</p>}
  </div></Sheet>
}

export function ClansScreen({ s }: { s: State }) {
  useWar() // what untold() leaves out depends on it
  const user = useAccount().user?.id, b = useBoard(), c = useClans(), came = useCarried('clan'), [side, setSide] = useState<Side | null>(null), [open, setOpen] = useState<string | null>(null), [enter, setEnter] = useState(false), fresh = useRef(0)
  const [on, setOn] = useState<'name' | 'make' | 'invite' | 'manage' | 'banner' | 'code' | 'find' | null>(null), [view, setView] = useState<'war' | 'members' | 'ranks'>('war'), [watch, setWatch] = useState<Battle | null>(null), desk = useDesk(), [code, setCode] = useState<string | null>(null), [ask, setAsk] = useState<{ what: 'remove' | 'hand'; who: string } | null>(null), fights = useFightsFor(), named = !!b.me
  useEffect(() => {
    if (!user || !named) return
    const load = () => { if (!document.hidden && Date.now() - fresh.current > 20_000) { fresh.current = Date.now(); loadClans(user) } }
    load(); const h = setInterval(load, 60_000); document.addEventListener('visibilitychange', load); return () => { clearInterval(h); document.removeEventListener('visibilitychange', load) }
  }, [user, named])
  if (LAB) return <><p className="callout">{tr('Clans are off in the test lab, so nothing from here can reach other players.')}</p><LabBattle s={s} /></>
  const what = <Gives list={[{ art: <Chest grade="raid" size={48} />, big: tr('A chest every week'), small: tr('when your clan reaches its goal together') }, { art: <HabitIcon name="tab-ranks" size={46} />, big: tr('Its own leaderboard'), small: tr('only for its members') }, { art: <ItemIcon id="runeblade" size={46} />, big: tr('A battle every week'), small: tr('against a clan of the other side') }]} />
  if (!user || (b.at && !named)) return <div className="game ranks clans"><section className="join"><h2>{came ? tr('A clan invites you') : tr('Compete with your friends')}</h2>{what}
    {user ? <><p>{tr('Choose the name your clan will know you by.')}</p><div className="prow"><PixelButton main spark onClick={() => setOn('name')}>{tr('Choose your name')}</PixelButton></div></>
      : <div className="prow"><PixelButton main onClick={() => setEnter(true)}>{tr('Sign in or create account')}</PixelButton></div>}</section>
    {enter && <SignIn onClose={() => setEnter(false)} />}{on === 'name' && <NamePicker s={s} onClose={() => setOn(null)} />}</div>
  const see = (p: { pick?: string; sort?: Sort; side?: Side | null }) => { if (p.side !== undefined) setSide(p.side); if (p.side === undefined || c.error) loadClans(user, { pick: p.pick, sort: p.sort }) }, own = c.mine.find(x => x.id === c.pick), clan = own && untold(own), rows = c.of === c.pick ? placed(c.rows, side, c.sort) : [], shown = open && c.rows.find(p => p.name === open), leads = c.mine.some(x => x.leads), calls = c.calls.filter(x => !b.hidden.includes(x.by))
  const answer = (id: string, yes: boolean, name: string) => answerClan(id, yes).then(() => { if (yes) { sfx('found-3'); toast(tr('Welcome to {name}', { name })) } }, why)
  return <div className="game ranks clans">
    {calls.length > 0 && <section><h2><ItemIcon id="rival-scroll" size={28} />{tr('Invitations')}</h2><ul className="rows calls">{calls.map(x => <li key={x.id}><Banderole b={x.banner} side={x.side} trim={trimOf(x)} size={40} /><div className="wide"><b>{x.name}</b><small>{tr('From {name}', { name: x.by })} · {people(x.members)}</small></div><PixelButton main onClick={() => answer(x.id, true, x.name)}>{tr('Join@clan')}</PixelButton><PixelButton onClick={() => answer(x.id, false, x.name)}>{tr('No thanks')}</PixelButton></li>)}</ul><p className="note">{SEEN}</p></section>}
    <Waits />
    {c.mine.length > 1 && <div className="slots clan-tabs" role="radiogroup" aria-label={tr('Your clans')}>{c.mine.map(x => <button key={x.id} role="radio" aria-checked={x.id === c.pick} aria-label={fights === x.id ? `${x.name}, ${tr('you fight for this clan')}` : undefined} onClick={() => { setSide(null); see({ pick: x.id }) }}>{fights === x.id && <ItemIcon id="runeblade" size={24} hidden />}{x.name}</button>)}</div>}
    {clan ? <section className="clan">
      <div className="clan-head"><Banderole b={clan.banner} side={clan.side} trim={trimOf(clan)} size={92} label={saysFlag(clan.banner, clan.side)} /><div><h2><span>{clan.name}</span></h2>
        <p className="rankline"><span>{people(clan.members)} · {clan.listed ? tr('Public@clan') : tr('Private@clan')} · {clan.leads ? tr('You lead this clan') : tr('Led by {name}', { name: clan.leader })}</span></p>
        {clan.battles > 0 && <p className="clan-rank"><RankPlate c={clan} /><b>{num(clan.rating)}</b><span>{tr('{won} of {all} battles won', { won: num(clan.wins), all: num(clan.battles) })}</span></p>}</div></div>
      <div className="prow">{clan.members < CLAN.members && <PixelButton main onClick={() => setOn('invite')}>{tr('Invite friends')}</PixelButton>}<PixelButton onClick={() => setOn('manage')}>{clan.leads ? tr('Manage') : tr('Options')}</PixelButton></div>
      {clan.leads && <WantIn s={s} clan={clan} />}
      <Together s={s} clan={clan} />
      <div className="slots three" role="radiogroup" aria-label={tr('Clan')}>{(desk ? [['war', tr('Clan')], ['ranks', tr('All clans')]] : [['war', tr('Battle')], ['members', tr('Members')], ['ranks', tr('All clans')]]).map(([k, n]) => <button key={k} role="radio" aria-checked={view === k || (desk && k === 'war' && view === 'members')} onClick={() => setView(k as typeof view)}>{n}</button>)}</div>
      {view === 'ranks' ? <ClanRanks /> : <div className="clan-in">
        {(desk || view === 'war') && <div className="clan-war"><WarPanel s={s} clan={clan} onWatch={setWatch} /><Record clan={clan} onWatch={setWatch} /></div>}
        {(desk || view === 'members') && <div className="clan-members"><Plates rows={rows} sort={c.sort} side={side} at={c.of === c.pick ? c.at : null} busy={c.busy} error={c.error} onSee={see} onOpen={setOpen} under={p => <WeekLine week={c.weeks[p.name] ?? null} />} /></div>}
      </div>}
    </section> : c.at ? <section className="join"><h2>{tr('Compete with your friends')}</h2>{what}</section>
      : c.error ? <div className="callout" role="alert"><p>{c.error}</p><button className="link" onClick={() => see({})}>{tr('Try again')}</button></div> : <p className="wait" role="status">{tr('Calling the heralds…')}</p>}
    {c.at && <div className="prow more"><PixelButton main={!clan} onClick={() => setOn('find')}>{tr('Find a clan')}</PixelButton>{!leads && c.mine.length < CLAN.each && <PixelButton onClick={() => setOn('make')}>{tr('Start your clan')}</PixelButton>}<PixelButton onClick={() => setOn('code')}>{tr('Join with a code')}</PixelButton>
      <Ask say={tr('How clans work')} title={tr('Clans')} tip={<Gives list={[{ art: <ItemIcon id="layer-clans" size={46} />, big: tr('Lead one clan'), small: tr('and join up to four more') }, { art: <ItemIcon id="runeblade" size={46} />, big: tr('Fight for one of them'), small: tr('you choose which in the weekly battle') }, { art: <HabitIcon name="tab-ranks" size={46} />, big: num(CLAN.members), small: tr('members at most') }]} />} /></div>}
    {on === 'make' && <Naming onClose={() => setOn(null)} />}
    {on === 'find' && <Finder onClose={() => setOn(null)} onIn={() => { setOn(null); setSide(null) }} />}
    {on === 'invite' && clan && <Inviting clan={clan} onClose={() => setOn(null)} />}
    {on === 'manage' && clan && <Manage clan={clan} onClose={() => setOn(null)} onBanner={() => setOn('banner')} />}
    {on === 'banner' && own && <BannerMaker clan={own} onClose={() => setOn(null)} />}
    {watch && <Watch b={watch} onClose={() => setWatch(null)} />}
    {on === 'code' && <Code onClose={() => setOn(null)} onCode={x => { setOn(null); setCode(x) }} />}
    {code && <Joining code={code} onClose={() => setCode(null)} onIn={() => { setCode(null); setSide(null) }} />}
    {shown && <Profile s={s} p={shown.me && b.me ? { ...b.me, place: shown.place } : shown} onClose={() => setOpen(null)} more={clan?.leads && !shown.me && <div className="row"><button className="btn" onClick={() => setAsk({ what: 'hand', who: shown.name })}>{tr('Make leader')}</button><button className="btn danger" onClick={() => setAsk({ what: 'remove', who: shown.name })}>{tr('Remove from clan')}</button></div>} />}
    {ask && clan && (ask.what === 'remove' ? <Sure title={tr('Remove {name}', { name: ask.who })} says={tr('They leave the clan, and the link no longer works for them. You can invite them again by name.')} yes={tr('Remove from clan')} onYes={() => removeFrom(clan.id, ask.who).then(() => setOpen(null))} onClose={() => setAsk(null)} />
      : <Sure title={tr('Hand the clan to {name}', { name: ask.who })} says={tr('They lead it from then on. You stay a member.')} yes={tr('Make leader')} onYes={() => handOver(clan.id, ask.who).then(() => setOpen(null))} onClose={() => setAsk(null)} />)}
  </div>
}

let later = -1 // the link that was put off: one that opens the app after it asks again
/** Knows which clans the player is in, for the note on the tile, and brings up the clan of a link somebody followed. New players make their habits and their hero first. */
export function ClanCall({ s, go }: { s: State; go: Go }) {
  const a = useAccount(), user = a.user?.id, b = useBoard(), code = useCarried('clan'), link = useLinks(), named = !!b.me, [up, setUp] = useState(false), [enter, setEnter] = useState(false), has = useRef(named); has.current = named
  const mine = useClans(), last = useRef(0); last.current = mine.at ?? 0
  useEffect(() => { if (user && named) loadClans(user); else clearClans(); const look = () => { if (user && named && !document.hidden && Date.now() - last.current > 600_000) loadClans(user) }; document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [user, named])
  // A goal that was reached pays by itself, and a leader's yes is told once.
  useEffect(() => { const got = mine.user === user && settleGoal(get().game, mine.won, Date.now()); if (!got) return; set(x => { const g = settleGoal(x.game, mine.won, Date.now()); return g ? { ...x, game: g } : x }); news({ art: 'layer-clans', name: tr('Clan goal reached'), says: tr('A chest waits for you'), act: see('clans') }) }, [mine.won, user])
  useEffect(() => { if (!mine.letIn.length) return; for (const x of mine.letIn) news({ art: 'layer-clans', name: x.name, says: tr('You are in this clan now'), act: see('clans') }); toldLetIn() }, [mine.letIn])
  const inOne = mine.mine.length > 0; useEffect(() => needWeek('clan', inOne), [inOne])
  // Not on top of something else that has just opened.
  useEffect(() => { if (!code || later === link || up) return; return askTurn('clan', () => setUp(true), 900) }, [code, link, up])
  if (!code || !up) return null
  const close = () => { later = link; setUp(false) }, no = () => { letGo('clan'); close() }
  if (user && named) return <Joining code={code} onClose={dead => dead ? no() : close()} onNo={no} onIn={() => { letGo('clan'); close(); go('clans') }} />
  if (user && b.at) return <NamePicker s={s} onClose={() => { if (!has.current) close() }} />
  if (user) return null
  return <><Sheet title={tr('A clan invites you')} onClose={close} foot={<><button className="btn solid full" onClick={() => setEnter(true)}>{tr('Sign in or create account')}</button><button className="link" onClick={no}>{tr('No thanks')}</button></>}>
    <div className="game clan-card"><ItemIcon id="layer-clans" size={72} /><p>{tr('Create an account to join your friends and compete on a leaderboard of your own.')}</p></div></Sheet>{enter && <SignIn onClose={() => setEnter(false)} />}</>
}
