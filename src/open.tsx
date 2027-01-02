/** The app itself, loaded by main.tsx once the language is known. */
import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import '@fontsource-variable/gabarito'
import '@fontsource-variable/figtree'
import '@fontsource/lilita-one/latin-400.css'
import './styles.css'
import './bound.css'
import './habits.css'
import './screens/habit.css'
import './game/ui/game.css'
import './game/ui/ranks.css'
import './big.css'
import { flush, load, migrate, setBoth } from './lib/store'
import { arrival } from './lib/arrive'
import { Arrival } from './components/Arrival'
import { startCloud } from './lib/cloud'
import { App } from './App'
import { LAB } from './lib/lab'
import { tr } from './lib/words'
import { watch } from './lib/freezes'
import { listen } from './lib/sound'
import { fault } from './lib/faults'
import { arrowKeys, watchText } from './lib/access'

watch()
listen()
watchText()
arrowKeys()

const Lab = LAB ? lazy(() => import('./game/ui/Lab')) : null
const root = createRoot(document.getElementById('root')!)
load().then(async () => {
  if (arrival.take) { setBoth(migrate(arrival.take.s), arrival.take.m); await flush() } // before the account looks what is here
  if (arrival.lost) fault('arrive', arrival.lost)
  startCloud(); root.render(<><App /><Arrival />{Lab && <Suspense><Lab /></Suspense>}</>) }).catch(e => { fault('storage', e)
  root.render(<main className="welcome"><h1>{tr('Streakbound could not open its storage')}</h1><p>{tr('Private browsing windows and full disks can cause this. Your data has not been changed. Close this and open it again, or try a normal window.')}</p></main>) })
if (!Capacitor.isNativePlatform() && import.meta.env.PROD && 'serviceWorker' in navigator) {
  // On the very first visit all of it was fetched before the worker was there to keep it, so without a connection the next visit would stay empty. It is told what to keep.
  const first = !navigator.serviceWorker.controller
  navigator.serviceWorker.register('./sw.js').then(async () => {
    const w = first && (await navigator.serviceWorker.ready).active
    if (w) setTimeout(() => w.postMessage([...new Set([location.pathname, ...performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin) && n.includes('/assets/'))])]), 4000)
  }).catch(() => {})
} // search engines and some private windows refuse it, and all works without
