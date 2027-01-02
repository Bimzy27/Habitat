import type { ReactNode } from 'react'
import type { Unit } from './streaks'

/**
 * The language of the app. The English text is the key: `tr('Save')` is Save, Speichern or 保存. Everything a person reads goes through here,
 * apart from what people type themselves, the test lab and the legal pages.
 *
 * - `{x}` is filled in from the second argument. Numbers are written the way the language writes them, text goes in as it is.
 * - `'{n} day|{n} days'` follows `n`. A translation holds as many forms as its language needs, in the order of `Forms`.
 * - `'Back@slot'` is Back, with a note for whoever translates it. Use it when one English word means two things.
 * - Always write the text itself in the call. `npm run words` finds it there, and lists what is still missing in which language.
 */
export type Args = Record<string, string | number>
/** `one`: a form for one and one for the rest. `few`: one, two to four, and the rest. `none`: a noun never changes with its number. */
type Forms = 'one' | 'few' | 'none'
export interface Lang { id: string; name: string; forms: Forms; /** Says "Language" in this language, for whoever ended up in the wrong one. */ word: string }
export const LANGS: Lang[] = [
  { id: 'en', name: 'English', forms: 'one', word: 'Language' },
  { id: 'id', name: 'Bahasa Indonesia', forms: 'none', word: 'Bahasa' },
  { id: 'de', name: 'Deutsch', forms: 'one', word: 'Sprache' },
  { id: 'es', name: 'Español', forms: 'one', word: 'Idioma' },
  { id: 'fr', name: 'Français', forms: 'one', word: 'Langue' },
  { id: 'it', name: 'Italiano', forms: 'one', word: 'Lingua' },
  { id: 'pl', name: 'Polski', forms: 'few', word: 'Język' },
  { id: 'pt-BR', name: 'Português (Brasil)', forms: 'one', word: 'Idioma' },
  { id: 'vi', name: 'Tiếng Việt', forms: 'none', word: 'Ngôn ngữ' },
  { id: 'tr', name: 'Türkçe', forms: 'one', word: 'Dil' },
  { id: 'ru', name: 'Русский', forms: 'few', word: 'Язык' },
  { id: 'hi', name: 'हिन्दी', forms: 'one', word: 'भाषा' },
  { id: 'ja', name: '日本語', forms: 'none', word: '言語' },
  { id: 'ko', name: '한국어', forms: 'none', word: '언어' },
  { id: 'zh-CN', name: '简体中文', forms: 'none', word: '语言' },
  { id: 'zh-TW', name: '繁體中文', forms: 'none', word: '語言' }
]
/** Not a language: every text that went through here stands in ⟦brackets⟧ and is a third longer, so what was forgotten stands out. For the walks. */
export const PSEUDO = 'xx'
const FORMS: Record<Forms, string[]> = { one: ['one', 'other'], few: ['one', 'few', 'many'], none: ['other'] }
export const formsOf = (id: string) => FORMS[LANGS.find(l => l.id === id)?.forms ?? 'one']

const KEY = 'streakbound-lang' // The lab speaks the same language as the app, so this one is not `labelled`.
/** The language chosen on this device, or empty while it follows the phone. */
export const chosen = () => { try { const c = localStorage.getItem(KEY) ?? ''; return LANGS.some(l => l.id === c) ? c : '' } catch { return '' } }
export const wishes = (): readonly string[] => typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language ?? '']

/** The first language on the phone's list that the app speaks. */
export function match(list: readonly string[]): string {
  for (const w of list) {
    const [base, ...rest] = w.toLowerCase().split(/[-_]/)
    if (base === 'zh') return rest.some(x => ['hant', 'tw', 'hk', 'mo'].includes(x)) && !rest.includes('hans') ? 'zh-TW' : 'zh-CN'
    if (base === 'pt') return 'pt-BR'
    if (base === 'in') return 'id' // what Java still calls Indonesian
    if (LANGS.some(l => l.id === base)) return base
  }
  return 'en'
}
/** For the walks: `?lang=de` after the address. */
export const asked = () => { try { const q = new URLSearchParams(location.search).get('lang'); return q && (q === PSEUDO || LANGS.some(l => l.id === q)) ? q : '' } catch { return '' } }

export let lang = 'en'
/** For dates and numbers: the person's own region if it goes with the language, so an English app in London writes the day first. */
export let locale: string | undefined
let book: Record<string, string> = {}
let rules: Intl.PluralRules | null = null
const EN = new Intl.PluralRules('en')
let numbers = new Map<string, Intl.NumberFormat>()

/** Speaks this language from now on. `tongue.ts` loads the words, and the thread of the fight gets them sent along. */
export function speak(id: string, words: Record<string, string> = {}, region?: string) {
  book = words
  lang = id === 'en' || id === PSEUDO || Object.keys(book).length ? id : 'en'
  const base = lang.split('-')[0]
  locale = region ?? wishes().find(w => w.toLowerCase().startsWith(base) && (base !== 'zh' && base !== 'pt' || match([w]) === lang)) ?? (lang === 'en' || lang === PSEUDO ? 'en-GB' : lang)
  try { rules = new Intl.PluralRules(locale) } catch { locale = lang; rules = new Intl.PluralRules(lang) }
  numbers = new Map()
}
/** What another thread needs to speak the same language. */
export const spoken = () => ({ lang, words: book, locale })
export type Spoken = ReturnType<typeof spoken>

/** Changes the language of the app. An empty one follows the phone. */
export function choose(id: string) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* then it lasts until the app is closed */ }
  location.replace(location.pathname)
}

/** A number the way this language writes it. */
export function num(n: number, digits = 0, least = 0): string {
  const k = `${digits}/${least}`
  let f = numbers.get(k)
  if (!f) numbers.set(k, f = new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: least }))
  return f.format(n)
}
const STEPS = ['', 'K', 'M', 'B', 'T']
/** What stands for each thousand: K, M, B and T, then aa, ab, ac and so on. Only letters, the same in every language, so a number never gets longer. */
const step = (k: number) => STEPS[k] ?? String.fromCharCode(97 + Math.floor((k - 5) / 26), 97 + (k - 5) % 26)
/** A number of the game, never longer than seven signs: whole up to five digits, then 123K, 1.23M, 1.23B, 1.23T, 1.23aa. Cut, never rounded up, so it does not promise more than is there.
 *  sig: how many digits, 4 where two that are close have to be told apart or where it is watched growing. */
export function short(n: number, sig = 3): string {
  const a = Math.abs(n) * (1 + 1e-12); /* a hair more, or 1.23M comes out as 1.22M */ if (!(a >= 1e5) || !Number.isFinite(n)) return num(n)
  const k = Math.floor(+a.toExponential().split('e')[1] / 3), m = a / 1000 ** k, d = Math.max(0, sig - (m >= 100 ? 3 : m >= 10 ? 2 : 1)), p = 10 ** d
  return num(Math.sign(n) * Math.floor(m * p) / p, d, d) + step(k)
}
/** The same number with every digit, for a tap on a short one. */
export const inFull = (n: number) => num(Math.floor(n))
/** A share as a percentage: .025 is 2.5%. */
export function pct(n: number, digits = 1): string {
  const k = `%${digits}`
  let f = numbers.get(k)
  if (!f) numbers.set(k, f = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }))
  return f.format(n)
}

const stretch = (s: string) => `⟦${s}${' ~~~~~'.repeat(Math.ceil(s.replace(/\{\w+\}/g, '').length / 20))}⟧`
/** The texts asked for so far, while a test wants to know. */
export const heard = { on: false, set: new Set<string>() }
/** The sentence in this language, with its gaps still open. */
function sentence(en: string, args?: Args): string {
  if (heard.on) heard.set.add(en)
  const own = book[en], n = Number(args?.n ?? 1)
  if (own) {
    if (!own.includes('|')) return own
    const forms = own.split('|'), kind = rules!.select(n), at = FORMS[LANGS.find(l => l.id === lang)?.forms ?? 'one'].indexOf(kind)
    return forms[at] ?? forms[forms.length - 1]
  }
  const plain = en.replace(/@[\w ]+$/, '')
  const s = plain.includes('|') ? plain.split('|')[EN.select(n) === 'one' ? 0 : 1] : plain
  return lang === PSEUDO ? stretch(s) : s
}
const say = (v: string | number) => typeof v === 'number' ? Math.abs(v) >= 1e5 ? short(v) : num(v, 2) : v
/** This text in the person's language. */
export function tr(en: string, args?: Args): string {
  const s = sentence(en, args)
  return args ? s.replace(/\{(\w+)\}/g, (all, k: string) => k in args ? say(args[k]) : all) : s
}
/** The same for a sentence with something in it that is not text: a link, a button, a picture. */
export function tx(en: string, args: Record<string, ReactNode>): ReactNode[] {
  return sentence(en, args as Args).split(/(\{\w+\})/).map((p, i) => {
    const v = i % 2 ? args[p.slice(1, -1)] : p
    return typeof v === 'number' ? say(v) : v
  })
}
/** A few things in a row: "a, b and c". */
export const list = (all: string[]) => { try { return new Intl.ListFormat(locale, { type: 'conjunction' }).format(all) } catch { return all.join(', ') } }
/** A name in the middle of an English sentence loses its capital. Other languages keep it: German must, the rest may. */
export const low = (s: string) => lang === 'en' ? s.toLowerCase() : s
/** "an Orc". Only English needs it here: the translations are written to do without. */
export const a = (name: string) => lang === 'en' ? `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}` : name
/** "Read: 7 days in a row". */
export const inARow = (habit: string, n: number, unit: Unit) => unit === 'month' ? tr('{habit}: {n} months in a row', { habit, n }) : unit === 'week' ? tr('{habit}: {n} weeks in a row', { habit, n }) : tr('{habit}: {n} days in a row', { habit, n })
/** "3 days", "1 week". */
export const spell = (n: number, unit: Unit) => unit === 'month' ? tr('{n} month|{n} months', { n }) : unit === 'week' ? tr('{n} week|{n} weeks', { n }) : tr('{n} day|{n} days', { n })
