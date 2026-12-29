import { useEffect } from 'react'
import type { State } from '../../lib/types'
import { REALM_MUSIC, scene } from '../../lib/sound'
import { useToday } from './useGame'

/** The music that goes with the game's screen: the place he fights in, the boss when there is one, and a quiet tune where the professions are. */
export function Music({ s, craft }: { s: State; craft: boolean }) {
  const { v } = useToday(s, true), track = craft ? 'craft' : v.boss ? 'boss' : REALM_MUSIC[v.realm] ?? 'wood'
  useEffect(() => scene('game', track), [track]); return null
}
