import { useEffect, useState } from 'react'
import type { State } from '../lib/types'
import { cloudReady, useAccount } from '../lib/cloud'
import { isCalm } from '../lib/extras'
import { LAB, labelled } from '../lib/lab'
import { secureNow, type Asked } from '../lib/secure'
import { today } from '../lib/dates'
import { askTurn } from '../lib/turn'
import { tr } from '../lib/words'
import { HabitIcon, Sheet } from '../components/ui'
import { useToday } from '../game/ui/useGame'
import { Portrait } from '../game/ui/bits'
import { lookOf } from '../game/rules/wardrobe'
import { SignIn } from './Account'

const KEY = labelled('streakbound-secure')
const read = (): Asked[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }

/** Without an account the hero lives on this device alone. Said once there is something to lose, twice at most, and never over something else that is open. */
export function Secure({ s }: { s: State }) {
  const user = useAccount().user, [open, setOpen] = useState<'ask' | 'in' | null>(null), due = cloudReady && !LAB && !user && !!s.game.race && secureNow(s, today(), read())
  useEffect(() => {
    if (!due || open) return
    // It waits for a quiet moment: nothing open, the cheering over, and chests and another offer first.
    return askTurn('secure', () => { try { localStorage.setItem(KEY, JSON.stringify([...read(), { d: today(), by: secureNow(s, today(), read()) }])) } catch { return } setOpen('ask') }, () => document.querySelector('.offer-card') ? 60_000 : document.querySelector('.dailychest, .acts .pbtn') ? 20_000 : 1500, '.fx, .toast')
  }, [due, open])
  if (user || !open) return null
  if (open === 'in') return <SignIn onClose={() => setOpen(null)} />
  return <Ask s={s} onYes={() => setOpen('in')} onNo={() => setOpen(null)} />
}
function Ask({ s, onYes, onNo }: { s: State; onYes: () => void; onNo: () => void }) {
  const { g, v } = useToday(s), calm = isCalm(s)
  return <Sheet title={calm ? tr('Keep your streaks safe') : tr('Keep your hero safe')} onClose={onNo} foot={<div className="two"><button className="btn" onClick={onNo}>{tr('Later')}</button><button className="btn solid" onClick={onYes}>{tr('Sign in or create account')}</button></div>}>
    <div className="secure">{calm ? <HabitIcon name="tab-today" size={96} /> : <Portrait className="big-hero" worn={lookOf(g)} race={g.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} />}
      <p>{tr('Everything is only on this device. With an account it comes back on a new phone, or if this one is lost.')}</p></div></Sheet>
}
