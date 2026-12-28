import type { Rarity } from './types'

/** Every number that shapes how the game feels. Change them freely: saved days are re-read with the new values. */
export const TUNING = {
  // A full day is worth 100 effort, however many habits it holds, so adding habits is never a way to get ahead.
  fullDay: 100,
  extraDeed: 25, // each session of a "times a week" habit, up to the weekly goal
  extraAlone: 100, // the first one on a day with nothing else planned: he did what the day asked, so it is a full day. More that day add extraDeed each
  dayCap: 150,
  backfillDays: 7, // how far back late syncs and forgotten ticks still count

  // Momentum: an active day adds one, a missed day takes two, and a day with nothing due leaves it alone. It never drops straight to nothing.
  flame: { max: 10, lose: 2, perDay: 0.05 },
  xpToNext: (level: number) => 60 + 18 * level,

  power: { attribute: 20, perLevel: 2.1, unworn: 0.08, perForge: 0.07, perRealm: 0.05, gear: 0.28, gearGrows: 0.065 }, // every attribute starts at 20 and grows with the level
  // Points an item brings at full weight, and its item level. The sixteen other slots are why this is less than half of what four slots once gave.
  // Each quality is worth about half as much again as the one before, so a better colour is always felt.
  itemPoints: { poor: 1.5, common: 5, uncommon: 8, rare: 12, epic: 18, legendary: 27 } as Record<Rarity, number>,
  itemLevel: { poor: 0, common: 2, uncommon: 5, rare: 9, epic: 14, legendary: 20 } as Record<Rarity, number>,
  // How many pieces of a realm's set, and what they add to every attribute
  sets: [[2, 0.02], [4, 0.04], [6, 0.06], [8, 0.08], [10, 0.1]] as [number, number][],

  effortPerChest: 120,
  streakDays: [3, 7, 21, 50, 100, 200, 365],
  streakWeeks: [2, 5, 10, 20, 40],
  // What chests hold gets better with the full days behind him: plain iron first, legends for those who stay. A streak chest is one line ahead.
  // It goes by when a chest was earned, so there is nothing to gain by keeping it shut.
  odds: [
    [0, { common: 88, uncommon: 12 }], [4, { common: 40, uncommon: 50, rare: 10 }], [10, { common: 12, uncommon: 40, rare: 42, epic: 6 }],
    [18, { common: 4, uncommon: 20, rare: 46, epic: 28, legendary: 2 }], [32, { uncommon: 8, rare: 32, epic: 48, legendary: 12 }], [45, { uncommon: 4, rare: 20, epic: 50, legendary: 26 }]
  ] as [number, Partial<Record<Rarity, number>>][],
  // What people call him, by the average quality of what he wears: 0 for rags and nothing, 5 for all legendary.
  ranks: [['Nobody', 0], ['Recruit', 0.35], ['Fighter', 1], ['Veteran', 2.05], ['Champion', 3.05], ['Legend', 3.95]] as [string, number][],
  chestGold: 60, streakGold: 150, bossGold: 80, bossGoldGrows: 1.12, nothingNew: 4, // gold is multiplied when there is nothing left to find

  // Waves. Every tenth is a boss. The realm's boss comes back each time and falls for good on the fiftieth, which is what fills a boss chest.
  // How long one takes: secs x (needed / power) ^ steep. Each wave needs a little more power, so he slows down but never stops.
  wave: { needs: 60, early: 1.0319, earlyTo: 150, grows: 1.00884, secs: 24, steep: 3.3, least: 3, boss: 4, perBoss: 10, perFall: 50, fallsPerRealm: 3 },
  surgeHours: 12, // a full day of habits also pushes him this far ahead on the spot
  // Power for the rest of the day from today's habits, and from momentum
  spirit: { today: 0.15, perFlame: 0.01 },
  heart: 0.025, stone: 0.03, horn: 0.015, // all attributes, per level of these relics
  opens: { relics: 51, study: 151, feathers: 501 }, // the wave that brings each system in
  // No upgrade can go past his level, and only habits raise his level. This is what keeps habits in charge.
  cap: { train: (level: number) => level + 2, forge: (level: number) => Math.min(10, 1 + Math.floor(level / 2)), study: (level: number) => Math.min(25, 1 + Math.floor(level / 2)) },
  train: { each: 0.015, cost: 20, grows: 1.4 }, // of its attribute, per lesson
  study: { each: 0.02, enchant: 0.025, gold: 60, grows: 1.6, hours: [0.5, 1, 2, 4, 6, 8, 12, 16, 20, 24], habitHours: 3 },
  mastery: { perDay: 3, step: 1.5, each: 0.04 }, // points a full day gives, shared between the kinds of habit you did
  feathers: { each: 0.03, per: 500, worthIt: 10 },

  gold: { base: 8, power: 0.55, away: 24, startWith: 80, perWave: 0.016, perBoss: 0.12 }, // an hour, growing with power. Clearing waves pays extra hours.
  forgeCost: { poor: 10, common: 20, uncommon: 30, rare: 45, epic: 75, legendary: 120 } as Record<Rarity, number>,
  forgeGrowth: 1.7,

  tokens: [10, 20, 30, 45, 60, 80, 100], // the levels that bring a change token. Only habits raise the level, so only habits earn one.
  swordDays: [7, 30, 100],
  combos: [['Woodcutter', 1], ['Boomerang', 1], ['Whirlwind', 2], ['Needlepoint', 4], ['Skyfall', 6], ['Earthbreaker', 9], ['Moonrise', 12], ['Tempest', 16]] as [string, number][]
}
