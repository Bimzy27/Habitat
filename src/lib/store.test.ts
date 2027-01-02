import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LANGS } from './words'

/** What Google Play shows about the app (store/). Google refuses anything longer. */
const listings = readdirSync('store/listing').filter(f => f.endsWith('.txt')), base = (tag: string) => ['pt-BR', 'zh-CN', 'zh-TW'].includes(tag) ? tag : tag.split('-')[0]
describe('the page in the store', () => {
  it('is written in every language the app speaks', () => expect(listings.map(f => base(f.slice(0, -4))).sort()).toEqual(LANGS.map(l => l.id).sort()))
  it.each(listings)('%s fits', f => {
    const m = readFileSync(`store/listing/${f}`, 'utf8').match(/^Short description:\n(.+)\n\nFull description:\n([\s\S]+)$/)
    expect(m).toBeTruthy(); expect(m![1].length).toBeLessThanOrEqual(80); expect(m![2].trim().length).toBeLessThanOrEqual(4000)
  })
  it.each(readdirSync('store/notes'))('the release notes %s fit, in every language', f => {
    const notes = [...readFileSync(`store/notes/${f}`, 'utf8').matchAll(/<([\w-]+)>\n([\s\S]+?)\n<\/\1>/g)]
    expect(notes.map(n => `${n[1]}.txt`).sort()).toEqual([...listings].sort()); for (const n of notes) expect(n[2].length, n[1]).toBeLessThanOrEqual(500)
  })
})

/** The pictures in both stores: eight captions of two lines for each language, and nothing in the words that Google turns away or that only the finder of a secret pet may know. */
describe('the pictures in the stores', () => {
  const captions: Record<string, string[][]> = JSON.parse(readFileSync('store/captions.json', 'utf8'))
  it('have a caption in every language', () => { expect(Object.keys(captions).sort()).toEqual(listings.map(f => f.slice(0, -4)).sort()); for (const [tag, c] of Object.entries(captions)) { expect(c.length, tag).toBe(8); for (const l of c) { expect(l.length, tag).toBe(2); for (const w of l) expect(w.length, w).toBeLessThanOrEqual(24) } } })
  it('and the page beside them makes no claims and tells no secrets', () => { for (const f of listings) expect(readFileSync(`store/listing/${f}`, 'utf8') + JSON.stringify(captions[f.slice(0, -4)])).not.toMatch(/\bbest\b|number one|#1|top[- ]rated|mimic|phoenix|latch|undermaw|cinderwake|gemini|claude/i) })
})

/** What the App Store shows (store/apple). Apple refuses anything longer, and any word about another store. */
const apple = readdirSync('store/apple/listing').filter(f => f.endsWith('.txt')), OURS: Record<string, string> = { 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', 'pt-BR': 'pt-BR' }
describe('the page in the App Store', () => {
  it('is written in every language the app speaks', () => expect(apple.map(f => f.slice(0, -4)).map(t => OURS[t] ?? t.split('-')[0]).sort()).toEqual(LANGS.map(l => l.id).sort()))
  it.each(apple)('%s fits, and promises nothing the iPhone app lacks', f => {
    const text = readFileSync(`store/apple/listing/${f}`, 'utf8'), m = text.match(/^Subtitle:\n(.+)\n\nKeywords:\n(.+)\n\nPromotional text:\n(.+)\n\nDescription:\n([\s\S]+)$/)
    expect(m).toBeTruthy(); [30, 100, 170, 4000].forEach((most, i) => expect(m![i + 1].trim().length).toBeLessThanOrEqual(most))
    expect(text).not.toMatch(/android|google|gemini|claude|health connect|widget/i)
  })
})
