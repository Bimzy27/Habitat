import { beforeEach, describe, expect, it } from 'vitest'
import { applyMine, countUse, lookAlikes, recall, remember, textKey, useNow } from './memory'
import { likeness, signature } from './look'
import { blank, get, set } from './store'

const item = (name: string, grams: number, kcal: number) => ({ name, grams, kcal, protein: 1, carbs: 1, fat: 1 })
const log = (name: string, grams: number, kcal: number) => set(s => ({ ...s, foods: [...s.foods, { ...item(name, grams, kcal), id: name, date: '2026-12-26', meal: 'Lunch', via: 'photo' }] }))
const plate = (r: number, g: number, b: number) => { const px = new Uint8ClampedArray(64 * 64 * 4); for (let i = 0; i < 4096; i++) { const mid = Math.hypot(i % 64 - 32, (i >> 6) - 32) < 20; px.set(mid ? [r, g, b, 255] : [225, 225, 222, 255], i * 4) } return signature(px, 64, 64) }
beforeEach(() => set(() => blank()))

describe('food memory', () => {
  it('treats the same meal said differently as one', () => {
    expect(textKey('I had two eggs and toast for breakfast')).toBe(textKey('Toast, 2 eggs'))
    expect(textKey('a flat white')).toBe(textKey('flat whites'))
    expect(textKey('fried eggs')).not.toBe(textKey('eggs'))
    expect(textKey('2 eggs')).not.toBe(textKey('3 eggs'))
  })
  it('asks AI only when something is unknown', () => {
    expect(recall(get(), 'two eggs on toast')?.items).toHaveLength(2)
    expect(recall(get(), 'okonomiyaki')).toBeNull()
    expect(recall(get(), 'a banana and okonomiyaki')).toBeNull()
  })
  it('learns a food from one logged portion and scales it', () => {
    log('Okonomiyaki', 300, 600)
    expect(recall(get(), '150g okonomiyaki')?.items[0]).toMatchObject({ grams: 150, kcal: 300 })
  })
  it('gives back a whole earlier meal', () => {
    remember({ key: textKey("mum's lasagne special"), items: [item('Lasagne', 350, 700)], saved: true })
    expect(recall(get(), "Mum's special... no, mums lasagne special")).toBeNull()
    expect(recall(get(), 'mums lasagne special')?.scan?.items[0].kcal).toBe(700)
  })
  it("puts the person's corrected numbers onto a new estimate", () => {
    log('Protein shake', 400, 200)
    expect(applyMine(get(), { note: '', items: [{ ...item('protein shakes', 200, 999), known: true }] }).items[0].kcal).toBe(100)
  })
  it('replaces the estimate with the checked version, and keeps the memory small', () => {
    const id = remember({ sig: 'aa', items: [item('Soup', 300, 100)], saved: false }); remember({ id, items: [item('Laksa', 500, 550)], saved: true })
    expect(get().scans).toHaveLength(1); expect(get().scans[0]).toMatchObject({ sig: 'aa', saved: true, items: [{ name: 'Laksa' }] })
    for (let i = 0; i < 300; i++) remember({ key: 'k' + i, items: [], saved: true })
    expect(get().scans).toHaveLength(250)
  })
  it('offers photos that look alike and ignores unchecked ones', () => {
    const curry = plate(200, 120, 30), salad = plate(60, 150, 50)
    remember({ sig: curry, items: [item('Curry', 1, 1)], saved: true }); remember({ sig: salad, items: [item('Salad', 1, 1)], saved: true })
    expect(likeness(curry, curry)).toBeGreaterThan(0.99)
    expect(lookAlikes(get(), plate(190, 112, 34)).map(x => x.items[0].name)).toEqual(['Curry'])
    set(s => ({ ...s, scans: s.scans.map(x => ({ ...x, saved: false })) }))
    expect(lookAlikes(get(), plate(120, 60, 150))).toEqual([])
  })
  it('adds up spending and starts again each month', () => {
    countUse({ usd: 0.01 }); countUse({ free: true }); expect(useNow(get())).toMatchObject({ calls: 1, free: 1, usd: 0.01 })
    set(s => ({ ...s, settings: { ...s.settings, aiUse: { ...s.settings.aiUse, month: '2020-01' } } })); expect(useNow(get()).usd).toBe(0)
  })
})
