/* The live fight in a thread of its own, so it never stands in the way of a tap or a scroll, however rich it gets.
   The drawings ask the page for canvases. There is no page here, so they get surfaces that work without one. */
import latin from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2?url'
import more from '@fontsource/lilita-one/files/lilita-one-latin-ext-400-normal.woff2?url'
import { lang, speak } from '../../lib/words'
import { faces } from '../../lib/faces'
self.document = { createElement: () => new OffscreenCanvas(1, 1) }
const shows = new Map(), face = (url, unicodeRange) => { const f = new FontFace('Lilita One', `url(${new URL(url, import.meta.url)})`, { unicodeRange }); self.fonts.add(f); return f.load().catch(() => {}) }
let going; const begin = () => going ||= Promise.all([import('./show.js'), faces(lang), face(latin, 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122'), face(more, 'U+0100-0130, U+0132-0151, U+0154-02FF, U+1E00-1EFF')])
// Messages wait for their turn, so nothing that is said while the drawings load gets lost.
let line
self.onmessage = ({ data: { id, say, a, cv, port, words } }) => {
  // This file runs twice: once for the fight, and once more as the painter who draws its pictures.
  if (say === 'paint') { import('./painter.js').then(m => m.paint(port)).catch(e => console.warn('No painter', e)); return }
  if (say === 'hire') { begin().then(() => import('./reel.js')).then(m => { m.REEL.hire(port); self.reel = m.REEL /* the speed walk looks at its numbers */ }); return }
  if (words) speak(words.lang, words.words, words.locale) // before the drawings load: some look their texts up right then
  line = (line || begin()).then(([{ Show }]) => {
    if (say === 'start') shows.set(id, new Show(cv, { ...a[0], started: () => self.postMessage({ id, on: true }), told: (what, text, at) => self.postMessage({ id, told: what, text, at }) }))
    else { shows.get(id)?.[say](...a); if (say === 'stop') shows.delete(id) }
    return going
  }).catch(e => { shows.delete(id); self.postMessage({ id, error: String(e?.stack || e) }); return going })
}
