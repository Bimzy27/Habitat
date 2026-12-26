import type { Rarity } from './types'

/** Every number that shapes how the game feels. Change them freely: saved days are re-read with the new values. */
export const TUNING = {
  // A full day is worth 100 effort, however many habits it holds, so adding habits is never a way to get ahead.
  fullDay: 100,
  extraDeed: 25, // each session of a "times a week" habit, up to the weekly goal
  extraAlone: 50, // the same, on a day with nothing else planned
  dayCap: 150,
  backfillDays: 7, // how far back late syncs and forgotten ticks still count

  // Momentum: an active day adds one, a missed day takes two. It never drops straight to nothing.
  flame: { max: 10, lose: 2, perDay: 0.05 },
  xpToNext: (level: number) => 60 + 18 * level,

  power: { base: 100, perLevel: 12, setBonus: 0.15, unworn: 0.2, perForge: 0.15 },
  itemPower: { common: 10, rare: 22, epic: 40, legendary: 70 } as Record<Rarity, number>,

  effortPerChest: 120,
  streakDays: [3, 7, 21, 50, 100, 200, 365],
  streakWeeks: [2, 5, 10, 20, 40],
  odds: {
    chest: { common: 52, rare: 31, epic: 13, legendary: 4 },
    streak: { common: 0, rare: 55, epic: 33, legendary: 12 }
  } as Record<'chest' | 'streak', Record<Rarity, number>>,
  firstItem: 'runeblade',
  chestGold: 60, streakGold: 150, bossGold: 80, bossGoldGrows: 1.12, nothingNew: 4, // gold is multiplied when there is nothing left to find

  // Waves. Every tenth is a boss. The realm's boss comes back each time and falls for good on the fiftieth, which is what fills a boss chest.
  // How long one takes: secs x (needed / power) ^ steep. Each wave needs a little more power, so he slows down but never stops.
  wave: { needs: 60, early: 1.0319, earlyTo: 150, grows: 1.00884, secs: 24, steep: 3.3, least: 3, boss: 4, perBoss: 10, perFall: 50, fallsPerRealm: 3 },
  surgeHours: 12, // a full day of habits also pushes him this far ahead on the spot
  // Power for the rest of the day from today's habits, and from momentum
  spirit: { today: 0.5, perFlame: 0.03 },
  opens: { relics: 51, mastery: 101, study: 151, feathers: 501 }, // the wave that brings each system in
  // No upgrade can go past his level, and only habits raise his level. This is what keeps habits in charge.
  cap: { train: (level: number) => level + 2, forge: (level: number) => Math.min(10, 1 + Math.floor(level / 2)), study: (level: number) => Math.min(25, 1 + Math.floor(level / 2)) },
  train: { each: 0.05, cost: 20, grows: 1.4 }, // four tracks that multiply each other
  study: { each: 0.08, gold: 60, grows: 1.6, hours: [0.5, 1, 2, 4, 6, 8, 12, 16, 20, 24], habitHours: 3 },
  mastery: { perDay: 3, step: 1.5, each: 0.03 }, // points a full day gives, shared between the kinds of habit you did
  feathers: { each: 0.03, per: 500, worthIt: 10 },

  gold: { base: 8, power: 0.55, away: 24, startWith: 80, perWave: 0.016, perBoss: 0.12 }, // an hour, growing with power. Clearing waves pays extra hours.
  forgeCost: { common: 30, rare: 60, epic: 110, legendary: 180 } as Record<Rarity, number>,
  forgeGrowth: 1.7,

  swordDays: [7, 30, 100],
  combos: [['Woodcutter', 1], ['Boomerang', 1], ['Whirlwind', 2], ['Needlepoint', 4], ['Skyfall', 6], ['Earthbreaker', 9], ['Moonrise', 12], ['Tempest', 16]] as [string, number][]
}
