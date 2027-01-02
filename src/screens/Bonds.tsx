import { useEffect, useState } from 'react'
import { Link2 } from 'lucide-react'
import type { State } from '../lib/types'
import { get, set } from '../lib/store'
import { today } from '../lib/dates'
import { answerOath, askOath, canCheer, cheer, CHEERS, endOath, forgedToday, keptToday, type Oath, seenCheers, shownToday, useBonds } from '../lib/bonds'
import { tellNow, useFriends, type Friend } from '../lib/friends'
import { way } from '../lib/trail'
import { askTurn } from '../lib/turn'
import { touch } from '../lib/touch'
import { Ask, Steps } from '../components/Hint'
import { HabitIcon, Sheet, toast } from '../components/ui'
import { ItemIcon, Portrait } from '../game/ui/bits'
import { news } from '../game/ui/Found'
import { Banner, Face, Joined } from '../game/ui/Nameplate'
import { bondOf, nextBond, settleBond } from '../game/rules/bond'
import { num, tr } from '../lib/words'

/** What friends do for each other: cheers and shared oaths (lib/bonds.ts). Nothing here says that somebody missed a day, or who is behind. */
const LAST = 'streakbound-cheer', usual = () => { try { const n = +(localStorage.getItem(LAST) ?? 0); return CHEERS[n] ? n : 0 } catch { return 0 } }
const send = async (name: string, kind: number) => { try { localStorage.setItem(LAST, String(kind)) } catch { /* then the first one is the usual */ } touch('tick'); try { await cheer(name, kind); return true } catch (e) { toast((e as Error).message); return false } }

/** Six pictures to choose from. */
function CheerSheet({ name, onClose }: { name: string; onClose: () => void }) {
  return <Sheet title={tr('Cheer for {name}', { name })} onClose={onClose}><div className="cheers">{CHEERS.map((c, i) => <button key={c.art} onClick={() => { send(name, i).then(ok => { if (ok) toast(tr('{name} gets your cheer', { name })) }); onClose() }}><ItemIcon id={c.art} size={62} /><span>{c.name}</span></button>)}</div></Sheet>
}
/** Under a friend's row: the chain both forge, and the cheer, which is there once a day after they kept a habit. */
export function PalActs({ p }: { p: Friend }) {
  const b = useBonds(), [open, setOpen] = useState(false), o = b.oaths.find(x => x.name === p.name && !x.ended), had = b.cheered[p.name], can = canCheer(p)
  if (!b.on || (!o && !can)) return null
  return <div className="palacts">{o && <span className={'oathchip' + (o.cool ? ' cool' : '')}><Joined at={o.cool ? '' : '30'} size={24} />{tr('{n} day together|{n} days together', { n: o.links })}</span>}
    {can && (had !== undefined ? <span className="cheered"><ItemIcon id={CHEERS[had].art} size={30} />{tr('Cheered')}</span> : <button className="btn small" aria-label={tr('Cheer for {name}', { name: p.name })} onClick={() => setOpen(true)}><ItemIcon id={CHEERS[usual()].art} size={26} />{tr('Cheer@verb')}</button>)}
    {open && <CheerSheet name={p.name} onClose={() => setOpen(false)} />}</div>
}
/** On Today: the friends who kept something today, never the others. One tap sends the cheer used last. */
export function PalsToday() {
  const f = useFriends(), b = useBonds(), l = f.friends.filter(keptToday); if (!b.on || !l.length) return null
  const open = l.some(p => b.cheered[p.name] === undefined)
  return <div className="palstoday"><small>{open ? tr('Friends at it today. Tap to cheer.') : tr('Friends at it today')}</small><ul>{l.slice(0, 7).map(p => { const had = b.cheered[p.name]
    return <li key={p.name}><button aria-label={had === undefined ? tr('Cheer for {name}', { name: p.name }) : `${p.name}, ${tr('Cheered')}`} onClick={() => had === undefined ? send(p.name, usual()).then(ok => { if (ok) toast(tr('{name} gets your cheer', { name: p.name })) }) : way.go('friends')}><span className="palring"><Face race={p.race} worn={p.worn} size={36} /></span>{had !== undefined && <ItemIcon id={CHEERS[had].art} size={22} />}</button></li> })}{l.length > 7 && <li><button className="more" aria-label={tr('Friends')} onClick={() => way.go('friends')}>+{num(l.length - 7)}</button></li>}</ul></div>
}

/** Everything that came in on one card, and no second one that day. What comes later waits for tomorrow. */
export function CheerNews({ s }: { s: State }) {
  const f = useFriends(), b = useBonds(), [up, setUp] = useState<{ p: Friend; kind: number }[] | null>(null), n = b.cheers.length
  useEffect(() => {
    if (!n || !f.friends.length || shownToday()) return
    return askTurn('cheer', () => { const l = b.cheers.flatMap(c => { const p = f.friends.find(x => x.name === c.name); return p ? [{ p, kind: c.kind }] : [] }).filter((c, i, a) => a.findIndex(x => x.p.name === c.p.name) === i); if (l.length) { setUp(l); seenCheers() } }, 1500, '.card-note')
  }, [n, f.friends])
  return up && <CheerCard s={s} l={up} onClose={() => setUp(null)} />
}
function CheerCard({ s, l, onClose }: { s: State; l: { p: Friend; kind: number }[]; onClose: () => void }) {
  const b = useBonds(), [joy, setJoy] = useState(0), { p, kind } = l[0], back = l.filter(x => canCheer(x.p) && b.cheered[x.p.name] === undefined)
  useEffect(() => { const h = setTimeout(() => setJoy(1), 700); return () => clearTimeout(h) }, [])
  const answer = async () => { onClose(); let ok = true; for (const x of back) ok = await send(x.p.name, usual()) && ok; if (ok) toast(back.length > 1 ? tr('Cheered') : tr('{name} gets your cheer', { name: back[0].p.name })) }
  return <Sheet title={tr('A cheer for you|Cheers for you', { n: l.length })} onClose={onClose} foot={back.length ? <button className="btn solid full" onClick={answer}>{tr('Cheer back')}</button> : <button className="btn solid full" onClick={onClose}>{tr('Carry on')}</button>}>
    <div className={'game ranks profile cheercard ' + p.side}><div className="banner"><Banner side={p.side} className="left" /><Banner side={p.side} className="right" /><Portrait className="big-hero" worn={p.worn} race={p.race} realm={p.side === 'dawn' ? 0 : 5} tier={1} motion={s.settings.motion} label={tr("{name}'s hero", { name: p.name })} floor={.74} cheer={joy} /><h3>{p.name}</h3><p className="with"><ItemIcon id={CHEERS[kind].art} size={44} />{CHEERS[kind].name}</p></div></div>
    {l.length > 1 && <ul className="alsocheer">{l.slice(1, 9).map(x => <li key={x.p.name}><Face race={x.p.race} worn={x.p.worn} size={40} /><b>{x.p.name}</b><ItemIcon id={CHEERS[x.kind].art} size={34} /><span>{CHEERS[x.kind].name}</span></li>)}{l.length > 9 && <li><b>{tr('and {n} more', { n: l.length - 9 })}</b></li>}</ul>}
  </Sheet>
}

// ---- shared oaths
/** Without the numbers of the week nobody could count, so an oath switches them on again. The page says so before. */
const swear = async (go: () => Promise<unknown>) => { if (get().profile.showWeek === false) { set(x => ({ ...x, profile: { ...x.profile, showWeek: true } })); await tellNow() } return go() }
const Explain = () => <Ask say={tr('How a shared oath works')} title={tr('Shared oath')} what={tr('You and a friend build a chain together')} tip={<Steps list={[
  { art: <HabitIcon name="tab-today" size={40} />, big: tr('Both keep a habit'), small: tr('One that was due is enough. Days of rest and pauses count as kept.') }, { art: <Joined at="30" size={38} />, big: tr('The chain gets a link'), small: tr('One for each day that you both did.') }, { art: <Joined at="" size={38} />, big: tr('One missed day is fine'), small: tr('Two in a row end the oath. Nobody is told who it was.') }]} />} />
const Seen = ({ s, name }: { s: State; name: string }) => <p className="note">{s.profile.showWeek === false ? tr('{name} sees the links you forge together. Your friends also see again how many habits you kept each day.', { name }) : tr('{name} sees the links you forge together, and nothing new about your habits.', { name })}</p>

/** The chain towards the next mark: seven links first, then ten for what lies between two marks. */
function Chain({ o }: { o: Oath }) {
  const next = nextBond(o.links), n = next === null ? 10 : next === 7 ? 7 : 10, on = next === null ? 10 : next === 7 ? o.links : Math.floor(o.links / next * 10)
  return <div className="oathchain"><span className={'parts' + (o.cool ? ' cool' : '')} aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} className={i < on ? 'on' : ''} />)}</span><p><b>{tr('{n} day together|{n} days together', { n: o.links })}</b></p>{next !== null && <small>{tr('At {n} days a new sign stands beside both your names.', { n: next })}</small>}</div>
}
/** On a friend's page. */
export function OathPart({ s, p }: { s: State; p: Friend }) {
  const b = useBonds(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [sure, setSure] = useState(false), o = b.oaths.find(x => x.name === p.name); if (!b.on) return null
  const act = async (f: () => Promise<unknown>, says?: string) => { setBusy(true); setErr(''); try { await f(); if (says) toast(says); setSure(false) } catch (e) { setErr((e as Error).message) } setBusy(false) }
  const asks = b.asking.includes(p.name), asked = b.asked.includes(p.name), ask = () => act(() => swear(() => askOath(p.name)))
  return <section className="oathpart"><h3><Joined at={bondOf(s.game) || '7'} size={26} /><span>{tr('Shared oath')}</span><Explain /></h3>
    {o && !o.ended ? <><Chain o={o} />{o.cool ? <p role="status">{tr('The chain has cooled. It glows again on the next day you both keep a habit.')}</p> : forgedToday(o, today()) && <p role="status">{tr("Today's link is forged.")}</p>}
      {sure ? <div className="prow stack"><button className="btn full danger" disabled={busy} onClick={() => act(() => endOath(p.name), tr('The oath is over'))}>{tr('End it for both')}</button><button className="btn full" onClick={() => setSure(false)}>{tr('Keep it')}</button></div> : <button className="link" onClick={() => setSure(true)}>{tr('End the oath')}</button>}</>
      : asks ? <><p>{tr('{name} wants to share an oath with you.', { name: p.name })}</p><Seen s={s} name={p.name} /><div className="row"><button className="btn solid" disabled={busy} onClick={() => act(() => swear(() => answerOath(p.name, true)), tr('The first link waits for you both'))}><Link2 size={18} />{tr('Swear it')}</button><button className="btn" disabled={busy} onClick={() => act(() => answerOath(p.name, false))}>{tr('Not now')}</button></div></>
      : asked ? <><p>{tr('Asked. Waiting for an answer.')}</p><button className="link" disabled={busy} onClick={() => act(() => endOath(p.name))}>{tr('Take back')}</button></>
      : <>{o && <p>{tr('Your last oath held {n} day.|Your last oath held {n} days.', { n: o.links })}</p>}<Seen s={s} name={p.name} /><button className="btn full" disabled={busy} onClick={ask}><Link2 size={18} />{o ? tr('Swear again') : tr('Ask for a shared oath')}</button></>}
    {err && <p className="callout" role="alert">{err}</p>}
  </section>
}
/** Opens the offer below as soon as nothing else speaks. */
export const offerOath = (name: string, open: (name: string) => void) => { askTurn('oath', () => open(name), 300) }
/** Right after two became friends. */
export function OathOffer({ s, name, onClose }: { s: State; name: string; onClose: () => void }) {
  const b = useBonds(), [busy, setBusy] = useState(false), [err, setErr] = useState(''), asks = b.asking.includes(name)
  const go = async () => { setBusy(true); setErr(''); try { const r = await swear(() => askOath(name)); toast(r === 'sworn' ? tr('The first link waits for you both') : tr('{name} has been asked', { name })); onClose() } catch (e) { setErr((e as Error).message); setBusy(false) } }
  if (!b.on) return null
  return <Sheet title={tr('You and {name} are friends now', { name })} onClose={onClose} foot={<div className="prow stack"><button className="btn solid full" disabled={busy} onClick={go}><Link2 size={18} />{asks ? tr('Swear it') : tr('Ask for a shared oath')}</button><button className="btn full" onClick={onClose}>{tr('Not now')}</button></div>}>
    <div className="oathoffer"><Joined at="100" size={84} /><p>{tr('Do you want to share an oath? For each day you both keep a habit, your chain gets a link.')}</p></div><Seen s={s} name={name} />{err && <p className="callout" role="alert">{err}</p>}
  </Sheet>
}
/** Writes down a mark that a chain has reached. */
export function OathKeeper() {
  const b = useBonds(), most = Math.max(0, ...b.oaths.map(o => o.links))
  useEffect(() => {
    const got = most ? settleBond(get().game, most, Date.now()) : null; if (!got) return
    set(x => { const r = settleBond(x.game, most, Date.now()); return r ? { ...x, game: r.g } : x }); const o = b.oaths.find(x => x.links >= got.mark)
    news({ art: 'layer-spirit', name: tr('{n} day together|{n} days together', { n: got.mark }), says: tr('You and {name}: a new sign stands beside your names.', { name: o?.name ?? '' }) })
  }, [most])
  return null
}
