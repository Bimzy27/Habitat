/* What store.mjs and trailer.mjs share: the captions, the app's own words and the letters of a title, each in the language of the picture. */
import { readFileSync } from 'node:fs'
export const CAPTIONS = JSON.parse(readFileSync('store/captions.json', 'utf8')), base = tag => ['pt-BR', 'zh-CN', 'zh-TW'].includes(tag) ? tag : tag.split('-')[0]
export const wordsOf = lang => { const words = lang === 'en' ? {} : JSON.parse(readFileSync(`src/words/${lang}.json`, 'utf8')); return k => words[k] ?? k }
/** The letters of a title, as in the app (lib/faces.js). */
// The smallest set first: the large one would put the mark under a letter such as ş in the wrong place.
const F = 'node_modules/@fontsource/', baloo = ['vietnamese', 'latin-ext', 'latin'].map(s => `${F}baloo-2/files/baloo-2-${s}-800-normal.woff2`), FACES = { pl: baloo, tr: baloo, vi: baloo, hi: [`${F}baloo-2/files/baloo-2-devanagari-800-normal.woff2`], ru: ['latin', 'cyrillic'].map(s => `${F}rubik/files/rubik-${s}-900-normal.woff2`), ...Object.fromEntries(['ja', 'ko', 'zh-CN', 'zh-TW'].map(l => [l, [`src/assets/faces/${l}.woff2`]])) }
export const lettersOf = lang => [...(FACES[lang] ?? []), `${F}lilita-one/files/lilita-one-latin-400-normal.woff2`]
