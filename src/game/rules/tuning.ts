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
  chestGold: 60, streakGold: 150, bossGold: 400, nothingNew: 4, // gold is multiplied when there is nothing left to find

  // Strength of each boss, worn down by effort x power. See the pace test before changing these.
  bosses: [560, 3000, 8200, 13500, 20000, 31000, 48000],
  bossGrowth: 1.2, // after the last realm the final boss returns, stronger each time

  gold: { base: 6, perPower: 0.02, away: 24, startWith: 80 }, // an hour. A full day doubles the pace.
  forgeCost: { common: 30, rare: 60, epic: 110, legendary: 180 } as Record<Rarity, number>,
  forgeGrowth: 1.7, forgeMax: 10,

  swordDays: [7, 30, 100],
  combos: [['Woodcutter', 1], ['Boomerang', 1], ['Whirlwind', 2], ['Needlepoint', 4], ['Skyfall', 6], ['Earthbreaker', 9], ['Moonrise', 12], ['Tempest', 16]] as [string, number][]
}
