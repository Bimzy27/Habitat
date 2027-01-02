import { describe, expect, it } from 'vitest'
import type { FoodEntry, State } from './types'
import { blank } from './store'
import { apply, flatten, print } from './records'
import { adopt, combine, freshMeta, merge, startOver, type Local, type Meta, type Row, type Server, stamp, syncOnce } from './engine'

/** Behaves like push_records and the records table, including reordering keys the way jsonb does. */
function cloud() {
  const rows = new Map<string, Row>(); let seq = 0
  const sort = (v: unknown): unknown => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => b.localeCompare(a)).map(([k, x]) => [k, sort(x)])) : v
  const server: Server = {
    pull: async after => [...rows.values()].filter(r => r.seq > after).sort((a, b) => a.seq - b.seq).slice(0, 1000).map(r => structuredClone(r)),
    push: async cs => { for (const c of cs) { const old = rows.get(c.key); if (!old || c.edited_at >= old.edited_at) rows.set(c.key, { ...c, data: sort(JSON.parse(JSON.stringify(c.data))), seq: ++seq }) } }
  }
  return { rows, server }
}
function device(s: State, m: Meta | null = freshMeta('u')) {
  const d = {
    s, m, l: null as unknown as Local,
    edit(f: (s: State) => State, at = Date.now()) { d.s = f(d.s); if (d.m) d.m = stamp(d.s, d.m, at) }
  }
  d.l = { get: () => d.s, meta: () => d.m, save: (s, m) => { d.s = s; d.m = m } }
  return d
}
const habit = (id: string, name: string) => ({ id, name, icon: 'star', color: 1, schedule: { type: 'daily' as const }, target: 1, source: { kind: 'manual' as const }, created: '2026-12-01' })
const food = (id: string, kcal = 100): FoodEntry => ({ id, date: '2026-12-26', meal: 'Lunch', name: id, grams: 1, kcal, protein: 0, carbs: 0, fat: 0, via: 'text' })
const start = (): State => ({ ...blank(), onboarded: true, habits: [habit('a', 'Read'), habit('b', 'Gym')], logs: { '2026-12-25': { a: 1 } }, foods: [food('f1')], scans: [{ id: 's1', key: 'pho', sig: '', items: [], at: 1, uses: 0, saved: true }], weights: [{ date: '2026-12-25', kg: 85, from: 'manual' }], appUsage: { 'com.x': { '2026-12-25': 4 } } })
const log = (d: string, id: string, v: number) => (s: State): State => ({ ...s, logs: { ...s.logs, [d]: { ...s.logs[d], [id]: v } } })

describe('records', () => {
  it('survives a round trip', () => { const s = start(); expect(print([...flatten(apply(blank(), flatten(s)))])).toBe(print([...flatten(s)])) })
  it('ignores key order', () => expect(print({ a: 1, b: { c: 2, d: undefined } })).toBe(print({ b: { c: 2 }, a: 1 })))
})
describe('two devices, one account', () => {
  const pair = async () => { const c = cloud(), phone = device(start()), web = device(blank()); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server); return { c, phone, web } }
  it('shows the same profile on a new device', async () => {
    const { phone, web } = await pair()
    expect(web.s.onboarded).toBe(true)
    expect(web.s.scans.map(x => x.key)).toEqual(['pho'])
    expect(print([...flatten(web.s)])).toBe(print([...flatten(phone.s)]))
  })
  it('keeps edits made on both sides while offline', async () => {
    const { c, phone, web } = await pair()
    phone.edit(log('2026-12-26', 'a', 1)); web.edit(s => ({ ...s, foods: [...s.foods, food('f2')] })); web.edit(log('2026-12-26', 'b', 1))
    await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server)
    for (const d of [phone, web]) { expect(d.s.logs['2026-12-26']).toEqual({ a: 1, b: 1 }); expect(d.s.foods.map(f => f.id).sort()).toEqual(['f1', 'f2']) }
  })
  it('lets the later edit win, even when it arrives first', async () => {
    const { c, phone, web } = await pair(), t = Date.now() + 1000
    phone.edit(s => ({ ...s, foods: [food('f1', 200)] }), t); web.edit(s => ({ ...s, foods: [food('f1', 300)] }), t + 5000)
    await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    expect([phone.s.foods[0].kcal, web.s.foods[0].kcal]).toEqual([300, 300])
  })
  it('passes on deletions', async () => {
    const { c, phone, web } = await pair()
    web.edit(s => ({ ...s, foods: [], habits: s.habits.filter(h => h.id !== 'b') })); await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server)
    expect(phone.s.foods).toEqual([]); expect(phone.s.habits.map(h => h.id)).toEqual(['a'])
  })
  it('settles, so that nothing is sent when nothing changed', async () => {
    const { c, phone, web } = await pair(); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    const n = Math.max(...[...c.rows.values()].map(r => r.seq)); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    expect(Math.max(...[...c.rows.values()].map(r => r.seq))).toBe(n)
  })
  it('keeps the longest app time', async () => {
    const { c, phone, web } = await pair(), use = (n: number) => (s: State) => ({ ...s, appUsage: { 'com.x': { '2026-12-25': n } } })
    phone.edit(use(9), 1); web.edit(use(6)); await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    expect([phone.s.appUsage['com.x']['2026-12-25'], web.s.appUsage['com.x']['2026-12-25']]).toEqual([9, 9])
  })
  it('does not lose an edit made while a sync is in flight', async () => {
    const { c, phone, web } = await pair(); phone.edit(log('2026-12-26', 'a', 1))
    const slow: Server = { ...c.server, push: async x => { await c.server.push(x); if (phone.s.logs['2026-12-26'].a === 1) phone.edit(log('2026-12-26', 'a', 0), Date.now() + 10) } }
    await syncOnce(phone.l, slow); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    expect(web.s.logs['2026-12-26'].a).toBe(0)
  })
  it('sends more than one page and one batch', async () => {
    const c = cloud(), phone = device({ ...start(), foods: Array.from({ length: 2300 }, (_, i) => food('x' + i)) }), web = device(blank())
    phone.edit(s => s); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    expect(web.s.foods).toHaveLength(2300)
  })
})
describe('joining an account from a device that already has data', () => {
  it('combines without duplicate habits or lost ticks', async () => {
    const c = cloud(), phone = device(start()); await syncOnce(phone.l, c.server)
    const web: State = { ...blank(), onboarded: true, habits: [habit('w1', 'gym '), habit('w2', 'Meditate')], logs: { '2026-12-25': { w1: 1 }, '2026-12-24': { w2: 1 } }, foods: [food('w3')], weights: [{ date: '2026-12-25', kg: 90, from: 'manual' }] }
    web.timers = { w1: { d: '2026-12-25', at: 1, was: 0 } as never }; const r = combine(web, 'u', [...c.rows.values()]), d = device(r.s, r.m)
    expect(Object.keys(r.s.timers)).toEqual(['b']) // one that runs goes on under the habit it is now
    await syncOnce(d.l, c.server); await syncOnce(phone.l, c.server)
    for (const x of [d, phone]) {
      expect(x.s.habits.map(h => h.name).sort()).toEqual(['Gym', 'Meditate', 'Read'])
      expect(x.s.logs).toEqual({ '2026-12-25': { a: 1, b: 1 }, '2026-12-24': { w2: 1 } })
      expect(x.s.foods).toHaveLength(2); expect(x.s.weights[0].kg).toBe(85)
    }
  })
})

describe('updating the app at different times', () => {
  it('reads records that the old version skipped, and keeps the hero that started first', async () => {
    const c = cloud(), phone = device(start()), web = device(blank()); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    const hero = (day: string, gold: number) => (s: State): State => ({ ...s, game: { ...s.game, start: day, gold, days: { [day]: { e: 100, p: 100 } }, loot: { 'chest-0': { items: ['runeblade'], gold: 60, at: 1 } } } })
    phone.edit(hero('2026-12-27', 500), 1000); await syncOnce(phone.l, c.server)
    // The web app was still old: it moved past those rows without keeping them, then updated and began a hero of its own.
    web.m = { ...web.m!, cursor: 999, v: undefined }; web.edit(s => ({ ...s, game: { ...s.game, start: '2026-12-29', gold: 80 } }), 9000)
    await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server)
    for (const d of [web, phone]) { expect(d.s.game.start).toBe('2026-12-27'); expect(d.s.game.gold).toBe(500); expect(d.s.game.loot['chest-0'].items).toEqual(['runeblade']) }
  })
  it('ignores the look an older app still sends, without the two correcting each other', async () => {
    const c = cloud(), phone = device(start()); await syncOnce(phone.l, c.server)
    phone.edit(s => ({ ...s, game: { ...s.game, start: '2026-12-27', gold: 5, at: 1 } }), 1000); await syncOnce(phone.l, c.server)
    const row = c.rows.get('hero')!, old = { ...(row.data as object), look: { hair: 'braid', skin: 3, lock: 0 } }
    await c.server.push([{ key: 'hero', data: old, edited_at: new Date(5000).toISOString() }]); await syncOnce(phone.l, c.server); await syncOnce(phone.l, c.server)
    expect('look' in phone.s.game).toBe(false); expect(phone.m!.dirty).toEqual({}); expect(c.rows.get('hero')!.data).toEqual(old)
  })
})

describe('starting over', () => {
  const T = Date.now(), hero = (day: string, gold: number, reset?: number) => (s: State): State => ({ ...s, onboarded: true, game: { ...s.game, start: day, gold, at: T, race: 'orc', ...(reset ? { reset } : {}), days: { [day]: { e: 100, p: 100 } } } })
  const pair = async () => { const c = cloud(), phone = device(start()), web = device(blank()); phone.edit(hero('2026-12-20', 900), T - 9000); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server); return { c, phone, web } }
  const reset = (d: ReturnType<typeof device>, at = T) => { const r = startOver(d.s, d.m, at); d.s = r.s; d.m = r.m }
  const empty = (s: State) => { expect(s.onboarded).toBe(false); expect([s.habits, s.logs, s.foods, s.weights, s.scans]).toEqual([[], {}, [], [], []]); expect(s.game.start).toBeNull(); expect(s.game.days).toEqual({}) }
  const live = (c: ReturnType<typeof cloud>) => [...c.rows.values()].filter(r => r.data !== null).map(r => r.key)
  it('empties the account and the other device', async () => {
    const { c, phone, web } = await pair(); reset(phone); empty(phone.s)
    await syncOnce(phone.l, c.server); expect(live(c)).toEqual(['reset']); await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server)
    empty(web.s); empty(phone.s); expect(live(c)).toEqual(['reset']); expect(web.m!.dirty).toEqual({})
    const fresh = device(blank()); await syncOnce(fresh.l, c.server); empty(fresh.s)
  })
  it('keeps settings and keys', () => { const s = { ...start(), settings: { ...blank().settings, claudeKey: 'k', theme: 'dark' as const } }; expect(startOver(s, null, T).s.settings).toEqual(s.settings) })
  it('works without an account', () => { const r = startOver(start(), null, T); empty(r.s); expect(r.m).toBeNull() })
  it('is not undone by a device that was offline, even with later edits', async () => {
    const { c, phone, web } = await pair(); reset(phone); await syncOnce(phone.l, c.server)
    phone.edit(hero('2026-12-28', 5), T + 10); phone.edit(s => ({ ...s, habits: [habit('n', 'Run')] }), T + 10); await syncOnce(phone.l, c.server)
    web.edit(log('2026-12-26', 'b', 1), T + 5000); web.edit(hero('2026-12-20', 5000), T + 5000)
    await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    for (const d of [phone, web]) { expect(d.s.habits.map(h => h.id)).toEqual(['n']); expect(d.s.logs).toEqual({}); expect([d.s.game.start, d.s.game.gold]).toEqual(['2026-12-28', 5]); expect(Object.keys(d.s.game.days)).toEqual(['2026-12-28']); expect(d.m!.dirty).toEqual({}) }
  })
  it('can itself happen offline and arrive later', async () => {
    const { c, phone, web } = await pair(); reset(phone); web.edit(s => ({ ...s, foods: [...s.foods, food('late')] }), T - 5); await syncOnce(web.l, c.server)
    await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server); empty(phone.s); empty(web.s); expect(live(c)).toEqual(['reset'])
  })
  it('turns away the old hero when an older app sends it again', async () => {
    const { c, phone } = await pair(), was = c.rows.get('hero')!.data; reset(phone); phone.edit(hero('2026-12-28', 5), T + 10); await syncOnce(phone.l, c.server)
    await c.server.push([{ key: 'hero', data: was, edited_at: new Date(T + 9000).toISOString() }]); await syncOnce(phone.l, c.server)
    expect(phone.s.game.gold).toBe(5); expect((c.rows.get('hero')!.data as { gold: number }).gold).toBe(5)
  })
  it('survives being sent in several batches while the other device reads along', async () => {
    const c = cloud(), phone = device({ ...start(), foods: Array.from({ length: 700 }, (_, i) => food('x' + i)) }), web = device(blank()); phone.edit(hero('2026-12-20', 900), T - 9000); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server); reset(phone)
    await syncOnce(phone.l, { ...c.server, push: async x => { await c.server.push(x); await syncOnce(web.l, c.server) } }); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    empty(phone.s); empty(web.s); expect(live(c)).toEqual(['reset'])
  })
  it('does not empty an account that is joined later', async () => {
    const { c } = await pair(), rows = [...c.rows.values()], s = adopt(startOver(start(), null, T).s, rows), r = merge(s, stamp(s, freshMeta('u'), 0), rows, 0)
    expect(r.s.habits).toHaveLength(2); expect(r.s.game.gold).toBe(900); expect(r.m.dirty).toEqual({})
  })
  it('can happen twice', async () => {
    const { c, phone, web } = await pair(); reset(phone); await syncOnce(phone.l, c.server); await syncOnce(web.l, c.server)
    web.edit(hero('2026-12-28', 7), T + 10); await syncOnce(web.l, c.server); reset(web, T + 20); await syncOnce(web.l, c.server); await syncOnce(phone.l, c.server); empty(phone.s); expect(live(c)).toEqual(['reset'])
  })
})
