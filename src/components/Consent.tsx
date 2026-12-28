import { useEffect, useState } from 'react'
import { AppUsage, isAndroid } from '../lib/native'
import { openUrl, PRIVACY } from '../lib/links'
import { syncAll } from '../lib/sync'
import { Sheet } from './ui'
import { tr } from '../lib/words'

/** Asked before Android asks. Google Play wants people to read what is taken and where it goes, and to agree, before any of it is read. */
const READS = {
  apps: { title: tr('Read app usage?'), reads: tr('Streakbound reads how many minutes a day the apps you link to a habit were open, to show them with that habit and tick it for you. Android lets it see every app, but it only looks at the ones you picked.'), next: tr('Android opens next. Find Streakbound there and turn it on.') },
  health: { title: tr('Read health data?'), reads: tr('Streakbound reads your workouts with their distance and calories, your steps, active calories and weight. They tick your habits, fill your charts and strengthen your hero.'), next: tr('Health Connect asks next, and you choose what to share.') }
}
export function Consent({ what, onYes, onNo }: { what: keyof typeof READS; onYes: () => void; onNo: () => void }) {
  const t = READS[what]
  return <Sheet title={t.title} onClose={onNo} foot={<><button className="btn solid full" onClick={onYes}>{tr('Agree and continue')}</button><button className="btn full" onClick={onNo}>{tr('Not now')}</button></>}>
    <p>{t.reads}</p><p>{tr('This happens each time you open the app. It is kept on this device, and if you sign in, also in your account so your other devices can show it. It is never sold or used for ads.')}</p>
    <p className="note">{t.next} {tr('You can turn it off again in Android settings.')} <button className="link" onClick={() => openUrl(PRIVACY)}>{tr('Privacy policy')}</button></p></Sheet>
}
/** Whether Android lets Streakbound see how long apps were open. Looks again whenever the person comes back from Android's settings. */
export function useAppAccess() {
  const [access, setAccess] = useState(false)
  useEffect(() => {
    if (!isAndroid) return
    const check = () => { if (!document.hidden) AppUsage.hasAccess().then(r => { setAccess(r.granted); if (r.granted) syncAll() }).catch(() => {}) }
    check(); document.addEventListener('visibilitychange', check); return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return access
}
