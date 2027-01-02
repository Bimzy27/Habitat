import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Globe, Lock, Search } from 'lucide-react'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { applyTo, decide, findClans, listClan, reportClan, unapply, useClans, whoAsks } from '../../lib/clans'
import { useWar } from '../../lib/war'
import { openUrl, RULES } from '../../lib/links'
import { useBoard } from '../../lib/ranks'
import type { Player } from '../rules/standing'
import { Ask, Gives } from '../../components/Hint'
import { Field, HabitIcon, Sheet, toast } from '../../components/ui'
import { CLAN, type Clan, type Listed } from '../rules/clan'
import { saysFlag } from '../rules/banner'
import { monday } from '../rules/rivals'
import { SIDES } from '../rules/races'
import { Bar, Chest, ItemIcon, PixelButton } from './bits'
import { Crest, Nameplate } from './Nameplate'
import { Profile } from './Ranks'
import { num, tr, tx } from '../../lib/words'
import { sfx } from '../../lib/sound'
import { Banderole, RankPlate, trimOf } from './War'

export const people = (n: number) => tr('{n} member|{n} members', { n })
export const why = (e: unknown) => toast((e as Error).message)
/** One thing at a time: whether it is still going on, and what went wrong. */
export function useDoing() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  return { busy, err, setErr, run: async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f(); return true } catch (e) { setErr((e as Error).message); return false } finally { setBusy(false) } } }
}
export const Bad = ({ err }: { err: string }) => err ? <p className="callout" role="alert">{err}</p> : null

// ---- private or public
/** Who can find the clan. A new clan is private until its leader chooses otherwise. */
export function Openness({ open, onPick }: { open: boolean; onPick: (open: boolean) => void }) {
  return <><div className="game opennesses" role="radiogroup" aria-label={tr('Who can find the clan')}>{([[false, tr('Private@clan'), tr('People join with your link, code or invitation')], [true, tr('Public@clan'), tr('Anyone can find it and ask to join, and you decide')]] as const).map(([v, n, says]) => <button key={n} type="button" role="radio" aria-checked={open === v} onClick={() => onPick(v)}>{v ? <Globe size={26} aria-hidden /> : <Lock size={26} aria-hidden />}<span><b>{n}</b><small>{says}</small></span></button>)}</div>
    {open && <p className="note">{tx('Everyone who is signed in sees its name, banner, size and battles. Names have to follow the {rules}.', { rules: <button key="rules" type="button" className="link" onClick={() => openUrl(RULES)}>{tr('player rules')}</button> })}</p>}</>
}
export function Opening({ clan, onClose }: { clan: Clan; onClose: () => void }) {
  const [open, setOpen] = useState(clan.listed), { busy, err, run } = useDoing()
  return <Sheet title={tr('Private or public')} onClose={onClose} foot={<button className="btn solid full" disabled={busy || open === clan.listed} onClick={async () => { if (await run(() => listClan(clan.id, open))) { sfx('equip'); toast(open ? tr('Everyone can find your clan now') : tr('Your clan is private now')); onClose() } }}>{busy ? tr('One moment…') : tr('Save')}</button>}><Openness open={open} onPick={setOpen} /><Bad err={err} /></Sheet>
}

// ---- finding one
/** The list of public clans, and one of them to look at before asking. */
export function Finder({ onClose, onIn }: { onClose: () => void; onIn: () => void }) {
  const [words, setWords] = useState(''), [list, setList] = useState<Listed[] | null>(null), [at, setAt] = useState<Listed | null>(null), [told, setTold] = useState(false), { busy, err, setErr, run } = useDoing(), [bad, setBad] = useState(''), turn = useRef(0), full = useClans().mine.length >= CLAN.each
  const load = async (w: string) => { const n = ++turn.current; try { const l = await findClans(w.trim()); if (n === turn.current) { setList(l); setBad('') } } catch (e) { if (n === turn.current) setBad((e as Error).message) } }
  useEffect(() => { const h = setTimeout(() => load(words), words ? 350 : 0); return () => { clearTimeout(h); turn.current++ } }, [words])
  const back = () => { setAt(null); setErr(''); setTold(false); load(words) }
  const apply = async () => { let how = ''; if (!await run(async () => { how = await applyTo(at!.id) })) return; if (how === 'in') { sfx('found-3'); toast(tr('Welcome to {name}', { name: at!.name })); onIn() } else { sfx('tick'); setAt({ ...at!, asked: true }) } }
  if (at) return <Sheet title={at.name} onClose={back} foot={at.in ? undefined : at.asked ? <button className="btn full" disabled={busy} onClick={async () => { if (await run(() => unapply(at.id))) setAt({ ...at, asked: false }) }}>{busy ? tr('One moment…') : tr('Take it back')}</button> : <button className="btn solid full" disabled={busy || full || at.members >= CLAN.members} onClick={apply}>{busy ? tr('One moment…') : tr('Ask to join')}</button>}>
    <div className={`game clancard ${at.side}`}><Banderole b={at.banner} side={at.side} trim={trimOf(at)} size={130} label={saysFlag(at.banner, at.side)} /><div><RankPlate c={at} /><p><Crest side={at.side} size={20} /> {SIDES[at.side].name}</p><p>{tr('{n} of {all} members', { n: num(at.members), all: num(CLAN.members) })}</p><p>{tr('{n} active this week', { n: num(at.lively) })}</p>{at.battles > 0 && <p>{tr('{n} battle fought|{n} battles fought', { n: at.battles })}</p>}</div></div>
    {at.asked ? <p className="callout" role="status">{tr('You asked to join. The leader decides, and you hear about it here.')}</p> : at.in ? <p className="note">{tr('You are in this clan now')}</p> : full ? <p className="callout" role="status">{tr('You are in five clans, and more are not possible. Leave one first.')}</p> : at.members >= CLAN.members ? <p className="callout" role="status">{tr('This clan is full.')}</p>
      : <p className="note">{tr('The leader sees your name, hero, power and streaks. Once you are in, every member sees them, and how many habits you kept each day. Nobody sees which habits you have.')}</p>}
    <Bad err={err} />
    {!at.in && <button className="link" disabled={told} onClick={() => reportClan(at.id).then(() => setTold(true), why)}>{told ? tr('Reported. You will not see this clan on the list again.') : tr('Report this name')}</button>}
  </Sheet>
  return <Sheet title={tr('Find a clan')} onClose={onClose}>
    <form className="form" role="search" onSubmit={(e: FormEvent) => { e.preventDefault(); load(words) }}><Field label={tr('Search by name')}><input type="search" enterKeyHint="search" value={words} maxLength={24} autoCorrect="off" autoComplete="off" spellCheck={false} onChange={e => setWords(e.target.value)} /></Field></form>
    {bad ? <div className="callout" role="alert"><p>{bad}</p><button className="link" onClick={() => load(words)}>{tr('Try again')}</button></div> : !list ? <p role="status">{tr('One moment…')}</p>
      : !list.length ? <div className="nofind" role="status"><Search size={34} aria-hidden /><p>{words.trim() ? tr('No public clan has that in its name. A private one needs a code.') : tr('No public clan has room right now. Start one and open it to everyone.')}</p></div>
        : <ul className="game found-clans">{list.map(c => <li key={c.id}><button className={`clanrow ${c.side}`} onClick={() => { setErr(''); setAt(c) }}><Banderole b={c.banner} side={c.side} trim={trimOf(c)} size={44} /><span className="who3"><strong>{c.name}</strong><small>{people(c.members)}</small></span><span className="score"><RankPlate c={c} />{(c.in || c.asked || c.members >= CLAN.members) && <em>{c.in ? tr('Your clan') : c.asked ? tr('Asked') : tr('Full@clan')}</em>}</span></button></li>)}</ul>}
  </Sheet>
}
/** The clans the player waits for. */
export function Waits() {
  const l = useClans().asked; if (!l.length) return null
  return <section><h2><ItemIcon id="rival-scroll" size={28} />{tr('You asked to join')}</h2><ul className="rows calls">{l.map(x => <li key={x.id}><Banderole b={x.banner} side={x.side} trim={trimOf(x)} size={40} /><div className="wide"><b>{x.name}</b><small>{tr('The leader decides')}</small></div><PixelButton label={`${tr('Take it back')}, ${x.name}`} onClick={() => unapply(x.id).catch(why)}>{tr('Take it back')}</PixelButton></li>)}</ul></section>
}
/** Who wants to join, for the leader. A tap on somebody shows their profile, where they can be reported. */
export function WantIn({ s, clan }: { s: State; clan: Clan }) {
  const [list, setList] = useState<Player[] | null>(null), [open, setOpen] = useState<Player | null>(null), { busy, err, run } = useDoing(), hidden = useBoard().hidden
  useEffect(() => { let over = false; if (clan.asks) whoAsks(clan.id).then(l => { if (!over) setList(l) }, () => {}); else setList(null); return () => { over = true } }, [clan.id, clan.asks])
  const answer = async (p: Player, yes: boolean) => { if (await run(() => decide(clan.id, p.name, yes))) { setList(l => l && l.filter(x => x.name !== p.name)); if (yes) { sfx('found-3'); toast(tr('{name} is in your clan now', { name: p.name })) } } }
  const shown = (list ?? []).filter(p => !hidden.includes(p.name)); if (!shown.length && !err) return null
  return <section className="wantin"><h2><ItemIcon id="layer-invite" size={28} />{tr('Want to join')}</h2><ul>{shown.map(p => <li key={p.name}><Nameplate p={{ ...p, place: null }} onClick={() => setOpen(p)} /><div className="prow"><PixelButton main disabled={busy} label={tr('Accept {name}', { name: p.name })} onClick={() => answer(p, true)}>{tr('Accept')}</PixelButton><PixelButton disabled={busy} label={tr('Decline {name}', { name: p.name })} onClick={() => answer(p, false)}>{tr('No thanks')}</PixelButton></div></li>)}</ul><Bad err={err} />
    {open && <Profile s={s} p={open} onClose={() => setOpen(null)} />}</section>
}

// ---- the goal of the week
/** What the members reach together: a sum, never who did how much. */
export function Together({ s, clan }: { s: State; clan: Clan }) {
  const week = monday(today()), g = clan.goals.find(x => x.week === week) ?? { week, done: 0, need: CLAN.goal.each * CLAN.goal.least, got: false }, done = Math.min(g.done, g.need)
  return <section className={'together' + (g.got ? ' got' : '')}>
    <Chest grade="raid" size={58} />
    <div><h3><span>{tr('Clan goal')}</span><Ask say={tr('How the clan goal works')} title={tr('Clan goal')} what={tr('A chest your clan earns together every week')} tip={<Gives list={[{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Finish your habits'), small: tr('each full day of a member counts, up to {n} a week for each', { n: num(CLAN.goal.most) }) }, { art: <ItemIcon id="layer-clans" size={46} />, big: tr('Fill the bar together'), small: tr('before Sunday is over') }, { art: <Chest grade="raid" size={48} />, big: tr('Get a chest of gold and goods'), small: tr('everyone who had a full day gets one, once a week, however many clans you are in') }]} />} /></h3>
      <Bar kind="wave" value={g.got ? g.need : done} max={g.need} label={tr('{done} of {all} full days together', { done: num(done), all: num(g.need) })} />
      <small role="status">{g.got ? tr('Reached! Everyone who helped gets a chest.') : tr('{done} of {all} full days together', { done: num(done), all: num(g.need) })}</small></div>
    {!g.got && s.profile.showWeek === false ? <p>{tr('Your days do not count while your week is hidden. You can show it again under Friends.')}</p> : !g.got && clan.members < 2 && <p>{tr('It takes at least two of you, so bring a friend.')}</p>}
  </section>
}
/** Which of the player's clans they fight for. */
export const useFightsFor = () => useWar().front?.march?.clan ?? null
