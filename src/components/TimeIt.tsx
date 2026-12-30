import { useEffect, useState } from 'react'
import { askToRing, ringsOnTime } from '../lib/reminders'
import { Num } from './ui'
import { num, tr } from '../lib/words'

/** In the editor: how long a timed habit takes. */
export function TimeIt({ minutes, onChange }: { minutes: number; onChange: (n: number) => void }) {
  const [late, setLate] = useState(false)
  useEffect(() => { const look = () => { if (!document.hidden) ringsOnTime().then(ok => setLate(!ok)).catch(() => {}) }; look(); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [])
  return <>
    <div className="amount"><Num label={tr('Minutes on the timer')} value={minutes} min={1} max={600} step={1} onChange={n => onChange(Math.round(n ?? 1) || 1)} /><span>{tr('minutes')}</span></div>
    <div className="chips">{[15, 30, 45, 60].filter(n => n !== minutes).map(n => <button type="button" key={n} onClick={() => onChange(n)}>{tr('{n} min', { n: num(n) })}</button>)}</div>
    {late && <div className="callout"><p>{tr('Android may ring late unless you allow alarms.')}</p><button type="button" className="btn small" onClick={() => askToRing().then(r => setLate(r.exact_alarm !== 'granted')).catch(() => {})}>{tr('Allow it')}</button></div>}
  </>
}
