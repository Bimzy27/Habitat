import { useEffect, useRef, useState } from 'react'
import { LAB } from '../lib/lab'
import { openUrl } from '../lib/links'
import { AppUpdate, isAndroid, isPhone } from '../lib/native'
import { flush } from '../lib/store'
import { checkForUpdate, PLAY, type Update } from '../lib/update'
import { canOffer, newerSite, offered } from '../lib/upgrade'
import { tr } from '../lib/words'
import { askTurn } from '../lib/turn'
import { Sheet, toast } from './ui'

/** How long a look at GitHub or the website is good for. Play is asked each time, because a download may have finished meanwhile. */
const GAP = PLAY ? 0 : 10 * 60_000, HOUR = 3600_000
let later = false // said no to the restart. The next time the app starts it is asked again, because the download is there already

/** Tells about a newer version when the app is opened or comes back (lib/upgrade.ts). quiet: the person came for something else, such as a photo from the widget. */
export function Upgrade({ quiet }: { quiet: boolean }) {
  const [apk, setApk] = useState<Update | null>(null), [ready, setReady] = useState<string | null>(null), hush = useRef(quiet); hush.current = quiet
  useEffect(() => {
    if (LAB || (isPhone && !isAndroid)) return
    let gone = false, busy = false, last = -Infinity
    /** Waits until nothing else is open, so it never lies over a report or a chest. */
    let off = () => {}; const turn = () => new Promise<void>(r => { off = askTurn('upgrade', r, 1500) }), calm = async () => { do await new Promise(r => setTimeout(r, 500)); while (!gone && hush.current); if (!gone) await turn(); return !gone }
    const look = async () => {
      if (gone || busy || document.hidden || performance.now() - last < GAP) return
      busy = true
      try {
        if (PLAY) {
          const { state } = await AppUpdate.check()
          if (state === 'ready') { if (!later && !gone) setReady('') }
          // Play's own card asks.
          else if (state === 'available' && canOffer() && await calm()) { offered(); await AppUpdate.start() }
        } else if (isAndroid) { const u = canOffer() ? await checkForUpdate() : null; if (u && await calm()) { offered(); setApk(u) } }
        else { const v = canOffer() ? await newerSite() : null; if (v && !gone) setReady(v) }
        last = performance.now()
      } catch { /* no connection, or a copy Play knows nothing of. The next time is another chance */ } finally { busy = false }
    }
    look(); document.addEventListener('visibilitychange', look)
    const h = isPhone ? undefined : setInterval(look, HOUR), l = PLAY ? AppUpdate.addListener('ready', () => { if (!gone) setReady('') }) : null
    return () => { gone = true; off(); document.removeEventListener('visibilitychange', look); clearInterval(h); l?.then(x => x.remove()).catch(() => {}) }
  }, [])
  const restart = async () => { await flush(); if (!PLAY) return location.reload(); AppUpdate.finish().catch(() => toast(tr('That did not work. Try again.'))) }
  if (apk) return <Sheet title={tr('A new version is here')} onClose={() => setApk(null)} foot={<div className="row"><button className="btn" onClick={() => setApk(null)}>{tr('Later')}</button><button className="btn solid" onClick={() => { openUrl(apk.url); setApk(null) }}>{tr('Download')}</button></div>}>
    <p><b>Streakbound {apk.version}</b></p><p>{tr('Open the file once it is downloaded to install it. Your hero and habits stay as they are.')}</p></Sheet>
  return ready === null ? null : <div className="update" role="status"><span>{PLAY ? tr('The update is downloaded.') : tr('Streakbound {v} is ready.', { v: ready })}</span><button className="btn small solid" onClick={restart}>{PLAY ? tr('Restart') : tr('Reload')}</button><button className="link" onClick={() => { if (PLAY) later = true; else offered(); setReady(null) }}>{tr('Later')}</button></div>
}
