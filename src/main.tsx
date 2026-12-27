import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import '@fontsource-variable/gabarito'
import '@fontsource-variable/figtree'
import '@fontsource/lilita-one/latin-400.css'
import './styles.css'
import './game/ui/game.css'
import { load } from './lib/store'
import { startCloud } from './lib/cloud'
import { App } from './App'

const root = createRoot(document.getElementById('root')!)
load().then(() => { startCloud(); root.render(<App />) }).catch(() =>
  root.render(<main className="welcome"><h1>Streakblade could not open its storage</h1><p>Private browsing windows and full disks can cause this. Your data has not been changed. Close this and open it again, or try a normal window.</p></main>))
if (!Capacitor.isNativePlatform() && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')

for (const n of ['error', 'unhandledrejection']) addEventListener(n, e => console.log('DIAG ' + n + ' ' + ((e as ErrorEvent).message ?? '') + ' ' + String(((e as ErrorEvent).error ?? (e as PromiseRejectionEvent).reason)?.stack).slice(0, 500)))
console.log('DIAG ua ' + navigator.userAgent)
