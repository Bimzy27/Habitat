import type { State } from '../lib/types'
import type { Go, Tab } from '../App'
import { today } from '../lib/dates'
import { isCalm } from '../lib/extras'
import { anyDay, isDone, isDue, isSkipped, wanted } from '../lib/streaks'
import { tr } from '../lib/words'
import { Safe } from '../game/ui/bits'
import { BossBar, dayBoss, useRaised, useShare } from '../game/ui/DayBoss'
import { NextCard } from '../game/ui/Next'
import { Stage } from '../game/ui/Stage'
import { useToday } from '../game/ui/useGame'
import { HabitRow } from './HabitRow'
import { HabitIcon } from './ui'

/** The habits of today, short, beside any page but Today. */
function Habits({ s, go }: { s: State; go: Go }) {
  const t = today(), { deeds } = useToday(s), boss = dayBoss(s, t), raised = useRaised(s, deeds, false), all = s.habits.filter(h => !h.archived), due = all.filter(h => wanted(s, h, t)), list = all.filter(h => due.includes(h) || isSkipped(s, h, t) && isDue(h, t) || anyDay(s, h, t)), done = due.filter(h => isDone(s, h, t)).length
  const gives = (id: string) => { const d = deeds.find(d => d.id === id); return d && { ...d, raised: raised[id], ...(boss && { foe: boss.name, of: boss.of }) } }
  return <section className="dockhabits" aria-label={tr("Today's habits")}>
    <h2><button onClick={() => go('home')}><HabitIcon name="tab-habits" size={26} />{tr("Today's habits")}</button>{due.length > 0 && <b>{tr('{n} of {max}', { n: done, max: due.length })}</b>}</h2>
    {list.length ? <ul className="habits">{list.map(h => <HabitRow key={h.id} s={s} h={h} d={t} go={go} gives={gives(h.id)} />)}</ul> : <p>{all.length ? tr('Nothing is planned for today.') : tr('Add your first habit to start a streak.')}</p>}
  </section>
}

/** On a wide window the fight and the habits of today stand beside every page, whichever side of the app is open. What the page itself shows already is left out: the fight on the front page of the game, the habits on Today. */
export function Dock({ s, at, game, go }: { s: State; at: Tab; game: boolean; go: Go }) {
  const { g, v, daily } = useToday(s, true), boss = dayBoss(s, today()), share = useShare(s)
  if (isCalm(s) && !game) return null
  return <aside className="dock">
    {at !== 'hero' && <Safe quiet><div className="arena"><Stage s={s} camp onHero={() => go('stats', game ? undefined : 'home')} />{boss && <BossBar boss={boss} share={share} onClick={() => go('hero')} />}</div></Safe>}
    {at !== 'hero' && <Safe quiet><div className="game"><NextCard s={s} g={g} v={v} daily={daily} go={go} /></div></Safe>}
    {at === 'hero' && boss && <Safe quiet><BossBar boss={boss} share={share} onClick={() => go('home')} /></Safe>}
    {at !== 'home' && <Safe quiet><Habits s={s} go={go} /></Safe>}
  </aside>
}
