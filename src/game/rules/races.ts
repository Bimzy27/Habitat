import type { As } from './types'
import type { Mods } from './stats'
import { pct, tr } from '../../lib/words'

/** Two sides, six peoples each. All names and looks are our own. Ids are saved, here and in the leaderboard, so never rename one:
 *  'dawn' is the Unbroken, 'maw' the Relentless, and 'ogre' the dark elves who took the ogres' place. */
export type Side = 'dawn' | 'maw'
export type RaceId = 'human' | 'dwarf' | 'elf' | 'orc' | 'goblin' | 'ogre' | 'stoneborn' | 'whisker' | 'thornwood' | 'minotaur' | 'troll' | 'hollow'
export const SIDES: Record<Side, { name: string; short: string; motto: string; about: string; mark: string; cry: string }> = {
  dawn: { name: tr('The Unbroken'), short: tr('Unbroken@side'), motto: tr('We keep our word.'), about: tr('Six peoples who bend but never break, one day at a time.'), mark: tr('A greatsword inside a chain without an end. Every link is a day somebody kept their word.'), cry: tr('Keep the chain. Hold the line.') },
  maw: { name: tr('The Relentless'), short: tr('Relentless@side'), motto: tr('We take what is ours.'), about: tr('Six peoples of the burnt lands. Once they start, nothing stops them.'), mark: tr('An iron war skull over two crossed axes. It has bitten through everything that stood in its way.'), cry: tr('No mercy. No excuses. No retreat.') }
}
export interface Race { id: RaceId; side: Side; name: string; about: string; trait: string; does: (m: Mods & { surge: number; gold: number }) => void }
/** Traits are small and worth about the same, so the choice is about taste. */
export const RACES: Race[] = [
  { id: 'human', side: 'dawn', name: tr('Human'), about: tr('Stubborn, hopeful, always moving.'), trait: tr('+{p} all attributes', { p: pct(.01) }), does: m => { m.all *= 1.01 } },
  { id: 'dwarf', side: 'dawn', name: tr('Dwarf'), about: tr('Built like a door. Harder to open.'), trait: tr('+{p} Stamina', { p: pct(.05) }), does: m => { m.attr.sta *= 1.05 } },
  { id: 'elf', side: 'dawn', name: tr('Elf'), about: tr('Quiet feet, long memory.'), trait: tr('+{p} Agility', { p: pct(.05) }), does: m => { m.attr.agi *= 1.05 } },
  { id: 'stoneborn', side: 'dawn', name: tr('Stoneborn'), about: tr('Slow to start. Impossible to stop.'), trait: tr('+{p} Stamina and Intellect', { p: pct(.03) }), does: m => { m.attr.sta *= 1.025; m.attr.int *= 1.025 } },
  { id: 'whisker', side: 'dawn', name: tr('Whisker'), about: tr('Nobody sees them coming. Twice.'), trait: tr('+{p} Agility and +{q} gold', { p: pct(.03), q: pct(.05) }), does: m => { m.attr.agi *= 1.03; m.gold *= 1.05 } },
  { id: 'thornwood', side: 'dawn', name: tr('Thornwood'), about: tr('Grows a little every day. Mind the thorns.'), trait: tr('+{p} Spirit', { p: pct(.05) }), does: m => { m.attr.spi *= 1.05 } },
  { id: 'orc', side: 'maw', name: tr('Orc'), about: tr('Honour first. Then lunch.'), trait: tr('+{p} Strength', { p: pct(.05) }), does: m => { m.attr.str *= 1.05 } },
  { id: 'goblin', side: 'maw', name: tr('Goblin'), about: tr('Small hands, big plans.'), trait: tr('+{p} Intellect and +{q} gold', { p: pct(.03), q: pct(.05) }), does: m => { m.attr.int *= 1.03; m.gold *= 1.05 } },
  { id: 'ogre', side: 'maw', name: tr('Dark elf'), about: tr('A lovely smile. Run.'), trait: tr('+{p} Strength and Stamina', { p: pct(.03) }), does: m => { m.attr.str *= 1.025; m.attr.sta *= 1.025 } },
  { id: 'minotaur', side: 'maw', name: tr('Minotaur'), about: tr('Knows every maze. Walks through the walls.'), trait: tr('+{p} Strength and Agility', { p: pct(.03) }), does: m => { m.attr.str *= 1.025; m.attr.agi *= 1.025 } },
  { id: 'troll', side: 'maw', name: tr('Troll'), about: tr('Late for everything but the fight.'), trait: tr('+{p} Stamina and Spirit', { p: pct(.03) }), does: m => { m.attr.sta *= 1.025; m.attr.spi *= 1.025 } },
  { id: 'hollow', side: 'maw', name: tr('Hollow'), about: tr('Already dead. Still shows up.'), trait: tr('+{p} Intellect', { p: pct(.05) }), does: m => { m.attr.int *= 1.05 } }
]
/** The one each people had before there were two. art/heroes.js says the same (tested). */
export const bornAs = (id?: string): As => id === 'ogre' ? 'f' : 'm'
/** Someone else's people. A newer app may have peoples this one does not know: they stand here as the first of their side. */
export const readRace = (id: unknown, side?: unknown): Race => RACES.find(r => r.id === id) ?? RACES.find(r => r.side === side) ?? RACES[0]
export const raceOf = (id?: string): Race => RACES.find(r => r.id === id) ?? RACES[0]
