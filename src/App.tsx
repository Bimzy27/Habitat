import { useEffect, useState } from 'react'
import { App as Native } from '@capacitor/app'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { setSaveErrorHandler, useStore } from './lib/store'
import { isAndroid } from './lib/native'
import { syncAll } from './lib/sync'
import { scheduleReminders } from './lib/reminders'
import { checkForUpdate, type Update } from './lib/update'
import { today } from './lib/dates'
import { Token } from './components/tokens'
import { closeTopSheet, toast, Toasts } from './components/ui'
import { Home } from './screens/Home'
import { Habits } from './screens/Habits'
import { Food } from './screens/Food'
import { Body } from './screens/Body'
import { openUrl, Settings } from './screens/Settings'
import { Welcome } from './screens/Welcome'
import { HeroScreen } from './game/ui/HeroScreen'
import { Herald, RanksScreen } from './game/ui/Ranks'
import { cloudReady } from './lib/cloud'
import { Safe } from './game/ui/bits'
import { Keeper } from './game/ui/useGame'
import { AccountPrompts } from './screens/Account'
import { HomeWidget, type Wish } from './widget/HomeWidget'

type Tab = 'home' | 'habits' | 'hero' | 'ranks' | 'food' | 'body' | 'settings'
/** given: a photo already taken or words already spoken, from the home screen widget. */
export type Given = { photo?: string; text?: string }
export type Go = (t: Tab, start?: string, given?: Given) => void
const TABS = [['home', 'Today', 'tab-today'], ['habits', 'Habits', 'tab-habits'], ['hero', 'Hero', 'tab-hero'], ['ranks', 'Ranks', 'tab-ranks'], ['food', 'Food', 'food'], ['body', 'Body', 'gym'], ['settings', 'Settings', 'tab-settings']] as const

export function App() {
  const s = useStore(), [at, setAt] = useState<{ tab: Tab; start?: string; given?: Given; n: number }>({ tab: 'home', n: 0 }), [up, setUp] = useState<Update | null>(null), [day, setDay] = useState(today())
  const go: Go = (tab, start, given) => { setAt(a => ({ tab, start, given, n: a.n + 1 })); requestAnimationFrame(() => { scrollTo(0, 0); if (start === 'ai') document.getElementById('ai')?.scrollIntoView() }) }
  const wish = (w: Wish) => { if (w.what === 'photo') go('food', 'photo', { photo: w.with || undefined }); else if (w.what === 'voice') go('food', 'voice', { text: w.with || undefined }); else if (w.what === 'workout') go('body', 'workout'); else go(w.what === 'food' ? 'food' : 'home') }
  useEffect(() => {
    setSaveErrorHandler(() => toast('This device would not save your last change. Free up some space and try again.'))
    const wake = () => { if (document.hidden) return; setDay(today()); syncAll() }
    wake(); document.addEventListener('visibilitychange', wake)
    const tick = setInterval(() => setDay(today()), 60_000)
    if (isAndroid) checkForUpdate().then(setUp).catch(() => {})
    return () => { document.removeEventListener('visibilitychange', wake); clearInterval(tick) }
  }, [])
  useEffect(() => {
    if (!isAndroid) return
    const l = Native.addListener('backButton', () => { if (closeTopSheet()) return; if (at.tab !== 'home') go('home'); else Native.exitApp() })
    return () => { l.then(x => x.remove()) }
  }, [at.tab])
  useEffect(() => { const h = setTimeout(() => scheduleReminders(s).catch(() => {}), 1500); return () => clearTimeout(h) }, [s, day])
  useEffect(() => { const r = document.documentElement; if (s.settings.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = s.settings.theme
    if (isAndroid) SystemBars.setStyle({ style: s.settings.theme === 'auto' ? SystemBarsStyle.Default : s.settings.theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}) }, [s.settings.theme])

  if (!s.onboarded) return <><Welcome s={s} /><AccountPrompts /><Toasts /></>
  const k = `${at.tab}${at.n}`
  return <div className="app" key={day}>
    <nav aria-label="Main"><img className="brand" src="./logo.png" alt="Streakblade" />{TABS.map(([id, label, g]) => <button key={id} className={`t-${id}${id === 'settings' ? ' only-wide' : ''}`} aria-current={at.tab === id ? 'page' : undefined} onClick={() => go(id)}><Token name={g} />{label}</button>)}</nav>
    <main>
      {up && <div className="update"><span>Streakblade {up.version} is ready.</span><button className="btn small solid" onClick={() => openUrl(up.url)}>Download</button><button className="link" onClick={() => setUp(null)}>Later</button></div>}
      {at.tab === 'home' && <Home s={s} go={go} />}
      {at.tab === 'habits' && <Habits s={s} />}
      {at.tab === 'hero' && <Safe><HeroScreen s={s} /></Safe>}
      {at.tab === 'ranks' && <Safe><RanksScreen s={s} /></Safe>}
      {at.tab === 'food' && <Food key={k} s={s} go={go} start={at.start} given={at.given} />}
      {at.tab === 'body' && <Body key={k} s={s} start={at.start} />}
      {at.tab === 'settings' && <Settings s={s} />}
    </main>
    <Safe><Keeper s={s} /></Safe>
    {cloudReady && <Safe><Herald s={s} /></Safe>}
    {isAndroid && <Safe><HomeWidget s={s} onWish={wish} /></Safe>}
    <AccountPrompts />
    <Toasts />
  </div>
}
