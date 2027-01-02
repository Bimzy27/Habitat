import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { battleCall, oneADay, ringFor } from './battlecall'
import { canCheer, CHEERS, forgedToday, keptToday, readBonds } from './bonds'
import { blank } from './store'

const week = (yesterday: [number, number], today: [number, number]) => ({ week: [...Array(5).fill([0, 1]), yesterday, today] }) as never
describe('Cheers and shared oaths', () => {
  it('take nothing from the server as it is', () => {
    for (const x of [null, 7, {}, { oaths: 'x' }]) expect(readBonds(x)).toBeNull()
    expect(readBonds({ oaths: [{ name: 'Lyra', links: 4.7, last: 'x', cool: 1 }, { name: '<b>' }, null], cheers: [{ name: 'Lyra', kind: 99 }, { name: 'Lyra', kind: 2 }], cheered: [{ name: 'Osric', kind: 0 }], asking: ['Vesra', 5], asked: 'no' }))
      .toEqual({ on: true, oaths: [{ name: 'Lyra', links: 4, last: null, cool: false, ended: false }], cheers: [{ name: 'Lyra', kind: 2 }], cheered: { Osric: 0 }, asking: ['Vesra'], asked: [] })
  })
  it('light up after a kept habit, never for who did nothing', () => { expect(canCheer(week([0, 2], [0, 2]))).toBe(false); expect(canCheer(week([1, 2], [0, 2]))).toBe(true); expect(keptToday(week([1, 2], [0, 2]))).toBe(false); expect(keptToday(week([0, 2], [1, 2]))).toBe(true); expect(canCheer({ week: null } as never)).toBe(false) })
  it('say when the link of today is there', () => { const o = (last: string | null) => ({ name: 'Lyra', links: 1, last, cool: false, ended: false }); expect(forgedToday(o('2027-01-02'), '2027-01-02')).toBe(true); expect(forgedToday(o('2027-01-01'), '2027-01-02')).toBe(false); expect(forgedToday(o(null), '2027-01-02')).toBe(false) })
  it('have a picture each, as many as the server takes', () => { for (const c of CHEERS) expect(existsSync(`src/assets/items/${c.art}.webp`), c.art).toBe(true); const sql = readFileSync(`supabase/migrations/${readdirSync('supabase/migrations').find(f => f.endsWith('_bonds.sql'))}`, 'utf8'); expect(sql).toMatch(new RegExp(`kind[^\\n]*between 0 and ${CHEERS.length - 1}`)) })
})
describe('The call to a clan battle', () => {
  const at = (h: number, d = 3) => new Date(2027, 0, d, h).getTime(), on = { settings: { ...blank().settings, battle: true } }
  it('never rings at night', () => { expect(+ringFor(at(12))).toBe(at(12)); expect(+ringFor(at(3))).toBe(at(9)); expect(+ringFor(at(23))).toBe(at(9, 4)) })
  it('rings only for who asked for it, and once', () => { expect(battleCall(on, at(8), at(12))).toHaveLength(1); expect(battleCall(blank(), at(8), at(12))).toEqual([]); expect(battleCall(on, at(13), at(12))).toEqual([]); expect(battleCall(on, at(8), null)).toEqual([]) })
  it('shares the one general reminder a day', () => expect(oneADay([{ at: new Date(at(9)), id: 1 }, { at: new Date(at(12)), id: 2 }, { at: new Date(at(9, 4)), id: 3 }].map(x => x)).map(x => (x as { id: number }).id)).toEqual([1, 3]))
})
