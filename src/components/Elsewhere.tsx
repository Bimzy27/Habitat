import { Ellipsis } from 'lucide-react'
import { here, wayOut } from '../lib/inside'
import { tr } from '../lib/words'
import { Steps } from './Hint'
import { Sheet, toast } from './ui'

/** For a visit inside another app, such as TikTok: how to get to one's own browser, see lib/inside.ts. With `onStay` the person may also carry on here. */
export function Elsewhere({ onClose, onStay }: { onClose: () => void; onStay?: () => void }) {
  const url = here(), out = wayOut(navigator.userAgent, url)
  const copy = () => { (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => toast(tr('Copied')), () => toast(tr('Could not copy it'))) }
  return <Sheet title={tr('Play in your own browser')} onClose={onClose} foot={<>
    {out && <a className="btn solid full" style={{ textDecoration: 'none' }} href={out}>{tr('Open my browser')}</a>}
    <button className={'btn full' + (out ? '' : ' solid')} onClick={copy}>{tr('Copy link')}</button>
    {onStay && <button className="link" onClick={onStay}>{tr('Carry on here')}</button>}</>}>
    <p>{tr('What you do here stays here, and Google does not let you sign in from inside another app.')}</p>
    <Steps list={[{ art: <Ellipsis size={26} strokeWidth={2.8} />, big: tr('Tap ⋯ at the top'), small: tr('Then choose to open it in your browser.') }]} />
  </Sheet>
}
