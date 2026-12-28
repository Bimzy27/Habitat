import { faces } from './faces'
import { asked, chosen, lang, match, PSEUDO, speak, wishes } from './words'

/** One file for each language, loaded only when it is spoken. Apart from words.ts, so the thread of the fight does not carry them all. */
const files = import.meta.glob<Record<string, string>>('../words/*.json', { import: 'default' })

/** Called once, before anything else of the app is loaded: many texts are looked up while their file loads. */
export async function startWords() {
  const id = asked() || chosen() || match(wishes()), file = files[`../words/${id}.json`]
  speak(id, file && await file().catch(() => ({})))
  if (typeof FontFace !== 'undefined') void faces(lang) // titles show in the phone's font until they are here
  document.documentElement.lang = lang === PSEUDO ? 'en' : lang
  addEventListener('languagechange', () => { if (!asked() && !chosen() && match(wishes()) !== lang) location.reload() })
}
