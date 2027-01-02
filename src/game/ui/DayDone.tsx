import type { ReactNode } from 'react'
import { HabitIcon } from '../../components/ui'
import { today } from '../../lib/dates'
import { pct, tr } from '../../lib/words'
import { brought } from '../rules/brought'
import { Chest, ItemIcon } from './bits'
import type { Today } from './useGame'
import './feel.css'

/** At the end of a full day, under its habits: what today brought, in one row. The hours of fighting stand in the bar above already. */
export function DayDone({ g, deeds }: Pick<Today, 'g' | 'deeds'>) {
  const b = brought(g, today()), xp = deeds.reduce((a, d) => a + (d.done ? d.xp : 0), 0)
  const list: [string, ReactNode, string][] = [['xp', <HabitIcon name="star" size={34} />, tr('+{n} XP', { n: xp })], ['chest', <Chest grade="chest" size={36} />, tr('+{p} of a chest', { p: pct(b.chest / 100) })]]
  if (b.keys) list.push(['key', <ItemIcon id="key" size={34} />, tr('{n} key|{n} keys', { n: b.keys })]); if (b.steps) list.push(['step', <ItemIcon id="way" size={34} />, tr('{n} step|{n} steps', { n: b.steps })])
  if (b.strikes) list.push(['strike', <ItemIcon id="tool-mine" size={34} />, tr('{n} strike|{n} strikes', { n: b.strikes })]); if (b.bait) list.push(['bait', <ItemIcon id="bait" size={34} />, tr('{n} bait', { n: b.bait })])
  return <div className="care daydone" role="status"><h2>{tr('Today brought')}</h2><ul>{list.slice(0, 6).map(([id, art, says]) => <li key={id}>{art}<b>{says}</b></li>)}</ul></div>
}
