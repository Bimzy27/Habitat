/* Title letters for the scripts Lilita One does not know. They go by its name, so every title, button and shout in the fight finds them by itself.
   The page and the thread of the fight both use this. What is not a title is set in the phone's own font there. */
import balooLatin from '@fontsource/baloo-2/files/baloo-2-latin-800-normal.woff2?url'
import balooExt from '@fontsource/baloo-2/files/baloo-2-latin-ext-800-normal.woff2?url'
import balooViet from '@fontsource/baloo-2/files/baloo-2-vietnamese-800-normal.woff2?url'
import balooHindi from '@fontsource/baloo-2/files/baloo-2-devanagari-800-normal.woff2?url'
import rubikLatin from '@fontsource/rubik/files/rubik-latin-900-normal.woff2?url'
import rubikCyrillic from '@fontsource/rubik/files/rubik-cyrillic-900-normal.woff2?url'

const cut = import.meta.glob('../assets/faces/*.woff2', { eager: true, query: '?url', import: 'default' })
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215', EXT = 'U+0100-0130, U+0132-0151, U+0154-02BA, U+1E00-1E9F, U+1EF2-1EFF'
const VIET = 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'
// A word must not change its font halfway, so where Lilita One lacks some letters, all of them come from the other one.
const baloo = [[balooLatin, LATIN], [balooExt, EXT]]
const FACES = { pl: baloo, tr: baloo, vi: [...baloo, [balooViet, VIET]], hi: [[balooHindi, 'U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF']], ru: [[rubikLatin, LATIN], [rubikCyrillic, 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116']] }

/** Loads the title letters of this language into the page or the thread it is called from. */
export function faces(lang) {
  const own = cut[`../assets/faces/${lang}.woff2`], all = FACES[lang] ?? (own ? [[own, 'U+1100-11FF, U+2E80-FFFF, U+20000-2FFFF']] : []), set = self.fonts ?? self.document?.fonts
  return Promise.all(all.map(([url, unicodeRange]) => { const f = new FontFace('Lilita One', `url(${new URL(url, import.meta.url)})`, { unicodeRange }); set.add(f); return f.load().catch(() => {}) }))
}
