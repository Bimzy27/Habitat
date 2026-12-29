import { Globe } from 'lucide-react'
import { isAndroid } from '../lib/native'
import { flush } from '../lib/store'
import { choose, chosen, LANGS, tr } from '../lib/words'

/** Every language goes by its own name, so whoever ended up in the wrong one finds the way back. quiet: a small one for the start screen. */
export function LanguagePick({ quiet }: { quiet?: boolean }) {
  const pick = <select value={chosen()} aria-label={tr('Language')} onChange={async e => { const to = e.target.value; await flush(); choose(to) }}>
    <option value="">{isAndroid ? tr('Match phone') : tr('Match device')}</option>{LANGS.map(l => <option key={l.id} value={l.id} lang={l.id}>{l.name}</option>)}</select>
  return quiet ? <label className="langs"><Globe size={17} />{pick}</label> : <label className="field"><span>{tr('Language')}</span>{pick}</label>
}
