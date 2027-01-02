import { LocalNotifications } from '@capacitor/local-notifications'
import type { Habit, State } from './types'
import { addDays, midnight, today } from './dates'
import { battleCall, oneADay } from './battlecall'
import { calls } from './call'
import { isAndroid, isPhone } from './native'
import { anyDay, countIn, isDone, isGuarded, on, slipped, wanted } from './streaks'
import { isGoal, isTurn } from './rhythm'
import { ends, isRunning } from './timer'
import { tr } from './words'

let last = ''
export const allowReminders = async () => {
  if (!isPhone || (await LocalNotifications.checkPermissions()).display === 'granted') return true
  const ok = (await LocalNotifications.requestPermissions()).display === 'granted'; if (ok) last = ''; return ok
}
/** Whether Android rings on the minute. Without it a reminder or a timer can come many minutes late while the phone sleeps. */
export const ringsOnTime = async () => !isAndroid || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'
export const askToRing = () => LocalNotifications.changeExactNotificationSetting()

/** A goal for the month rings where its times would come if they were spread evenly, and on each day it cannot wait any longer. */
const rings = (s: State, h: Habit, d: string) => { const x = on(h, d).schedule; return wanted(s, h, d) || isGoal(x) && anyDay(s, h, d) && isTurn(x, countIn(s, h, d, x), d) }

/** Books the next seven days one by one, leaving out days already done, the rest of a week whose goal is reached and days of a streak pause or planned rest, and the end of every running timer. */
export async function scheduleReminders(s: State) {
  if (!isPhone) return
  const now = Date.now(), list = s.habits.filter(h => !h.archived && h.reminder).flatMap((h, i) =>
    Array.from({ length: 7 }, (_, n) => {
      const d = addDays(today(), n), [hh, mm] = h.reminder!.split(':').map(Number), at = midnight(d)
      at.setHours(hh, mm)
      return { id: (i + 1) * 100 + n, title: h.name, body: h.avoid ? tr('Did you hold out today?') : tr('Time for your habit'), at, due: rings(s, h, d) && +at > now && !isGuarded(s, d) && !(n === 0 && (isDone(s, h, d) || slipped(s, h, d) || isRunning(s, h.id))) }
    }).filter(x => x.due)).map(({ due: _, ...x }) => x)
  // To the second, or the same timer would look like another one each time.
  ends(s, now).forEach(({ h, at }, i) => { if (at > now) list.push({ id: 90_000 + i, title: h.name, body: tr('Time is up. Well done!'), at: new Date(Math.round(at / 1000) * 1000) }) })
  // Anything that is not about one habit counts as general, and of those one a day is enough. The battle comes once a week, so it goes before the evening.
  const general = oneADay([...battleCall(s, now), ...calls(s, now)]); list.sort((a, b) => +a.at - +b.at).splice(60 - general.length) // an iPhone keeps 64 at most, and drops the rest without a word
  list.push(...general)
  // Asking for an exact time without being allowed to would open Android's settings in the middle of something. The editor asks instead.
  const exact = list.length > 0 && await ringsOnTime().catch(() => false), sig = JSON.stringify([list, exact])
  if (sig === last) return
  last = sig
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) })
  if (!list.length || (await LocalNotifications.checkPermissions()).display !== 'granted') return
  await LocalNotifications.schedule({ notifications: list.map(({ id, title, body, at }) => ({ id, title, body, schedule: { at, allowWhileIdle: true }, isExactNotification: exact, foreground: id >= 90_000 })) })
}
