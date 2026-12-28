import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error a tool without types
import { android, androidFile, androidXml, keys, SRC } from '../../tools/keys.mjs'
import { formsOf, LANGS, match, num, speak, tr } from './words'

const others = LANGS.map(l => l.id).filter(id => id !== 'en')
const book = (id: string): Record<string, string> => JSON.parse(readFileSync(join(SRC, 'words', `${id}.json`), 'utf8'))
const said: string[] = [...keys().keys()]
const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join(' ')
afterEach(() => speak('en'))

describe('every language', () => {
  it('has a file, and there is no file without a language', () =>
    expect(readdirSync(join(SRC, 'words')).map(f => f.replace('.json', '')).sort()).toEqual([...others].sort()))

  // When this fails: add the text to src/words/*.json, then `npm run words` puts it in its place.
  it.each(others)('%s says everything the app says, and nothing else', id => {
    const b = book(id)
    expect(said.filter(k => !b[k])).toEqual([])
    expect(Object.keys(b).filter(k => !said.includes(k))).toEqual([])
  })

  it.each(others)('%s fills in the same things and counts in its own way', id => {
    const wrong = Object.entries(book(id)).filter(([k, v]) => {
      if (k.endsWith('@food')) return v.split(';').length !== k.split(';').length
      const plural = k.includes('|'), forms = v.split('|')
      // "One chest" may leave the number out, the general form may not.
      return forms.length !== (plural ? formsOf(id).length : 1) || holes(forms.at(-1)!) !== holes(k.replace(/@.*$/, '').split('|').at(-1)!)
    })
    expect(wrong).toEqual([])
  })

  it.each(others)('%s says the same on the Android side', id => {
    expect(existsSync(androidFile(id))).toBe(true)
    expect(readFileSync(androidFile(id), 'utf8')).toBe(androidXml(book(id)))
    expect(Object.keys(android()).length).toBeGreaterThan(0)
  })

  it('is offered in the settings of Android', () => {
    const list = [...readFileSync(join(SRC, '../android/app/src/main/res/xml/locales.xml'), 'utf8').matchAll(/android:name="([^"]+)"/g)].map(m => m[1])
    expect(list.map(l => l === 'zh-Hans' ? 'zh-CN' : l === 'zh-Hant' ? 'zh-TW' : l).sort()).toEqual(LANGS.map(l => l.id).sort())
  })
})

describe('which language', () => {
  it.each([[['de-AT'], 'de'], [['pt-PT'], 'pt-BR'], [['zh-HK'], 'zh-TW'], [['zh-Hans-HK'], 'zh-CN'], [['zh'], 'zh-CN'], [['in-ID'], 'id'], [['sv-SE', 'fr-CA', 'en-US'], 'fr'], [['ar', 'th'], 'en'], [[], 'en']])('%j gets %s', (wish, id) =>
    expect(match(wish as string[])).toBe(id))

  it('counts like Polish and Russian do', () => {
    speak('pl', book('pl')); expect([1, 3, 5, 22].map(n => tr('{n} day|{n} days', { n }))).toEqual(['1 dzień', '3 dni', '5 dni', '22 dni'])
    speak('ru', book('ru')); expect([1, 3, 5, 21].map(n => tr('{n} day|{n} days', { n }))).toEqual(['1 день', '3 дня', '5 дней', '21 день'])
  })

  it('writes numbers the way of the language, and English where a text is missing', () => {
    speak('de', book('de')); expect(num(1234.5, 1)).toBe('1.234,5')
    expect(tr('Nobody ever translated this')).toBe('Nobody ever translated this')
  })
})

describe('a meal in the language of the person', () => {
  const read = async (id: string, text?: string) => {
    vi.resetModules()
    const w = await import('./words'); w.speak(id, book(id))
    const { parseFood } = await import('./parseFood')
    return parseFood(text ?? w.tr('Two eggs on toast, half an avocado and a flat white'))
  }
  // The example in the box has to work without any AI.
  it.each(others)('%s reads its own example', async id => {
    const r = await read(id)
    expect(r.filter(i => !i.known)).toEqual([])
    expect(r.length).toBeGreaterThanOrEqual(3)
  })

  it.each([['pl', '2 jajka i kromka chleba z masłem, szklanka mleka'], ['ru', '200 г курицы с рисом и стакан сока'], ['de', '2 Scheiben Brot mit Käse und ein Glas Orangensaft'], ['es', 'dos huevos con arroz y 1,5 plátanos'], ['tr', '2 yumurta ve bir bardak süt'], ['ja', 'ご飯2杯と味噌汁'], ['zh-CN', '两碗米饭和一个鸡蛋'], ['ko', '밥 두 공기랑 계란 하나'], ['hi', 'दो रोटी और एक कटोरी दाल'], ['vi', 'một bát phở và 2 quả chuối']])('%s reads "%s"', async (id, text) => {
    const r = await read(id, text)
    expect(r.filter(i => !i.known)).toEqual([])
    expect(r.length).toBeGreaterThanOrEqual(2)
  })
})
