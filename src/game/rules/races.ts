import type { Mods } from './stats'
import type { Item } from './types'
import { pct, tr } from '../../lib/words'

/** Two sides, three peoples each. All names and looks are our own. Ids are saved, here and in the leaderboard, so never rename one:
 *  'dawn' is the Unbroken, 'maw' the Relentless, and 'ogre' the dark elves who took the ogres' place. */
export type Side = 'dawn' | 'maw'
export type RaceId = 'human' | 'dwarf' | 'elf' | 'orc' | 'goblin' | 'ogre'
export const SIDES: Record<Side, { name: string; short: string; motto: string; about: string; mark: string; cry: string }> = {
  dawn: { name: tr('The Unbroken'), short: tr('Unbroken@side'), motto: tr('We keep our word.'), about: tr('Humans, dwarves and elves who bend but never break, one day at a time.'), mark: tr('A greatsword inside a chain without an end. Every link is a day somebody kept their word.'), cry: tr('Keep the chain. Hold the line.') },
  maw: { name: tr('The Relentless'), short: tr('Relentless@side'), motto: tr('We take what is ours.'), about: tr('Orcs, goblins and dark elves of the burnt lands. Once they start, nothing stops them.'), mark: tr('An iron war skull over two crossed axes. It has bitten through everything that stood in its way.'), cry: tr('No mercy. No excuses. No retreat.') }
}
export interface Race { id: RaceId; side: Side; name: string; about: string; trait: string; does: (m: Mods & { surge: number; gold: number }) => void }
/** Traits are small and worth about the same, so the choice is about taste. */
export const RACES: Race[] = [
  { id: 'human', side: 'dawn', name: tr('Human'), about: tr('Stubborn, hopeful, always moving.'), trait: tr('+{p} all attributes', { p: pct(.01) }), does: m => { m.all *= 1.01 } },
  { id: 'dwarf', side: 'dawn', name: tr('Dwarf'), about: tr('Built like a door. Harder to open.'), trait: tr('+{p} Stamina', { p: pct(.05) }), does: m => { m.attr.sta *= 1.05 } },
  { id: 'elf', side: 'dawn', name: tr('Elf'), about: tr('Quiet feet, long memory.'), trait: tr('+{p} Agility', { p: pct(.05) }), does: m => { m.attr.agi *= 1.05 } },
  { id: 'orc', side: 'maw', name: tr('Orc'), about: tr('Honour first. Then lunch.'), trait: tr('+{p} Strength', { p: pct(.05) }), does: m => { m.attr.str *= 1.05 } },
  { id: 'goblin', side: 'maw', name: tr('Goblin'), about: tr('Small hands, big plans.'), trait: tr('+{p} Intellect and +{q} gold', { p: pct(.03), q: pct(.05) }), does: m => { m.attr.int *= 1.03; m.gold *= 1.05 } },
  { id: 'ogre', side: 'maw', name: tr('Dark elf'), about: tr('A lovely smile. Run.'), trait: tr('+{p} Strength and Stamina', { p: pct(.03) }), does: m => { m.attr.str *= 1.025; m.attr.sta *= 1.025 } }
]
export const raceOf = (id?: string): Race => RACES.find(r => r.id === id) ?? RACES[0]

/** How he fights. It is never chosen or saved: what he holds decides, and each way leans on other attributes. The five weights always add up to five. */
export type StyleId = 'heavy' | 'shield' | 'swift' | 'bow' | 'staff'
export interface Style { id: StyleId; name: string; arms: string; about: string; lean: Record<'str' | 'agi' | 'sta' | 'int' | 'spi', number>; ap: number; sp: number; loves: string }
export const STYLES: Style[] = [
  { id: 'heavy', name: tr('Vanguard'), arms: tr('Any two-handed blade, axe or mace'), about: tr('Two hands, one enormous weapon.'), loves: tr('Strength'), lean: { str: 1.5, agi: .9, sta: 1, int: .7, spi: .9 }, ap: 1.2, sp: .5 },
  { id: 'shield', name: tr('Sentinel'), arms: tr('One weapon and a shield'), about: tr('Weapon and shield. Nothing gets past.'), loves: tr('Stamina'), lean: { str: 1.2, agi: .8, sta: 1.5, int: .6, spi: .9 }, ap: 1, sp: .5 },
  { id: 'swift', name: tr('Duelist'), arms: tr('One weapon, no shield'), about: tr('Light blades, quick hands.'), loves: tr('Agility'), lean: { str: 1, agi: 1.5, sta: .9, int: .7, spi: .9 }, ap: 1.2, sp: .5 },
  { id: 'bow', name: tr('Ranger'), arms: tr('Bow or crossbow'), about: tr('Strikes first, from far away.'), loves: tr('Agility'), lean: { str: .8, agi: 1.5, sta: .9, int: .8, spi: 1 }, ap: 1.2, sp: .5 },
  { id: 'staff', name: tr('Arcanist'), arms: tr('Staff or wand'), about: tr('Fire, frost and falling stars.'), loves: tr('Intellect'), lean: { str: .6, agi: .75, sta: 1, int: 1.5, spi: 1.15 }, ap: .4, sp: 1.2 }
]
export const styleById = (id?: string) => STYLES.find(s => s.id === id) ?? STYLES[0]
export function styleOf(weapon?: Item, off?: Item): Style {
  const t = weapon?.type
  return styleById(t === 'Bow' || t === 'Crossbow' ? 'bow' : t === 'Staff' || t === 'Wand' ? 'staff' : off?.type === 'Shield' ? 'shield' : weapon && !weapon.two ? 'swift' : 'heavy')
}
