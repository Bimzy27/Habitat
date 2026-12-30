import { useEffect, useState } from 'react'
import type { State } from './types'
import { today } from './dates'
import { isAndroid, isIOS } from './native'
import { get } from './store'
import { rpc, useAccount } from './cloud'
import { VERSION } from './update'
import { dayLine } from '../game/rules/dayline'

/**
 * Analytics: one line of numbers a day for signed-in players (game/rules/dayline.ts), so the pace of the game can be judged. It says how many habits
 * were planned and kept and how far the hero got. Never which habits, and no food, weight or email. The switch is under Account in Settings, and the
 * server keeps the choice, so it holds on every device. Never in the test lab, which has no account.
 */
const EVERY = 10 * 60_000
let sent = '', sentAt = 0
/** Sends today's line when it changed, at most every ten minutes. Trouble is left for the next time. */
export function useDayLine(s: State) {
  const user = useAccount().user?.id
  useEffect(() => {
    if (!user || !s.game.race) return
    const h = setTimeout(async () => {
      const l = dayLine(get(), today(), Date.now(), VERSION, isAndroid ? 'android' : isIOS ? 'ios' : 'web'), now = `${user} ${JSON.stringify(l)}`; if (!l || now === sent) return
      sentAt = Date.now(); try { await rpc('log_days', { days: [l] }); sent = now } catch { /* the next change tries again */ }
    }, Math.max(8000, sentAt + EVERY - Date.now()))
    return () => clearTimeout(h)
  }, [s, user])
}
/** Whether this account takes part, or null until the server has said so. */
export function useSharing(): [boolean | null, (on: boolean) => Promise<void>] {
  const user = useAccount().user?.id, [on, setOn] = useState<boolean | null>(null)
  useEffect(() => { let here = true; setOn(null); if (user) rpc('share_days', {}).then(x => { if (here && typeof x === 'boolean') setOn(x) }, () => {}); return () => { here = false } }, [user])
  return [on, async wanted => { const x = await rpc('share_days', { wanted }); sent = ''; if (typeof x === 'boolean') setOn(x) }]
}
