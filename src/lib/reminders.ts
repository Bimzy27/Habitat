import { LocalNotifications } from '@capacitor/local-notifications'
import type { State } from './types'
import { addDays, midnight, today } from './dates'
import { isPhone } from './native'
import { isDone, isDue, isGuarded } from './streaks'
import { tr } from './words'

export const allowReminders = async () => !isPhone || (await LocalNotifications.requestPermissions()).display === 'granted'

let last = ''
/** Books the next seven days one by one, leaving out days already done and days of a streak pause. */
export async function scheduleReminders(s: State) {
  if (!isPhone) return
  const now = Date.now(), list = s.habits.filter(h => !h.archived && h.reminder).flatMap((h, i) =>
    Array.from({ length: 7 }, (_, n) => {
      const d = addDays(today(), n), [hh, mm] = h.reminder!.split(':').map(Number), at = midnight(d)
      at.setHours(hh, mm)
      return { id: (i + 1) * 100 + n, title: h.name, body: tr('Time for your habit'), at, due: isDue(h, d) && +at > now && !isGuarded(s, d) && !(n === 0 && isDone(s, h, d)) }
    }).filter(x => x.due)).sort((a, b) => +a.at - +b.at).slice(0, 60) // an iPhone keeps 64 at most, and drops the rest without a word
  const sig = JSON.stringify(list)
  if (sig === last) return
  last = sig
  const { notifications } = await LocalNotifications.getPending()
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) })
  if (!list.length || (await LocalNotifications.checkPermissions()).display !== 'granted') return
  await LocalNotifications.schedule({ notifications: list.map(({ id, title, body, at }) => ({ id, title, body, schedule: { at, allowWhileIdle: true } })) })
}
