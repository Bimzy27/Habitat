import { describe, expect, it } from 'vitest'
import type { Change, Row } from '../lib/engine'
import type { DayLine } from '../game/rules/dayline'
import { addDays, midnight } from '../lib/dates'
import { BOTS, LAUNCH } from './people'
import { catchUp, newBot, visits } from './play'
import { faults, report } from './report'
import { runLive } from './live'
import { comfort, judge, live, type Measure, rangeOf, SYSTEMS } from './comfort'

const HOUR = 3600_000, bot = (id: string) => BOTS.find(b => b.id === id)!, at = (day: number, hour: number) => midnight(addDays(LAUNCH, day)).getTime() + hour * HOUR
describe('bots', () => {
  it('have names the leaderboard takes, and nothing twice', () => { for (const b of BOTS) { expect(b.name).toMatch(/^[A-Za-z][A-Za-z0-9_]{2,15}$/); expect(b.id).toMatch(/^[a-z0-9-]{2,30}$/) } expect(new Set(BOTS.map(b => b.name.toLowerCase())).size).toBe(BOTS.length); expect(new Set(BOTS.map(b => b.id)).size).toBe(BOTS.length) })
  it('end in the same place, played in one go or in pieces', () => {
    for (const id of ['late', 'new-keen', 'web']) { const b = { ...bot(id), before: 2 }, once = catchUp(b, newBot(b), at(5, 23)); let s = newBot(b); const lines = new Map<string, DayLine>(); for (let h = -40; h <= 143; h += 7) { const r = catchUp(b, s, Math.min(at(0, h), at(5, 23))); s = r.s; for (const l of r.lines) lines.set(l.day, l) } const end = catchUp(b, s, at(5, 23)); for (const l of end.lines) lines.set(l.day, l); expect(end.s).toEqual(once.s); expect([...lines.values()]).toEqual(once.lines) }
  }, 30_000)
  it('are not told off for a weekly goal that still has time', () => { const b = { ...bot('gym-only'), before: 20, keep: 1 }, l = catchUp(b, newBot(b), at(0, 23)).lines, sum = (k: 'due' | 'done') => l.reduce((n, x) => n + x[k], 0); expect(sum('done')).toBeGreaterThan(6); expect(sum('due') - sum('done')).toBeLessThan(2) /* the week it starts in is a short one */ })
  it('leave the app alone when they are away', () => { const b = bot('quit'); expect(visits(b, addDays(LAUNCH, 5))).toEqual([]); expect(catchUp(b, catchUp(b, newBot(b), at(0, 12)).s, at(3, 12)).visits).toBe(0) })
  it('track habits without a fault, and the report says so', () => { const all = ['late', 'new-keen', 'new-shaky', 'gym-only', 'runner'].map(bot).map(b => ({ ...b, before: Math.min(b.before, 12) })).map(b => ({ bot: b, ...catchUp(b, newBot(b), at(3, 20)) })); expect(faults(all, addDays(LAUNCH, 3))).toEqual([]); const t = report(all, at(3, 20)); expect(t).toContain('Habit tracking adds up'); expect(t).not.toMatch(/NaN|undefined/) }, 30_000)
  it('sync like any other player, and go on where they stopped', async () => {
    // A pretend server that behaves like supabase/functions/bots.
    const rows = new Map<string, Row>(), days = new Map<string, DayLine>(); let seq = 0, hero = ''
    const ask = async (_: string, op: string, x: { changes?: Change[]; days?: DayLine[]; after?: number; name?: string } = {}) => {
      if (op === 'start') return { who: 'u1', days: structuredClone([...days.values()]) }
      if (op === 'pull') return structuredClone([...rows.values()].filter(r => r.seq > x.after!).sort((a, b) => a.seq - b.seq).slice(0, 1000))
      if (op === 'push') for (const c of x.changes!) rows.set(c.key, structuredClone({ ...c, seq: ++seq })); if (op === 'days') for (const d of x.days!) days.set(d.day, d); if (op === 'hero') hero = x.name!
      return op === 'board' ? { rows: [{ name: hero, bot: true }] } : null
    }
    const b = { ...bot('new-keen'), before: 3 }; let r = await runLive(at(0, 13), '1', ask, [b]); r = await runLive(at(1, 23), '1', ask, [b]); const once = catchUp(b, newBot(b), at(1, 23), '1')
    expect(r.failed).toBe(false); expect(r.notes).toEqual(['The leaderboard shows 1 bots.']); expect(r.all[0].lines).toEqual(once.lines); expect(JSON.parse(JSON.stringify(r.all[0].s.game))).toEqual(JSON.parse(JSON.stringify(once.s.game))); expect((await runLive(at(1, 23), '1', ask, [b])).all[0].s).toEqual(r.all[0].s)
  })
  it('are held against a comfortable range that only ever goes up', () => { for (const m of ['level', 'wave', 'power', 'rank'] as Measure[]) for (let n = 1; n < 200; n++) { const [a, b] = rangeOf(m, n), [c, d] = rangeOf(m, n + 1); expect(b).toBeGreaterThanOrEqual(a); expect(c).toBeGreaterThanOrEqual(a); expect(d).toBeGreaterThanOrEqual(b) } for (const x of SYSTEMS) expect(x.opens[1]).toBeGreaterThanOrEqual(x.opens[0]) })
  it('say who is outside of it, and whether that is how they play', () => {
    const now = at(0, 23), all = ['idle', 'hoarder', 'reader', 'quit'].map(id => live({ ...bot(id), before: 8 }, now)), once = catchUp(all[2].bot, newBot(all[2].bot), now)
    expect(all[2].lines).toEqual(once.lines); expect(all[2].s).toEqual(once.s)
    const d = comfort(all, [], [], now), of = (id: string) => d.bots.find(b => b.id === id)!, idle = of('idle'); expect(idle).toMatchObject({ state: 'meant', side: 'low', because: 'keeps no habits at all' }); expect(of('hoarder').because).toBe('never opens a chest'); expect(of('reader').state).toBe('fine'); expect(of('quit').state).toBe('gone')
    // The same days, lived by somebody who keeps the habits: then it is the game that needs a look.
    expect(judge(all[0], all[0].lines.length - 1, .9).state).toBe('look'); expect(judge(all[0], 0, .9).state).toBe('new')
    for (const b of d.bots) { expect(b.days.length).toBe(b.n.length); expect(b.systems.every(x => x.length === b.n.length)).toBe(true) } expect(JSON.stringify(d)).not.toMatch(/NaN|undefined|Infinity/)
  })
})
