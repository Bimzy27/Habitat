import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { State } from '../../lib/types'
import type { Go, Tab } from '../../App'
import { fmt, today } from '../../lib/dates'
import { weekLevel } from '../rules/weeklevel'
import { LAB } from '../../lib/lab'
import { cloudReady } from '../../lib/cloud'
import { loadBoard, sendNow, useAccount, useBoard } from '../../lib/ranks'
import { get } from '../../lib/store'
import { HabitIcon } from '../../components/ui'
import { bookOf } from '../rules/book'
import { isOpen } from '../rules/chapters'
import { bornAs, raceOf } from '../rules/races'
import { renownOf, standing, type Player } from '../rules/standing'
import { spent } from '../rules/talents'
import { TRADE } from '../rules/trades'
import type { Game, View } from '../rules/types'
import { Kin, Reshape } from './Allegiance'
import { turn } from '../rules/game'
import { play } from './useGame'
import { Bar, ItemIcon, PixelButton, Rank, RealmArt } from './bits'
import { days, Nameplate } from './Nameplate'
import { NamePicker, Poster, Profile } from './Ranks'
import { ShareHero } from './Share'
import { Level } from './Signs'
import { num, pct, tr } from '../../lib/words'
import './me.css'

type Props = { s: State; g: Game; v: View; go: Go }
/** Who he is right now, in the shape the leaderboard shows. Place and name come from there, the rest is read here, so it is never a minute old. named: has a name there. called: has one at all, there or only here. */
export function useMe(s: State, v: View): { p: Player; named: boolean; called: boolean; known: boolean } {
  const b = useBoard(), was = useMemo(() => standing(s, today(), Date.now()), [s]), me = b.me
  return { named: !!me, called: !!(me || s.game.name), known: b.at !== null, p: { ...was, level: v.level, power: v.power, wave: v.wave, name: me?.name ?? s.game.name ?? tr('Your hero'), side: raceOf(s.game.race).side, renown: renownOf(v.power, was.streak), place: me?.listed === false ? null : me?.place ?? null, joined: me?.joined ?? '', me: true, listed: me?.listed } }
}
/** What others see of him: the hero between his banners, as on his profile, and his nameplate, as on the leaderboard. */
export function Card({ s, v, go }: Props) {
  const user = useAccount().user?.id, { p, named, called, known } = useMe(s, v), [open, setOpen] = useState(false), [naming, setNaming] = useState(false)
  // His place among everyone, whatever the leaderboard was last ordered by.
  useEffect(() => { if (user && !LAB) loadBoard(user, { sort: 'renown', side: null }) }, [user])
  return <section className={'ranks profile seen ' + p.side}>
    <h2><HabitIcon name="tab-ranks" size={28} />{tr('What other players see')}</h2>
    <Poster s={s} p={p} />
    <Nameplate p={p} onClick={named ? () => setOpen(true) : undefined} />
    <ShareHero p={p} named={called} realm={v.realm}>
      <Kin as={s.game.as ?? bornAs(s.game.race)} onAs={as => play(g => turn(g, as))} />
      {/* The leaderboard hears of it at once. If that fails, it goes along the next time his numbers are sent. */}
      <Reshape s={s} className="pbtn" full onDone={() => { if (user && named && !LAB) sendNow(user, standing(get(), today(), Date.now())).catch(() => {}) }} />
    </ShareHero>
    {named ? p.listed === false && <p className="callout">{tr('You are hidden, so nobody sees you on the board. Turn it back on in your profile.')}</p>
      : cloudReady && !LAB && (!user || known) && <div className="unnamed"><p>{called ? tr('Only you see your name until you join the leaderboard.') : tr('Choose a name to join. Until you do, nobody can see you.')}</p><div className="prow">{!user && <PixelButton onClick={() => setNaming(true)}>{called ? tr('Change name') : tr('Choose your name')}</PixelButton>}<PixelButton main onClick={() => user ? setNaming(true) : go('ranks')}>{user ? tr('Choose your name') : tr('Take your place')}</PixelButton></div></div>}
    {open && named && <Profile s={s} p={p} onClose={() => setOpen(false)} />}
    {naming && <NamePicker s={s} onClose={() => setNaming(false)} />}
  </section>
}

type Fact = { id: string; art: ReactNode; name: string; value: string; to: Tab }
/** Pages of the Book of Deeds that say how far he is, and where each of them is at home. */
const FROM: [string, Tab][] = [['bosses', 'journey'], ['items', 'gear'], ['spells', 'spells'], ['relics', 'relics'], ['pets', 'pets'], ['foes', 'hunt'], ['march', 'march'], ['rivals', 'rivals'], ['weekly', 'weekly']]
/** How far he has come, one line for each thing that grows. A tap leads to its page. What is still locked is left out. */
export function Progress({ s, g, v, go, tip }: Props & { tip: ReactNode }) {
  const { p } = useMe(s, v), book = bookOf(g, v), item = (id: string) => <ItemIcon id={id} size={34} />, token = (id: string) => <HabitIcon name={id} size={34} />
  const facts: Fact[] = [
    { id: 'wave', art: <span className="porthole"><RealmArt i={v.realm} /></span>, name: tr('Highest wave'), value: num(v.best), to: 'journey' },
    { id: 'full', art: token('tab-habits'), name: tr('Full days'), value: num(Math.floor(v.full)), to: 'calendar' },
    { id: 'streak', art: token('tab-today'), name: tr('Best streak'), value: days(p.best), to: 'calendar' },
    { id: 'talents', art: item('tal-star'), name: tr('Talents'), value: num(spent(g)), to: 'talents' },
    ...FROM.filter(([, to]) => isOpen(g, to)).flatMap(([id, to]) => { const x = book.sections.find(x => x.id === id); return x ? [{ id, art: item(x.icon), name: x.name, value: `${num(x.n)}/${num(x.pages.length)}`, to }] : [] }),
    ...v.trades.filter(t => t.open).map(t => ({ id: t.id, art: item(`tool-${t.id}`), name: TRADE[t.id].name, value: num(t.level), to: 'trades' as const })),
    ...(isOpen(g, 'feathers') ? [{ id: 'climb', art: item('ascension'), name: tr('Ascension'), value: num(g.climb), to: 'feathers' as const }] : []),
    ...(isOpen(g, 'weekly') ? [{ id: 'weeklevel', art: item('sign-level'), name: tr('Weekly level'), value: num(weekLevel(g)), to: 'weekly' as const }] : []),
    ...(v.artifact ? [{ id: 'artifact', art: item(`aw-${v.artifact.kind}-${v.artifact.form}`), name: tr('Artifact weapon'), value: tr('Level {n}', { n: v.artifact.level }), to: 'artifact' as const }] : []),
    { id: 'book', art: item('of-tome'), name: tr('Book of Deeds'), value: pct(Math.floor(book.n / book.of * 100) / 100), to: 'book' }
  ]
  return <section className="advance"><h2><HabitIcon name="star" size={28} />{tr('Your progress')}</h2>
    <div className="panel climb"><div className="xp"><Level n={v.level} size={54} /><div><Bar kind="wave" value={v.into} max={v.need} label={tr('Level progress')} /><small>{num(v.into)}/{num(v.need)} {tr('XP')}</small></div>{tip}</div><Rank worn={g.worn} title={g.title} /></div>
    <ul className="waymarks">{facts.map(f => <li key={f.id}><button onClick={() => go(f.to)}>{f.art}<span><small>{f.name}</small><b>{f.value}</b></span><ChevronRight size={18} /></button></li>)}</ul>
    {g.start && <p className="since">{tr('On the road since {date}', { date: fmt(g.start, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>}
  </section>
}
