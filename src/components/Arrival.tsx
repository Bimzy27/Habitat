import { useEffect, useState } from 'react'
import { arrival } from '../lib/arrive'
import { importJson } from '../lib/store'
import { tr } from '../lib/words'
import { Sheet, toast } from './ui'

/** What came along from the website's old address (lib/arrive.ts): a word when it is in place, a question when there is a hero here already. */
export function Arrival() {
  const [ask, setAsk] = useState(arrival.ask)
  useEffect(() => { if (arrival.take) toast(tr('Your hero is here. Play at streakbound.com from now on.')) }, [])
  if (!ask) return null
  const bring = () => { try { importJson(JSON.stringify({ app: 'streakbound', state: ask })); toast(tr('Your hero is here. Play at streakbound.com from now on.')) } catch { toast(tr('That did not work. Try again.')) } setAsk(undefined) }
  return <Sheet title={tr('Bring this hero here?')} onClose={() => setAsk(undefined)} foot={<button className="btn solid full" onClick={() => setAsk(undefined)}>{tr('Keep what is here')}</button>}>
    <p>{tr('A hero from the old Streakbound website came along. It would replace the hero, habits and logs on this device.')}</p>
    <button className="btn full danger" onClick={bring}>{tr('Replace with the other hero')}</button></Sheet>
}
