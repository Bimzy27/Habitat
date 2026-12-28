import { LAB } from './lib/lab' // first, because it may move the clock
import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import '@fontsource-variable/gabarito'
import '@fontsource-variable/figtree'
import '@fontsource/lilita-one/latin-400.css'
import './styles.css'
import './bound.css'
import './game/ui/game.css'
import './game/ui/ranks.css'
import { load } from './lib/store'
import { startCloud } from './lib/cloud'
import { App } from './App'

const Lab = LAB ? lazy(() => import('./game/ui/Lab')) : null
const root = createRoot(document.getElementById('root')!)
load().then(() => { startCloud(); root.render(<><App />{Lab && <Suspense><Lab /></Suspense>}</>) }).catch(() =>
  root.render(<main className="welcome"><h1>Streakbound could not open its storage</h1><p>Private browsing windows and full disks can cause this. Your data has not been changed. Close this and open it again, or try a normal window.</p></main>))
if (!Capacitor.isNativePlatform() && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
