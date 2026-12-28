import { FOODS } from './foods'
import { lang, locale, tr } from './words'

/** Reads a meal in the person's language: known foods, numbers and measures are turned into the English words `parseFood` knows, the rest stays as typed.
    In the translations ; stands between two words and / between ways to say one. */
const SAID: [string, string[]][] = lang === 'en' ? [] : [
  [tr('and; with; half; one; two; three; four; five; six; seven; eight; nine; ten@food'), ['and', 'with', 'half', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']],
  [tr('slice; piece; bowl; plate; serving@food'), ['slice', 'piece', 'bowl', 'plate', 'serving']],
  [tr('gram; kilo; millilitre; litre; tablespoon; teaspoon; cup; glass; handful; can; bottle; mug@food'), ['gram', 'kilo', 'ml', 'litre', 'tablespoon', 'teaspoon', 'cup', 'glass', 'handful', 'can', 'bottle', 'mug']],
  [tr('small; large@food'), ['small', 'large']],
  [tr('I; had; ate; drank; for; of; some; breakfast; lunch; dinner; snack; today@food'), []]
]
const first = (names: string) => names.split('|')[0]
const own = (name: string) => tr(`${name}@food`).split('/').map(x => x.trim()).filter(Boolean)
/** Every food the app knows, in the person's language. Null in English, which has its names in the list itself. */
export const LOCAL: string[][] | null = lang === 'en' ? null : FOODS.map(r => own(first(r[0])))
export const localName = (hit: { label: string; row: [string, ...number[]] }) => lang === 'en' ? hit.label : own(first(hit.row[0]))[0]

// Accents may be left out, except where they make another word: in Vietnamese bò is beef and bơ is butter.
const fold = (t: string) => { const s = t.normalize('NFKC').toLocaleLowerCase(locale); return /^(vi|hi|ja|ko|zh)/.test(lang) ? s : s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/ß/g, 'ss') }
// Folded letters: Polish and Russian bend a word at the end, "tosty" and "na toście", "тост" and "с тостом".
const ENDINGS = lang === 'pl' ? /(ami|ach|owi|ow|om|em|iem|cie|ie|a|e|i|y|o|u)$/ : lang === 'ru' ? /(ами|ями|ах|ях|ам|ям|ом|ем|ои|еи|ов|ев|ых|их|ую|юю|ая|яя|ое|ее|ые|ие|ыи|ии|а|я|о|е|и|ы|у|ю|ь)$/ : null
/** The part of a word that stays when it is counted or bent: "manzanas" and "manzana", "яйца" and "яйцо". */
const root = (w: string) => { const r = ENDINGS ? w.replace(ENDINGS, '') : lang === 'ko' ? w.replace(/(이랑|랑|하고|을|를|과|와|은|는|도|에)$/, '') : w.length > 4 ? w.replace(/[snm]$/, '').replace(/[aeiouyаеиоуыюяьй]+$/, '') : w; return r.length >= (lang === 'ko' ? 1 : 3) ? r : w }
const EXACT = new Map<string, string>(), ROOTS = new Map<string, string>()
let longest = 1, joined: RegExp | null = null
const learn = (phrase: string, en: string) => {
  const w = fold(phrase).replace(/[-’']/g, ' ').split(/\s+/).filter(Boolean), r = w.map(root).join(' ')
  if (!w.length) return
  longest = Math.max(longest, w.length)
  if (!EXACT.has(w.join(' '))) EXACT.set(w.join(' '), en)
  if (!ROOTS.has(r)) ROOTS.set(r, en)
}
if (LOCAL) {
  SAID.forEach(([text, en]) => text.split(';').forEach((alts, i) => alts.split('/').forEach(x => learn(x, en[i] ?? ''))))
  LOCAL.forEach((names, i) => names.forEach(n => learn(n, first(FOODS[i][0]))))
  // Chinese and Japanese leave no spaces between words, so the longest known name wins wherever it stands.
  if (/^(ja|zh)/.test(lang)) joined = new RegExp([...EXACT.keys()].sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
}

export function inEnglish(text: string): string {
  if (!LOCAL) return text
  const t = fold(text).replace(/[、，。；]/g, ', ').replace(/(\d),(\d)/g, '$1.$2').replace(/½/g, ' half ')
  if (joined) return t.replace(joined, x => ` ${EXACT.get(x)} `)
  // Punctuation and line breaks stand alone, so they end a name.
  const w = t.replace(/(\d)(\p{L})/gu, '$1 $2').replace(/[-’']/g, ' ').replace(/([,;\n]|\.(?!\d))/g, ' $1 ').split(/[^\S\n]+/).filter(Boolean), out: string[] = []
  for (let i = 0; i < w.length; i++) {
    let hit: string | undefined, n = Math.min(longest, w.length - i)
    for (; n > 0; n--) { const p = w.slice(i, i + n); if ((hit = EXACT.get(p.join(' ')) ?? ROOTS.get(p.map(root).join(' '))) !== undefined) break }
    if (hit !== undefined) { out.push(hit); i += n - 1 } else out.push(w[i])
  }
  return out.join(' ')
}
