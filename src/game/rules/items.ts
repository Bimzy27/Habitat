import type { Item, ItemSlot, Kind, Rarity, Slot } from './types'
import type { Attr, Build, School } from './stats'
import { pct, tr } from '../../lib/words'
import type { Gift } from './types'

// Ids match the drawings in ../art/gear.js and are saved in people's data, so never rename one.
export const REALMS = [
  { name: tr('Dawnwood'), bosses: [tr('Bramble'), tr('The Tusked One'), tr('Old Mossback')], set: tr('Woodwarden'), school: 'nature' as School }, { name: tr('Tidefall'), bosses: [tr('Saltjaw'), tr('The Pale Diver'), tr('The Undertow')], set: tr('Deepdiver'), school: 'frost' as School }, { name: tr('Dustreach'), bosses: [tr('Rattlebones'), tr('The Sun Eater'), tr('Bonepicker')], set: tr('Sunbleached'), school: 'fire' as School }, { name: tr('Gloamhollow'), bosses: [tr('Sporeling King'), tr('The Damp'), tr('Mother Morel')], set: tr('Sporekeeper'), school: 'shadow' as School },
  { name: tr('Frostspire'), bosses: [tr('Icemaw'), tr('The White Hush'), tr('The Long Winter')], set: tr('Longwinter'), school: 'frost' as School }, { name: tr('Cinder'), bosses: [tr('Slagfist'), tr('The Bellows'), tr('The Kiln King')], set: tr('Kilnforged'), school: 'fire' as School }, { name: tr('Last Eclipse'), bosses: [tr('The Hollow Star'), tr('Dusk'), tr('Your Shadow')], set: tr('Eclipsed'), school: 'arcane' as School }
]
const p = (n: number) => ({ p: pct(n / 100) })
/** The same said with signs: how much, and what it is good for (`GIFTS` in ui/Signs.tsx). */
const up = (each: number, ...to: Gift[]) => (n: number) => ({ by: `+${pct(n * each / 100)}`, to })
/** Relics fall from bosses. A second one of the same kind raises its level. */
export const RELICS = [
  { id: 'heart', name: tr('Ember Heart'), short: up(2.5, 'attrs'), effect: (n: number) => tr('+{p} all attributes', p(n * 2.5)) }, { id: 'stone', name: tr('Whetstone'), short: up(3, 'gear'), effect: (n: number) => tr('+{p} stats from gear', p(n * 3)) }, { id: 'tooth', name: tr("Giant's Tooth"), short: up(10, 'boss'), effect: (n: number) => tr('+{p} power against bosses', p(n * 10)) },
  { id: 'horn', name: tr('War Horn'), short: up(1.5, 'attrs', 'fullday'), effect: (n: number) => tr('+{p} attributes on a full day', p(n * 1.5)) }, { id: 'glass', name: tr('Hourglass'), short: up(10, 'habits', 'push'), effect: (n: number) => tr('Habits push you {p} further', p(n * 10)) }, { id: 'quill', name: tr('Owl Quill'), short: up(4, 'xp'), effect: (n: number) => tr('+{p} XP', p(n * 4)) },
  { id: 'coin', name: tr("Miser's Coin"), short: up(10, 'gold'), effect: (n: number) => tr('+{p} gold', p(n * 10)) }, { id: 'lantern', name: tr('Camp Lantern'), short: (n: number) => ({ by: `+${tr('{n} h', { n: Math.min(24, n * 2) })}`, to: ['away'] as Gift[] }), effect: (n: number) => tr('Fights alone {n} hours longer', { n: Math.min(24, n * 2) }) }, { id: 'clover', name: tr('Iron Clover'), short: (n: number) => ({ by: `+${n}`, to: ['odds'] as Gift[] }), effect: (n: number) => tr('Better odds in chests, step {n}', { n }) }
]
/** What gold buys from the trainer. Each trains one attribute. The ids are saved, the names are not. */
export const TRACKS: { id: string; name: string; attrs: Attr[] }[] = [{ id: 'might', name: tr('Weapon drills'), attrs: ['str'] }, { id: 'speed', name: tr('Footwork'), attrs: ['agi'] }, { id: 'vigour', name: tr('Conditioning'), attrs: ['sta'] }, { id: 'focus', name: tr('Meditation'), attrs: ['int', 'spi'] }]
/** The workshop, worked on one at a time. The ids are saved, the names are not. */
export const TOPICS = [
  { id: 'blade', name: tr('Enchanting'), short: up(2.5, 'attrs'), effect: (n: number) => tr('+{p} all attributes', p(n * 2.5)) }, { id: 'smith', name: tr('Blacksmithing'), short: up(2, 'gear'), effect: (n: number) => tr('+{p} stats from gear', p(n * 2)) }, { id: 'lore', name: tr('Alchemy'), short: up(10, 'boss'), effect: (n: number) => tr('+{p} power against bosses', p(n * 10)) },
  { id: 'breath', name: tr('Banner weaving'), short: up(10, 'habits', 'push'), effect: (n: number) => tr('Habits push you {p} further', p(n * 10)) }, { id: 'trade', name: tr('Trading'), short: up(10, 'gold'), effect: (n: number) => tr('+{p} gold', p(n * 10)) }
]
/** Which attribute each kind of habit builds, for good. */
export const BUILDS_UP: Record<Kind, Attr> = { gym: 'str', stretch: 'agi', move: 'sta', food: 'sta', focus: 'int', water: 'spi', rest: 'spi' }
export const KINDS: Record<Kind, string> = { gym: tr('Lifting@training'), stretch: tr('Suppleness@training'), move: tr('Endurance@training'), food: tr('Nourishment@training'), focus: tr('Discipline@training'), water: tr('Clarity@training'), rest: tr('Rest@training') }
export const FROM: Record<Kind, string> = { stretch: tr('Stretching'), gym: tr('Gym days'), move: tr('Steps and cardio'), food: tr('Logging meals'), water: tr('Drinking water'), rest: tr('Sleep and rest'), focus: tr('All other habits') }

/** Every place on the character sheet, in the order it is laid out: left column, right column, bottom row. */
export const DOLL: { left: Slot[]; right: Slot[]; low: Slot[] } = { left: ['head', 'neck', 'shoulder', 'back', 'body', 'wrist'], right: ['hands', 'waist', 'legs', 'feet', 'ring1', 'ring2'], low: ['trinket1', 'weapon', 'ranged', 'magic', 'off', 'trinket2'] }
export const POSITIONS: Slot[] = [...DOLL.left, ...DOLL.right, ...DOLL.low]
export const SLOTS: Record<Slot, string> = { head: tr('Head@slot'), neck: tr('Neck@slot'), shoulder: tr('Shoulder@slot'), back: tr('Back@slot'), body: tr('Chest@slot'), wrist: tr('Wrist@slot'), hands: tr('Hands@slot'), waist: tr('Waist@slot'), legs: tr('Legs@slot'), feet: tr('Feet@slot'), ring1: tr('Finger@slot'), ring2: tr('Finger@slot'), trinket1: tr('Trinket@slot'), trinket2: tr('Trinket@slot'), weapon: tr('Melee@stance'), ranged: tr('Ranged@stance'), magic: tr('Magic@stance'), off: tr('Off hand@slot') }
export const NOUN: Record<ItemSlot, string> = { head: tr('Head@slot'), neck: tr('Neck@slot'), shoulder: tr('Shoulder@slot'), back: tr('Back@slot'), body: tr('Chest@slot'), wrist: tr('Wrist@slot'), hands: tr('Hands@slot'), waist: tr('Waist@slot'), legs: tr('Legs@slot'), feet: tr('Feet@slot'), ring: tr('Finger@slot'), trinket: tr('Trinket@slot'), weapon: tr('Melee weapon@slot'), ranged: tr('Ranged weapon@slot'), magic: tr('Magic weapon@slot'), off: tr('Off hand@slot') }
export const slotsFor = (i: { slot: ItemSlot }): Slot[] => i.slot === 'ring' ? ['ring1', 'ring2'] : i.slot === 'trinket' ? ['trinket1', 'trinket2'] : [i.slot]
export const itemSlot = (s: Slot): ItemSlot => s.replace(/\d$/, '') as ItemSlot
/** How much of a full item's points each slot carries. */
export const WEIGHT: Record<ItemSlot, number> = { weapon: 1, ranged: 1, magic: 1, head: 1, body: 1, legs: 1, shoulder: .75, hands: .75, waist: .75, feet: .75, back: .55, wrist: .55, neck: .55, ring: .55, off: .55, trinket: .7 }
/** What a new hero stands there in. Everyone owns these, so these six places are never quite bare. The screen that creates him shows it. */
export const STARTER: Partial<Record<Slot, string>> = { weapon: 'club', ranged: 'bo-bent', magic: 'st-twig', body: 'rags', legs: 'le-rags', feet: 'fe-rags' }
export const RARITIES: Rarity[] = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary']
/** What an item is made of or what kind it is. The rules go by the English word, so it is only turned into another language to be shown. */
export const TYPE: Record<string, string> = { Amulet: tr('Amulet@item'), Axe: tr('Axe@item'), Back: tr('Back@slot'), Bow: tr('Bow@item'), Cloak: tr('Cloak@item'), Cloth: tr('Cloth@item'), Crossbow: tr('Crossbow@item'), Dagger: tr('Dagger@item'), 'Held in off hand': tr('Held in off hand@item'), Leather: tr('Leather@item'), Mace: tr('Mace@item'), Mail: tr('Mail@item'), Plate: tr('Plate@item'), Ring: tr('Ring@item'), Shield: tr('Shield@item'), Staff: tr('Staff@item'), Sword: tr('Sword@item'), Trinket: tr('Trinket@item'), Wand: tr('Wand@item') }

type Row = [id: string, name: string, rarity: Rarity, build: Build, type: string, realm?: number, more?: Partial<Item>]
const TWO = { two: true }, list = (slot: ItemSlot, rows: Row[]): Item[] => rows.map(([id, name, rarity, build, type, realm, more]) => ({ id, slot, name, rarity, build, type, realm, ...more }))
/** Ids match the drawings in ../art and are saved in people's data, so never rename one. All of them are our own inventions. */
export const ITEMS: Item[] = [
  ...list('weapon', [
    ['club', tr('Wooden Club'), 'poor', 'balanced', 'Mace', undefined, { note: tr('It was a branch this morning.') }],
    ['knight', tr('Militia Sword'), 'common', 'balanced', 'Sword'], ['breaker', tr('Quarry Hammer'), 'common', 'might', 'Mace', undefined, TWO], ['cleaver', tr('Slab Cleaver'), 'uncommon', 'might', 'Axe'], ['runeblade', tr('Runeblade'), 'rare', 'mystic', 'Sword', undefined, { two: true, note: tr('It hums when you keep your word.') }], ['petal', tr('Nightpetal'), 'rare', 'swift', 'Sword'], ['bell', tr('Temple Bell'), 'rare', 'mender', 'Mace', undefined, TWO],
    ['storm', tr('Stormsplitter'), 'epic', 'duelist', 'Sword', undefined, { proc: [tr('Chance on hit: calls down lightning.'), .03] }], ['soul', tr('Gravethirst'), 'epic', 'mystic', 'Sword', undefined, { proc: [tr('Chance on hit: drinks a little of the enemy’s life.'), .03] }], ['lion', tr('Pridebreaker'), 'epic', 'war', 'Sword', undefined, TWO],
    ['dragon', tr('Dragonfang'), 'legendary', 'war', 'Sword', undefined, { two: true, proc: [tr('Chance on hit: breathes a cone of fire.'), .04] }], ['meteor', tr('Fallen Star'), 'legendary', 'might', 'Mace', undefined, { two: true, proc: [tr('Chance on hit: a falling star strikes the ground.'), .04] }], ['dawn', tr('Dawnbringer'), 'legendary', 'balanced', 'Sword', undefined, { two: true, proc: [tr('Chance on hit: a burst of first light.'), .04], note: tr('For those who got up anyway.') }],
    ['ax-wood', tr("Forester's Axe"), 'common', 'might', 'Axe', undefined, TWO], ['ax-doom', tr('Moonreaver'), 'epic', 'war', 'Axe', undefined, TWO], ['da-shiv', tr('Alley Shiv'), 'common', 'swift', 'Dagger'], ['da-viper', tr('Viper Fang'), 'epic', 'duelist', 'Dagger', undefined, { proc: [tr('Chance on hit: poisons the enemy.'), .03] }],
    ['thorn', tr('Thornblade'), 'uncommon', 'swift', 'Sword', 0], ['anchor', tr('Drowned Anchor'), 'rare', 'might', 'Mace', 1, TWO], ['jaw', tr('Wyrmjaw'), 'rare', 'duelist', 'Sword', 2], ['maul', tr('Rotcap Maul'), 'epic', 'sage', 'Mace', 3, TWO], ['fang', tr("Winter's Fang"), 'epic', 'swift', 'Sword', 4], ['kiln', tr('Kiln Hammer'), 'legendary', 'war', 'Mace', 5, { two: true, proc: [tr('Chance on hit: scatters burning coals.'), .04] }], ['black', tr('Black Sun'), 'legendary', 'mystic', 'Sword', 6, { two: true, proc: [tr('Chance on hit: the light goes out for a moment.'), .04] }]
  ]),
  ...list('ranged', [
    ['bo-bent', tr('Bent Branch'), 'poor', 'balanced', 'Bow', undefined, { two: true, note: tr('It bends. It has to do for now.') }],
['bo-short', tr('Ash Shortbow'), 'common', 'hunter', 'Bow', undefined, TWO], ['bo-long', tr('Longbow of the Heights'), 'rare', 'hunter', 'Bow', undefined, TWO], ['bo-cross', tr('Siege Crossbow'), 'epic', 'war', 'Crossbow', undefined, { two: true, proc: [tr('Chance on hit: the bolt goes straight through.'), .03] }], ['bo-wind', tr('Windsong'), 'epic', 'swift', 'Bow', undefined, TWO], ['bo-star', tr('Starfall Bow'), 'legendary', 'hunter', 'Bow', undefined, { two: true, proc: [tr('Chance on hit: a handful of stars comes down.'), .04] }]
  ]),
  ...list('magic', [
    ['st-twig', tr('Crooked Stick'), 'poor', 'balanced', 'Staff', undefined, { two: true, note: tr('Mostly a stick. A little bit magic.') }],
    ['st-oak', tr('Gnarled Staff'), 'common', 'sage', 'Staff', undefined, TWO], ['st-moon', tr('Moonlit Staff'), 'rare', 'mystic', 'Staff', undefined, TWO], ['st-ember', tr('Emberheart Staff'), 'epic', 'mystic', 'Staff', undefined, { two: true, proc: [tr('Chance on hit: the target burns.'), .03] }], ['st-tree', tr('Branch of the First Tree'), 'legendary', 'sage', 'Staff', undefined, { two: true, proc: [tr('Chance on hit: roots and thorns.'), .04], note: tr('Plant something today.') }], ['wd-spark', tr('Spark Wand'), 'uncommon', 'mystic', 'Wand'], ['wd-void', tr('Wand of Quiet Stars'), 'epic', 'sage', 'Wand']
  ]),
  ...list('head', [
    ['visor', tr('Dented Pot Helm'), 'common', 'guard', 'Plate'], ['viking', tr('Horned Helm'), 'uncommon', 'might', 'Mail'], ['hood', tr('Shadow Hood'), 'rare', 'swift', 'Leather'], ['wizard', tr('Stargazer Hat'), 'rare', 'mystic', 'Cloth'], ['crown', tr("King's Crown"), 'epic', 'balanced', 'Plate'], ['dragonhelm', tr('Dragon Helm'), 'legendary', 'war', 'Plate'],
    ['antler', tr('Antler Helm'), 'uncommon', 'hunter', 'Leather', 0], ['abyss', tr('Abyss Helm'), 'rare', 'guard', 'Mail', 1], ['skull', tr('Beast Skull'), 'rare', 'might', 'Leather', 2], ['rotcap', tr('Rotcap'), 'epic', 'sage', 'Cloth', 3], ['icecrown', tr('Rimecrown'), 'epic', 'calm', 'Mail', 4], ['ember', tr('Ember Helm'), 'legendary', 'war', 'Plate', 5], ['sun', tr('Halo of the Eclipse'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('body', [
    ['rags', tr('Tattered Rags'), 'poor', 'balanced', 'Cloth', undefined, { note: tr('Everyone starts somewhere.') }],
    ['squire', tr('Padded Jack'), 'common', 'balanced', 'Mail'], ['shadow', tr('Shadow Leathers'), 'rare', 'swift', 'Leather'], ['paladin', tr('Lightsworn Plate'), 'epic', 'guard', 'Plate'], ['scales', tr('Dragonscale'), 'legendary', 'war', 'Mail'],
    ['bark', tr('Bark Plate'), 'uncommon', 'hardy', 'Leather', 0], ['tidemail', tr('Tidemail'), 'rare', 'guard', 'Mail', 1], ['nomad', tr('Nomad Wraps'), 'rare', 'duelist', 'Leather', 2], ['spore', tr('Blight Robes'), 'epic', 'sage', 'Cloth', 3], ['wolf', tr('Wolf Furs'), 'epic', 'hardy', 'Mail', 4], ['molten', tr('Molten Plate'), 'legendary', 'might', 'Plate', 5], ['starrobe', tr('Star Robes'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('back', [
    ['traveller', tr("Traveller's Cape"), 'common', 'hardy', 'Cloak'], ['twin', tr('Twin Blades'), 'rare', 'duelist', 'Back'], ['royal', tr('Royal Mantle'), 'rare', 'balanced', 'Cloak'], ['seraph', tr('Seraph Wings'), 'epic', 'mender', 'Back'], ['wings', tr('Dragon Wings'), 'legendary', 'war', 'Back'],
    ['leaf', tr('Leaf Mantle'), 'uncommon', 'hunter', 'Cloak', 0], ['manta', tr('Manta Cloak'), 'rare', 'hardy', 'Cloak', 1], ['banner', tr('War Banner'), 'rare', 'war', 'Back', 2], ['jar', tr('Soul Jar'), 'epic', 'mystic', 'Back', 3], ['icicle', tr('Icicle Cloak'), 'epic', 'calm', 'Cloak', 4], ['flame', tr('Burning Cloak'), 'legendary', 'might', 'Cloak', 5], ['blades', tr('Blade Wings'), 'legendary', 'duelist', 'Back', 6]
  ]),
  ...list('shoulder', [
    ['sh-pads', tr('Padded Mantle'), 'common', 'balanced', 'Cloth'], ['sh-hide', tr("Trapper's Spaulders"), 'uncommon', 'swift', 'Leather'], ['sh-iron', tr('Bulwark Pauldrons'), 'uncommon', 'guard', 'Plate'], ['sh-rune', tr('Runed Mantle'), 'rare', 'mystic', 'Cloth'], ['sh-lion', tr('Lionhead Pauldrons'), 'rare', 'might', 'Plate'], ['sh-storm', tr('Stormcaller Spaulders'), 'epic', 'duelist', 'Mail'], ['sh-dragon', tr('Wyrmgate Pauldrons'), 'legendary', 'war', 'Plate', undefined, { note: tr('Doorways are a problem.') }],
    ['sh-wood', tr('Woodwarden Spaulders'), 'uncommon', 'hunter', 'Leather', 0], ['sh-tide', tr('Deepdiver Pauldrons'), 'rare', 'guard', 'Mail', 1], ['sh-dust', tr('Sunbleached Spaulders'), 'rare', 'might', 'Leather', 2], ['sh-gloam', tr('Sporekeeper Mantle'), 'epic', 'sage', 'Cloth', 3], ['sh-frost', tr('Longwinter Pauldrons'), 'epic', 'hardy', 'Mail', 4], ['sh-cinder', tr('Kilnforged Pauldrons'), 'legendary', 'war', 'Plate', 5], ['sh-eclipse', tr('Eclipsed Mantle'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('hands', [
    ['ha-wraps', tr('Linen Handwraps'), 'common', 'balanced', 'Cloth'], ['ha-hide', tr("Trapper's Gloves"), 'uncommon', 'swift', 'Leather'], ['ha-iron', tr('Bulwark Gauntlets'), 'uncommon', 'guard', 'Plate'], ['ha-rune', tr('Runed Gloves'), 'rare', 'mystic', 'Cloth'], ['ha-lion', tr('Pridelord Gauntlets'), 'rare', 'might', 'Plate'], ['ha-giant', tr('Giantgrip Gauntlets'), 'epic', 'war', 'Plate'],
    ['ha-wood', tr('Woodwarden Grips'), 'uncommon', 'hunter', 'Leather', 0], ['ha-tide', tr('Deepdiver Gauntlets'), 'rare', 'guard', 'Mail', 1], ['ha-dust', tr('Sunbleached Grips'), 'rare', 'duelist', 'Leather', 2], ['ha-gloam', tr('Sporekeeper Gloves'), 'epic', 'sage', 'Cloth', 3], ['ha-frost', tr('Longwinter Gauntlets'), 'epic', 'hardy', 'Mail', 4], ['ha-cinder', tr('Kilnforged Gauntlets'), 'legendary', 'might', 'Plate', 5], ['ha-eclipse', tr('Eclipsed Gloves'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('wrist', [
    ['wr-cord', tr('Knotted Cords'), 'common', 'balanced', 'Cloth'], ['wr-hide', tr("Trapper's Bracers"), 'uncommon', 'swift', 'Leather'], ['wr-iron', tr('Bulwark Vambraces'), 'rare', 'guard', 'Plate'], ['wr-rune', tr('Runed Cuffs'), 'rare', 'mystic', 'Cloth'],
    ['wr-wood', tr('Woodwarden Bracers'), 'uncommon', 'hunter', 'Leather', 0], ['wr-tide', tr('Deepdiver Bracers'), 'rare', 'guard', 'Mail', 1], ['wr-dust', tr('Sunbleached Bracers'), 'rare', 'might', 'Leather', 2], ['wr-gloam', tr('Sporekeeper Cuffs'), 'epic', 'calm', 'Cloth', 3], ['wr-frost', tr('Longwinter Bracers'), 'epic', 'hardy', 'Mail', 4], ['wr-cinder', tr('Kilnforged Vambraces'), 'legendary', 'war', 'Plate', 5], ['wr-eclipse', tr('Eclipsed Cuffs'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('waist', [
    ['wa-rope', tr('Rope Belt'), 'common', 'balanced', 'Cloth'], ['wa-hide', tr("Trapper's Belt"), 'uncommon', 'swift', 'Leather'], ['wa-iron', tr('Bulwark Girdle'), 'uncommon', 'guard', 'Plate'], ['wa-champ', tr("Champion's Girdle"), 'epic', 'might', 'Plate'],
    ['wa-wood', tr('Woodwarden Belt'), 'uncommon', 'hunter', 'Leather', 0], ['wa-tide', tr('Deepdiver Girdle'), 'rare', 'guard', 'Mail', 1], ['wa-dust', tr('Sunbleached Belt'), 'rare', 'duelist', 'Leather', 2], ['wa-gloam', tr('Sporekeeper Cord'), 'epic', 'sage', 'Cloth', 3], ['wa-frost', tr('Longwinter Girdle'), 'epic', 'hardy', 'Mail', 4], ['wa-cinder', tr('Kilnforged Girdle'), 'legendary', 'might', 'Plate', 5], ['wa-eclipse', tr('Eclipsed Cord'), 'legendary', 'calm', 'Cloth', 6]
  ]),
  ...list('legs', [
    ['le-rags', tr('Torn Breeches'), 'poor', 'balanced', 'Cloth'], ['le-wool', tr('Wool Trousers'), 'common', 'balanced', 'Cloth'], ['le-hide', tr("Trapper's Leggings"), 'uncommon', 'swift', 'Leather'], ['le-iron', tr('Bulwark Legplates'), 'uncommon', 'guard', 'Plate'], ['le-rune', tr('Runed Leggings'), 'rare', 'mystic', 'Cloth'], ['le-lion', tr('Pridelord Legplates'), 'epic', 'might', 'Plate'],
    ['le-wood', tr('Woodwarden Leggings'), 'uncommon', 'hunter', 'Leather', 0], ['le-tide', tr('Deepdiver Legguards'), 'rare', 'guard', 'Mail', 1], ['le-dust', tr('Sunbleached Leggings'), 'rare', 'might', 'Leather', 2], ['le-gloam', tr('Sporekeeper Leggings'), 'epic', 'sage', 'Cloth', 3], ['le-frost', tr('Longwinter Legguards'), 'epic', 'hardy', 'Mail', 4], ['le-cinder', tr('Kilnforged Legplates'), 'legendary', 'war', 'Plate', 5], ['le-eclipse', tr('Eclipsed Leggings'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('feet', [
    ['fe-rags', tr('Foot Wraps'), 'poor', 'balanced', 'Cloth'], ['fe-shoes', tr('Worn Shoes'), 'common', 'balanced', 'Cloth'], ['fe-hide', tr("Trapper's Boots"), 'uncommon', 'swift', 'Leather'], ['fe-iron', tr('Bulwark Sabatons'), 'uncommon', 'guard', 'Plate'], ['fe-rune', tr('Runed Slippers'), 'rare', 'calm', 'Cloth'], ['fe-road', tr('Boots of the Long Road'), 'epic', 'hardy', 'Leather', undefined, { note: tr('Ten thousand steps, and then the next one.') }],
    ['fe-wood', tr('Woodwarden Boots'), 'uncommon', 'hunter', 'Leather', 0], ['fe-tide', tr('Deepdiver Boots'), 'rare', 'guard', 'Mail', 1], ['fe-dust', tr('Sunbleached Boots'), 'rare', 'duelist', 'Leather', 2], ['fe-gloam', tr('Sporekeeper Slippers'), 'epic', 'calm', 'Cloth', 3], ['fe-frost', tr('Longwinter Boots'), 'epic', 'hardy', 'Mail', 4], ['fe-cinder', tr('Kilnforged Sabatons'), 'legendary', 'might', 'Plate', 5], ['fe-eclipse', tr('Eclipsed Slippers'), 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('neck', [['ne-tooth', tr('Wolf Tooth Necklace'), 'common', 'might', 'Amulet'], ['ne-moon', tr('Moonstone Pendant'), 'uncommon', 'calm', 'Amulet'], ['ne-eye', tr('Eye of the Watcher'), 'rare', 'duelist', 'Amulet'], ['ne-heart', tr('Deepstone Heart'), 'epic', 'hardy', 'Amulet'], ['ne-star', tr('Choker of the First Star'), 'epic', 'mystic', 'Amulet'], ['ne-oath', tr('Medallion of Kept Promises'), 'legendary', 'balanced', 'Amulet', undefined, { note: tr('Every link is a day you showed up.') }]]),
  ...list('ring', [['ri-copper', tr('Copper Band'), 'common', 'balanced', 'Ring'], ['ri-bone', tr('Bone Ring'), 'common', 'hardy', 'Ring'], ['ri-jade', tr('Jade Loop'), 'uncommon', 'swift', 'Ring'], ['ri-signet', tr('Captain’s Signet'), 'uncommon', 'guard', 'Ring'], ['ri-rune', tr('Runed Ring'), 'rare', 'mystic', 'Ring'], ['ri-blood', tr('Bloodstone Band'), 'rare', 'might', 'Ring'], ['ri-tide', tr('Ring of Still Water'), 'epic', 'calm', 'Ring'], ['ri-serpent', tr('Coiled Serpent'), 'epic', 'duelist', 'Ring'], ['ri-sun', tr('Band of the Undying Sun'), 'legendary', 'war', 'Ring']]),
  ...list('trinket', [
    ['tr-dice', tr('Lucky Bones'), 'uncommon', 'duelist', 'Trinket'], ['tr-drum', tr('War Drum'), 'uncommon', 'war', 'Trinket'], ['tr-eye', tr('Frog in a Jar'), 'rare', 'hardy', 'Trinket', undefined, { note: tr('Ribbit.') }], ['tr-orb', tr('Swirling Orb'), 'rare', 'mystic', 'Trinket'], ['tr-idol', tr('Idol of the Old Bear'), 'epic', 'guard', 'Trinket'], ['tr-watch', tr('Stopped Pocket Watch'), 'epic', 'sage', 'Trinket', undefined, { note: tr('Right twice a day. You only need it once.') }], ['tr-phoenix', tr('Phoenix Ember'), 'legendary', 'balanced', 'Trinket', undefined, { proc: [tr('Use: rises again, brighter.'), .03] }]
  ]),
  ...list('off', [
    ['of-plank', tr('Plank Shield'), 'common', 'hardy', 'Shield'], ['of-round', tr('Ironbound Buckler'), 'uncommon', 'guard', 'Shield'], ['of-tome', tr("Apprentice's Tome"), 'uncommon', 'mystic', 'Held in off hand'], ['of-kite', tr('Kite Shield of the Watch'), 'rare', 'guard', 'Shield'], ['of-lamp', tr('Spirit Lamp'), 'rare', 'calm', 'Held in off hand'], ['of-lion', tr('Lionguard Bulwark'), 'epic', 'guard', 'Shield'], ['of-skull', tr('Whispering Skull'), 'epic', 'mystic', 'Held in off hand'], ['of-aegis', tr('Aegis of the Dawn'), 'legendary', 'guard', 'Shield'],
    ['of-dirk', tr('Parrying Dirk'), 'uncommon', 'swift', 'Dagger'], ['of-claw', tr('Raptor Claw'), 'rare', 'duelist', 'Dagger'], ['of-kris', tr('Serpent Kris'), 'epic', 'swift', 'Dagger']
  ])
]
export const ITEM: Record<string, Item> = Object.fromEntries(ITEMS.map(i => [i.id, i]))
