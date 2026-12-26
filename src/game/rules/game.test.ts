import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../../lib/types'
import { addDays } from '../../lib/dates'
import { blank, migrate } from '../../lib/store'
import { apply, flatten, print } from '../../lib/records'
import { ART } from '../art/gear.js'
import { begin, blankGame, bossReward, effortOf, forgeCost, idleGold, open, ownedItems, roll, settle, upgrade, view, wear, wearBest, worth } from './game'
import { ITEM, ITEMS } from './items'
import { deedsOn, kindOf } from './signals'
import { TUNING } from './tuning'
import type { Deed, Game } from './types'

const D = '2027-01-04' // a Monday
const deed = (id: string, part = 1, extra = false): Deed => ({ id, name: id, kind: 'focus', part, extra })
const habit = (id: string, p: Partial<Habit> = {}): Habit => ({ id, name: id, icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: D, ...p })
const app = (habits: Habit[], logs: State['logs'] = {}): State => ({ ...blank(), onboarded: true, habits, logs })
const game = () => begin(blankGame(), D, 0)

describe('effort', () => {
  it('makes a full day worth the same with two habits or eight', () => { for (const n of [1, 2, 8]) expect(effortOf(Array.from({ length: n }, (_, i) => deed(`${i}`)))).toBe(TUNING.fullDay) })
  it('counts part of a habit', () => expect(effortOf([deed('water', .5), deed('read', 0)])).toBe(25))
  it('has a ceiling for the day', () => expect(effortOf([deed('a'), ...Array.from({ length: 6 }, (_, i) => deed(`x${i}`, 1, true))])).toBe(TUNING.dayCap))
  it('gives one deed its share', () => expect(worth([deed('a'), deed('b'), deed('gym', 1, true)]).get('gym')).toBe(TUNING.extraDeed))
})
describe('what the game is told', () => {
  it('reports nothing past the goal', () => { const s = app([habit('w', { target: 8 })], { [D]: { w: 30 } }); expect(deedsOn(s, D)[0].part).toBe(1) })
  it('stops rewarding gym once the weekly goal is met', () => {
    const logs = Object.fromEntries([0, 1, 2, 3, 4].map(i => [addDays(D, i), { g: 1 }])), s = app([habit('g', { schedule: { type: 'weekly', times: 3 } })], logs)
    expect([0, 1, 2, 3, 4].map(i => deedsOn(s, addDays(D, i)).length)).toEqual([1, 1, 1, 0, 0])
  })
  it('pays the same for logging food whatever was eaten', () => {
    const food = (kcal: number) => ({ ...app([habit('f', { source: { kind: 'food' } })]), foods: [{ id: 'x', date: D, meal: 'Lunch' as const, name: 'x', grams: 1, kcal, protein: 0, carbs: 0, fat: 0, via: 'text' as const }] })
    expect(effortOf(deedsOn(food(200), D))).toBe(effortOf(deedsOn(food(3000), D)))
  })
  it('leaves out rest days and old habits', () => { const s = app([habit('t', { schedule: { type: 'days', days: [1] } }), habit('o', { archived: true }), habit('later', { created: addDays(D, 1) })]); expect(deedsOn(s, D)).toEqual([]) })
  it('knows what kind of habit it is', () => { expect(kindOf(habit('a', { icon: 'water' }))).toBe('water'); expect(kindOf(habit('a', { source: { kind: 'steps' } }))).toBe('move'); expect(kindOf(habit('a', { icon: 'music' }))).toBe('focus') })
})
describe('keeping score', () => {
  it('follows today both ways and never lowers an earlier day', () => {
    let done = 1; const by = () => [deed('a', done)]
    let g = settle(game(), by, D, 100); expect(g.days[D].e).toBe(100)
    done = 0; g = settle(g, by, D, 100); expect(g.days[D].e).toBe(0)
    done = 1; g = settle(g, by, D, 100); done = 0; g = settle(g, by, addDays(D, 1), 100); expect(g.days[D].e).toBe(100)
  })
  it('does nothing when nothing changed, so devices do not ping-pong', () => { const g = settle(game(), () => [deed('a')], D, 100); expect(settle(g, () => [deed('a')], D, 900)).toBe(g) })
  it('slows momentum after a missed day instead of ending it', () => {
    let g = game(); for (let i = 0; i < 6; i++) g = { ...g, days: { ...g.days, [addDays(D, i)]: { e: 100, p: 100 } } }
    expect(view(g, [], addDays(D, 6)).flame).toBe(6); expect(view(g, [], addDays(D, 7)).flame).toBe(4); expect(view(g, [], addDays(D, 30)).flame).toBe(0)
  })
  it('never takes a level away for being away', () => { const g = { ...game(), days: { [D]: { e: 100, p: 100 } } }, v = view(g, [], D); expect(v.level).toBe(2); expect(view(g, [], addDays(D, 60)).level).toBe(2) })
})
describe('rewards', () => {
  it('starts with a chest for the first habit', () => { expect(view(game(), [], D).rewards).toEqual([]); const g = { ...game(), days: { [D]: { e: 20, p: 100 } } }; expect(view(g, [], D).rewards.map(r => r.id)).toEqual(['chest-0']) })
  it('gives each reward once, the same on every device', () => {
    const g = { ...game(), days: { [D]: { e: 20, p: 100 } } }, r = view(g, [], D).rewards[0], a = open(g, r, 1)
    expect(open(a, r, 2)).toBe(a); expect(view(a, [], D).rewards).toEqual([]); expect(roll(r, g, 1).items).toEqual(roll(r, g, 9).items)
  })
  it('always finds something new until everything is found', () => {
    let g = game(); const n = ITEMS.filter(i => i.realm === undefined).length
    for (let i = 0; i < n; i++) g = open(g, { id: `chest-${i}`, title: '', why: '', grade: 'chest' }, 1)
    expect(ownedItems(g).size).toBe(n); const more = roll({ id: 'chest-99', title: '', why: '', grade: 'chest' }, g, 1); expect(more.items).toEqual([]); expect(more.gold).toBeGreaterThan(TUNING.chestGold)
  })
  it('rewards streaks', () => expect(view(game(), [{ id: 'a', name: 'Read', best: 7, unit: 'day' }], D).rewards.map(r => r.why)).toEqual(['Read: 3 days in a row', 'Read: 7 days in a row']))
  it('hands over the whole set and opens the next realm when a boss falls', () => {
    let g: Game = { ...game(), days: { [D]: { e: 100, p: 1000 } } }; expect(view(g, [], D).boss.ready).toBe(true)
    g = open(g, bossReward(0), 1); const v = view(g, [], D); expect(v.realm).toBe(1); expect(v.boss.hp).toBe(v.boss.max - (1000 - TUNING.bosses[0])); expect(g.loot['boss-0'].items).toHaveLength(4)
    const all = wearBest(g); expect(view(all, [], D).setBonus).toBe('Woodwarden'); expect(view(all, [], D).power).toBeGreaterThan(v.power)
  })
})
describe('gold', () => {
  it('builds up for a day at most', () => { const g = game(), v = view(g, [], D); expect(idleGold(g, v, 0)).toBe(0); expect(idleGold({ ...g, at: 1 }, v, 400 * 3600_000)).toBe(v.rate * 24) })
  it('pays for upgrades only when there is enough', () => {
    const g = open(game(), { id: 'chest-0', title: '', why: '', grade: 'chest' }, 1), id = TUNING.firstItem, cost = forgeCost(ITEM[id], 0)
    expect(upgrade({ ...g, gold: cost - 1 }, id).forge[id]).toBeUndefined(); const u = upgrade({ ...g, gold: cost }, id); expect(u.gold).toBe(0); expect(u.forge[id]).toBe(1)
    expect(upgrade({ ...g, gold: 1e6 }, 'dawn').gold).toBe(1e6)
  })
})
describe('fits the rest of the app', () => {
  it('has a drawing for every item and an item for every drawing', () => expect(Object.keys(ART).filter(k => k !== 'own').sort()).toEqual(ITEMS.map(i => i.id).sort()))
  it('loads data saved before the game existed, with the hero on top', () => { const { game: _, ...old } = app([]), s = migrate({ ...old, widgets: [{ id: 'calendar', on: true }, { id: 'today', on: false }] }); expect(s.game).toEqual(blankGame()); expect(s.widgets.slice(0, 3)).toEqual([{ id: 'hero', on: true }, { id: 'calendar', on: true }, { id: 'today', on: false }]) })
  it('syncs', () => { let g = open({ ...game(), days: { [D]: { e: 20, p: 100 } } }, { id: 'streak-a-3', title: '', why: '', grade: 'streak' }, 1); g = { ...wear(g, 'weapon', 'dawn'), forge: { dawn: 2 } }; const s = { ...app([habit('a')]), game: g }; expect(print(apply(blank(), flatten(s)).game)).toBe(print(g)) })
})
