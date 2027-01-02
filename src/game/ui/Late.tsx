import { useRef } from 'react'
import type { State } from '../../lib/types'
import { useToday } from './useGame'
import { tr } from '../../lib/words'

/** What ticking an earlier day has just brought, on the sheet where it was ticked: the stage is out of sight there. */
export function LateGain({ s }: { s: State }) {
  const { v } = useToday(s), was = useRef({ wave: v.wave, level: v.level, chests: v.rewards.length }), { wave, level, chests } = was.current
  const list = [v.wave > wave && tr('+{n} wave|+{n} waves', { n: v.wave - wave }), v.level > level && tr('Level {n}', { n: v.level }), v.rewards.length > chests && tr('{n} chest to open|{n} chests to open', { n: v.rewards.length })].filter(Boolean)
  return <p className="late-gain" role="status">{list.length > 0 && <b>{list.join(' · ')}</b>}</p>
}
