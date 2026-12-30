import { SpeechRecognition as Native } from '@capacitor-community/speech-recognition'
import { isPhone } from './native'
import { locale, tr } from './words'
interface WebRec { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: (e: { error: string }) => void }
type W = { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec }
const Web = () => (window as unknown as W).SpeechRecognition ?? (window as unknown as W).webkitSpeechRecognition
export const canListen = () => isPhone || !!Web()

export async function listen(on: { text: (t: string) => void; end: () => void; error: (m: string) => void }): Promise<() => void> {
  if (isPhone) {
    if (!(await Native.available()).available) throw new Error(tr('This phone has no speech recognition service. You can type instead.'))
    if ((await Native.requestPermissions()).speechRecognition !== 'granted') throw new Error(tr('Streakbound needs microphone access to listen. You can allow it in the settings of your phone.'))
    await Native.removeAllListeners()
    await Native.addListener('partialResults', d => { if (d.matches?.[0]) on.text(d.matches[0]) })
    await Native.addListener('listeningState', d => { if (d.status === 'stopped') on.end() })
    Native.start({ partialResults: true, popup: false, maxResults: 1, language: locale ?? navigator.language }).then(r => { if (r?.matches?.[0]) on.text(r.matches[0]) }).catch(e => { on.error(String(e?.message ?? e)); on.end() })
    return () => { Native.stop().catch(() => {}) }
  }
  const R = Web()
  if (!R) throw new Error(tr('This browser cannot listen. You can type instead.'))
  const r = new R()
  r.lang = locale ?? navigator.language; r.interimResults = true; r.continuous = true
  r.onresult = e => on.text(Array.from(e.results, x => x[0].transcript).join(' ').trim())
  r.onerror = e => on.error(e.error === 'not-allowed' ? tr('Allow the microphone for this site to speak your meals.') : tr('Did not catch that. Try again.'))
  r.onend = on.end
  r.start()
  return () => r.stop()
}
