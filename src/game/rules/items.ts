import type { Item, ItemSlot, Kind, Rarity, Slot } from './types'
import type { Attr, Build, School } from './stats'
import { pct, tr } from '../../lib/words'
import type { Gift } from './types'

// Ids match the drawings in ../art/gear.js and are saved in people's data, so never rename one.
export const REALMS = [
  { name: tr('Dawnwood'), bosses: [tr('Bramble'), tr('The Tusked One'), tr('Old Mossback')], set: tr('Woodwarden'), school: 'nature' as School }, { name: tr('Tidefall'), bosses: [tr('Saltjaw'), tr('The Pale Diver'), tr('The Undertow')], set: tr('Deepdiver'), school: 'frost' as School }, { name: tr('Dustreach'), bosses: [tr('Rattlebones'), tr('The Sun Eater'), tr('Bonepicker')], set: tr('Sunbleached'), school: 'fire' as School }, { name: tr('Gloamhollow'), bosses: [tr('Sporeling King'), tr('The Damp'), tr('Mother Morel')], set: tr('Sporekeeper'), school: 'shadow' as School },
  { name: tr('Frostspire'), bosses: [tr('Icemaw'), tr('The White Hush'), tr('The Long Winter')], set: tr('Longwinter'), school: 'frost' as School }, { name: tr('Cinder'), bosses: [tr('Slagfist'), tr('The Bellows'), tr('The Kiln King')], set: tr('Kilnforged'), school: 'fire' as School }, { name: tr('Last Eclipse'), bosses: [tr('The Hollow Star'), tr('Dusk'), tr('Your Shadow')], set: tr('Eclipsed'), school: 'arcane' as School }
]
export const p = (n: number) => ({ p: pct(n / 100) })
/** The same said with signs: how much, and what it is good for (`GIFTS` in ui/Signs.tsx). */
export const up = (each: number, ...to: Gift[]) => (n: number) => ({ by: `+${pct(n * each / 100)}`, to })
/** How much likelier an Iron Clover makes each quality than the one below it, in the chests from habits. */
export const CLOVER = .08
/** Relics fall from bosses. A second one of the same kind raises its level. note: the small line under what it does. */
export const RELICS = [
  { id: 'heart', name: tr('Ember Heart'), short: up(2.5, 'attrs'), effect: (n: number) => tr('+{p} all attributes', p(n * 2.5)) }, { id: 'stone', name: tr('Whetstone'), short: up(3, 'gear'), effect: (n: number) => tr('+{p} stats from gear', p(n * 3)) }, { id: 'tooth', name: tr("Giant's Tooth"), short: up(10, 'boss'), effect: (n: number) => tr('+{p} power against bosses', p(n * 10)) },
  { id: 'horn', name: tr('War Horn'), short: up(1.5, 'attrs', 'fullday'), effect: (n: number) => tr('+{p} attributes on a full day', p(n * 1.5)) }, { id: 'glass', name: tr('Hourglass'), short: up(10, 'habits', 'push'), effect: (n: number) => tr('Habits push you {p} further', p(n * 10)) }, { id: 'quill', name: tr('Owl Quill'), short: up(4, 'xp'), effect: (n: number) => tr('+{p} XP', p(n * 4)) },
  { id: 'coin', name: tr("Miser's Coin"), short: up(10, 'gold'), effect: (n: number) => tr('+{p} gold', p(n * 10)) }, { id: 'lantern', name: tr('Camp Lantern'), short: (n: number) => ({ by: `+${tr('{n} h', { n: Math.min(24, n * 2) })}`, to: ['away'] as Gift[] }), effect: (n: number) => tr('Fights alone {n} hours longer', { n: Math.min(24, n * 2) }) }, { id: 'clover', name: tr('Iron Clover'), short: up(CLOVER * 100, 'odds'), effect: () => tr('Chests from your habits hold better items more often'), note: (n: number) => tr('+{p} for each quality above common', p(n * CLOVER * 100)) }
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
['bo-short', tr('Ash Shortbow'), 'common', 'hunter', 'Bow', undefined, TWO], ['bo-long', tr('Longbow of the Heights'), 'rare', 'hunter', 'Bow', undefined, TWO], ['bo-cross', tr('Siege Crossbow'), 'epic', 'war', 'Crossbow', undefined, { two: true, proc: [tr('Chance on hit: the bolt goes straight through.'), .03] }], ['bo-wind', tr('Windsong'), 'epic', 'swift', 'Bow', undefined, TWO], ['bo-star', tr('Starfall Bow'), 'legendary', 'hunter', 'Bow', undefined, { two: true, proc: [tr('Chance on hit: a handful of stars comes down.'), .04] }],
    ['bo-yew', tr("Poacher's Yew"), 'common', 'hunter', 'Bow', undefined, TWO], ['bo-bolt', tr("Watchman's Crossbow"), 'common', 'war', 'Crossbow', undefined, TWO], ['bo-horn', tr('Ramhorn Bow'), 'uncommon', 'hardy', 'Bow', undefined, TWO], ['bo-twin', tr('Double Crossbow'), 'uncommon', 'duelist', 'Crossbow', undefined, TWO], ['bo-blade', tr('Razorwing'), 'rare', 'swift', 'Bow', undefined, TWO],
    ['bo-bat', tr('Nightwing Crossbow'), 'rare', 'duelist', 'Crossbow', undefined, TWO], ['bo-ice', tr('Splinterfrost'), 'rare', 'hunter', 'Bow', undefined, TWO], ['bo-snake', tr('Twinfang'), 'epic', 'duelist', 'Bow', undefined, TWO], ['bo-drake', tr('Drakemouth'), 'epic', 'war', 'Crossbow', undefined, TWO], ['bo-thunder', tr('Thunderhead'), 'legendary', 'swift', 'Bow', undefined, { two: true, note: tr('Count the seconds. There are none.') }]
  ]),
  ...list('magic', [
    ['st-twig', tr('Crooked Stick'), 'poor', 'balanced', 'Staff', undefined, { two: true, note: tr('Mostly a stick. A little bit magic.') }],
    ['st-oak', tr('Gnarled Staff'), 'common', 'sage', 'Staff', undefined, TWO], ['st-moon', tr('Moonlit Staff'), 'rare', 'mystic', 'Staff', undefined, TWO], ['st-ember', tr('Emberheart Staff'), 'epic', 'mystic', 'Staff', undefined, { two: true, proc: [tr('Chance on hit: the target burns.'), .03] }], ['st-tree', tr('Branch of the First Tree'), 'legendary', 'sage', 'Staff', undefined, { two: true, proc: [tr('Chance on hit: roots and thorns.'), .04], note: tr('Plant something today.') }], ['wd-spark', tr('Spark Wand'), 'uncommon', 'mystic', 'Wand'], ['wd-void', tr('Wand of Quiet Stars'), 'epic', 'sage', 'Wand'],
    ['st-crook', tr("Shepherd's Crook"), 'common', 'calm', 'Staff', undefined, TWO], ['wd-bone', tr('Bone Wand'), 'uncommon', 'sage', 'Wand'], ['st-lamp', tr('Lantern Staff'), 'uncommon', 'calm', 'Staff', undefined, TWO], ['st-raven', tr('Ravenskull Staff'), 'rare', 'mystic', 'Staff', undefined, TWO], ['wd-rose', tr('Black Briar'), 'rare', 'mystic', 'Wand'],
    ['st-hour', tr('Staff of Borrowed Time'), 'rare', 'sage', 'Staff', undefined, { two: true, note: tr('It always runs, and never runs out.') }], ['wd-comet', tr('Comet Wand'), 'epic', 'mystic', 'Wand'], ['st-claw', tr('Dragoneye Staff'), 'epic', 'war', 'Staff', undefined, TWO], ['st-crown', tr('Crown of the Dark Sun'), 'legendary', 'mystic', 'Staff', undefined, TWO]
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
  ...list('neck', [['ne-tooth', tr('Wolf Tooth Necklace'), 'common', 'might', 'Amulet'], ['ne-moon', tr('Moonstone Pendant'), 'uncommon', 'calm', 'Amulet'], ['ne-eye', tr('Eye of the Watcher'), 'rare', 'duelist', 'Amulet'], ['ne-heart', tr('Deepstone Heart'), 'epic', 'hardy', 'Amulet'], ['ne-star', tr('Choker of the First Star'), 'epic', 'mystic', 'Amulet'], ['ne-oath', tr('Medallion of Kept Promises'), 'legendary', 'balanced', 'Amulet', undefined, { note: tr('Every link is a day you showed up.') }], ['ne-wolf', tr('Wolfshead Torque'), 'uncommon', 'war', 'Amulet'], ['ne-tear', tr('Tear of the Deep'), 'epic', 'calm', 'Amulet']]),
  ...list('ring', [['ri-copper', tr('Copper Band'), 'common', 'balanced', 'Ring'], ['ri-bone', tr('Bone Ring'), 'common', 'hardy', 'Ring'], ['ri-jade', tr('Jade Loop'), 'uncommon', 'swift', 'Ring'], ['ri-signet', tr('Captain’s Signet'), 'uncommon', 'guard', 'Ring'], ['ri-rune', tr('Runed Ring'), 'rare', 'mystic', 'Ring'], ['ri-blood', tr('Bloodstone Band'), 'rare', 'might', 'Ring'], ['ri-tide', tr('Ring of Still Water'), 'epic', 'calm', 'Ring'], ['ri-serpent', tr('Coiled Serpent'), 'epic', 'duelist', 'Ring'], ['ri-sun', tr('Band of the Undying Sun'), 'legendary', 'war', 'Ring'], ['ri-thorn', tr('Thorn Band'), 'rare', 'duelist', 'Ring'], ['ri-skull', tr('Gilded Skull Ring'), 'epic', 'might', 'Ring']]),
  ...list('trinket', [
    ['tr-dice', tr('Lucky Bones'), 'uncommon', 'duelist', 'Trinket'], ['tr-drum', tr('War Drum'), 'uncommon', 'war', 'Trinket'], ['tr-eye', tr('Frog in a Jar'), 'rare', 'hardy', 'Trinket', undefined, { note: tr('Ribbit.') }], ['tr-orb', tr('Swirling Orb'), 'rare', 'mystic', 'Trinket'], ['tr-idol', tr('Idol of the Old Bear'), 'epic', 'guard', 'Trinket'], ['tr-watch', tr('Stopped Pocket Watch'), 'epic', 'sage', 'Trinket', undefined, { note: tr('Right twice a day. You only need it once.') }], ['tr-phoenix', tr('Phoenix Ember'), 'legendary', 'balanced', 'Trinket', undefined, { proc: [tr('Use: rises again, brighter.'), .03] }], ['tr-compass', tr('Compass of the Lost'), 'rare', 'hunter', 'Trinket', undefined, { note: tr('It points at the next small step.') }], ['tr-egg', tr('Black Dragon Egg'), 'legendary', 'might', 'Trinket', undefined, { note: tr('It is warm. It is also listening.') }]
  ]),
  ...list('off', [
    ['of-plank', tr('Plank Shield'), 'common', 'hardy', 'Shield'], ['of-round', tr('Ironbound Buckler'), 'uncommon', 'guard', 'Shield'], ['of-tome', tr("Apprentice's Tome"), 'uncommon', 'mystic', 'Held in off hand'], ['of-kite', tr('Kite Shield of the Watch'), 'rare', 'guard', 'Shield'], ['of-lamp', tr('Spirit Lamp'), 'rare', 'calm', 'Held in off hand'], ['of-lion', tr('Lionguard Bulwark'), 'epic', 'guard', 'Shield'], ['of-skull', tr('Whispering Skull'), 'epic', 'mystic', 'Held in off hand'], ['of-aegis', tr('Aegis of the Dawn'), 'legendary', 'guard', 'Shield'],
    ['of-dirk', tr('Parrying Dirk'), 'uncommon', 'swift', 'Dagger'], ['of-claw', tr('Raptor Claw'), 'rare', 'duelist', 'Dagger'], ['of-kris', tr('Serpent Kris'), 'epic', 'swift', 'Dagger'],
    ['of-spike', tr('Spiked Targe'), 'uncommon', 'duelist', 'Shield'], ['of-horn', tr('Horned Visage'), 'rare', 'war', 'Shield'], ['of-grim', tr('Chained Grimoire'), 'epic', 'mystic', 'Held in off hand', undefined, { note: tr('The chain is not there to keep you out.') }], ['of-storm', tr('Stormheart'), 'rare', 'mystic', 'Held in off hand'], ['of-eagle', tr("Eagle's Oath"), 'legendary', 'guard', 'Shield']
  ])
]
/** Items that no chest holds: each is chased in another part of the game (chase.ts), in this order. They are looks for the wardrobe and have no stats, so whoever shows one fights with the best he has. */
export type ChaseId = 'mine' | 'wood' | 'fish' | 'hunt' | 'delve' | 'pets' | 'streak' | 'march' | 'rivals' | 'feathers' | 'weekly' | 'secret'
/** The bestiary's, by the enemy that leaves it at its highest rank. In the order of FOES in spoils.ts. */
export const LEFT_BY = ['stag', 'hornet', 'stump', 'drowned', 'angler', 'crab', 'raptor', 'vulture', 'scorpion', 'sporeling', 'moth', 'beetle', 'sabre', 'owl', 'sentinel', 'salamander', 'imp', 'furnace', 'ghoul', 'ray', 'husk']
const hunt = (...rows: [slot: ItemSlot, ...Row][]): Item[] => rows.map(([slot, ...row]) => list(slot, [row])[0])
export const CHASED: Record<ChaseId, Item[]> = {
  mine: hunt(['hands', 'ha-vein', tr('Deepvein Gauntlets'), 'epic', 'guard', 'Plate'], ['feet', 'fe-vein', tr('Deepvein Boots'), 'epic', 'guard', 'Plate'], ['wrist', 'wr-vein', tr('Deepvein Bracers'), 'epic', 'guard', 'Plate'], ['waist', 'wa-vein', tr('Deepvein Girdle'), 'epic', 'guard', 'Plate'], ['off', 'of-vein', tr('Deepvein Bulwark'), 'epic', 'guard', 'Shield', undefined, { note: tr('The rock was never this fond of anyone.') }], ['legs', 'le-vein', tr('Deepvein Greaves'), 'epic', 'guard', 'Plate'],
    ['shoulder', 'sh-vein', tr('Deepvein Pauldrons'), 'epic', 'guard', 'Plate'], ['back', 'ba-vein', tr('Deepvein Shroud'), 'epic', 'guard', 'Cloak', undefined, { note: tr('Dust that learned to follow.') }], ['magic', 'wd-vein', tr('Geode Wand'), 'epic', 'mystic', 'Wand', undefined, { note: tr('Shake it. Something inside answers.') }], ['body', 'bd-vein', tr('Deepvein Cuirass'), 'epic', 'guard', 'Plate'], ['head', 'he-vein', tr('Deepvein Crown'), 'epic', 'guard', 'Plate', undefined, { note: tr('Kings wear gold. Mountains wear this.') }], ['weapon', 'pi-vein', tr('Veinsplitter'), 'legendary', 'might', 'Mace', undefined, { two: true, note: tr('It asks the mountain once.') }]),
  wood: hunt(['hands', 'ha-amber', tr('Amberheart Grips'), 'epic', 'hardy', 'Leather'], ['wrist', 'wr-amber', tr('Amberheart Bracers'), 'epic', 'hardy', 'Leather'], ['feet', 'fe-amber', tr('Amberheart Boots'), 'epic', 'hardy', 'Leather'], ['waist', 'wa-amber', tr('Amberheart Belt'), 'epic', 'hardy', 'Leather'], ['off', 'of-amber', tr('Shield of a Thousand Rings'), 'epic', 'guard', 'Shield', undefined, { note: tr('Count them, if you have the evening.') }], ['legs', 'le-amber', tr('Amberheart Legguards'), 'epic', 'hardy', 'Leather'],
    ['shoulder', 'sh-amber', tr('Amberheart Spaulders'), 'epic', 'hardy', 'Leather'], ['back', 'ba-amber', tr('Mantle of Last Leaves'), 'epic', 'hardy', 'Cloak', undefined, { note: tr('Autumn, and it stays.') }], ['weapon', 'ax-amber', tr('Ringreaver'), 'epic', 'war', 'Axe', undefined, { two: true, note: tr('One ring for every year it waited.') }], ['body', 'bd-amber', tr('Amberheart Chestguard'), 'epic', 'hardy', 'Leather'], ['head', 'he-amber', tr('Amberheart Antlers'), 'epic', 'hardy', 'Leather', undefined, { note: tr('It grew back every spring.') }], ['magic', 'st-amber', tr('The Watchful Bough'), 'legendary', 'sage', 'Staff', undefined, { two: true, note: tr('It was watching long before you looked up.') }]),
  fish: hunt(['hands', 'ha-wreck', tr('Wreckbone Fists'), 'epic', 'might', 'Mail'], ['feet', 'fe-wreck', tr('Wreckbone Boots'), 'epic', 'might', 'Mail'], ['wrist', 'wr-wreck', tr('Wreckbone Bracers'), 'epic', 'might', 'Mail'], ['waist', 'wa-wreck', tr('Wreckbone Girdle'), 'epic', 'might', 'Mail'], ['off', 'of-wreck', tr('Shell of the Drowned'), 'epic', 'guard', 'Shield', undefined, { note: tr('Hold it close and hear the harbour.') }], ['legs', 'le-wreck', tr('Wreckbone Greaves'), 'epic', 'might', 'Mail'],
    ['shoulder', 'sh-wreck', tr('Wreckbone Pauldrons'), 'epic', 'might', 'Mail'], ['back', 'ba-wreck', tr('Torn Mainsail'), 'epic', 'might', 'Cloak', undefined, { note: tr('It still leans into the wind.') }], ['weapon', 'sp-wreck', tr('Threefang'), 'epic', 'war', 'Mace', undefined, { two: true, note: tr('Three answers to one question.') }], ['body', 'bd-wreck', tr('Wreckbone Ribcage'), 'epic', 'might', 'Mail'], ['head', 'he-wreck', tr('Anglerjaw'), 'epic', 'might', 'Mail', undefined, { note: tr('The little light is not for you.') }], ['ranged', 'bo-wreck', tr('Undertow Bow'), 'legendary', 'hunter', 'Bow', undefined, { two: true, note: tr('It pulls back.') }]),
  hunt: hunt(
    ['shoulder', 'sh-fang', tr('Fangsworn Mantle'), 'epic', 'hunter', 'Leather'],
    ['ranged', 'bo-hornet', tr('Hornet of War'), 'epic', 'hunter', 'Crossbow', undefined, { two: true, note: tr('Please do not shake it.') }],
    ['legs', 'le-shell', tr('Hivewrought Legguards'), 'epic', 'swift', 'Mail'],
    ['feet', 'fe-fang', tr('Fangsworn Boots'), 'epic', 'hunter', 'Leather'],
    ['wrist', 'wr-shell', tr('Hivewrought Bracers'), 'epic', 'swift', 'Mail'],
    ['shoulder', 'sh-shell', tr('Hivewrought Carapace'), 'epic', 'swift', 'Mail'],
    ['hands', 'ha-fang', tr('Fangsworn Claws'), 'epic', 'hunter', 'Leather'],
    ['back', 'ba-fang', tr('Cloak of Hawk Feathers'), 'epic', 'hunter', 'Cloak', undefined, { note: tr('None of the hawks gave them willingly.') }],
    ['weapon', 'sp-sting', tr('Last Warning'), 'epic', 'duelist', 'Mace', undefined, { two: true, note: tr('There was no first one.') }],
    ['feet', 'fe-shell', tr('Hivewrought Hooks'), 'epic', 'swift', 'Mail'],
    ['magic', 'st-moth', tr('Mothlight Staff'), 'epic', 'sage', 'Staff', undefined, { two: true, note: tr('It finds the light. You only carry it.') }],
    ['head', 'he-shell', tr('Hivewrought Horns'), 'epic', 'swift', 'Mail'],
    ['head', 'he-fang', tr('Fangsworn Skull'), 'epic', 'hunter', 'Leather', undefined, { note: tr('It bit first.') }],
    ['wrist', 'wr-fang', tr('Fangsworn Bracers'), 'epic', 'hunter', 'Leather'],
    ['hands', 'ha-shell', tr('Hivewrought Grips'), 'epic', 'swift', 'Mail'],
    ['legs', 'le-fang', tr('Fangsworn Leggings'), 'epic', 'hunter', 'Leather'],
    ['waist', 'wa-fang', tr('Fangsworn Belt'), 'epic', 'hunter', 'Leather'],
    ['waist', 'wa-shell', tr('Hivewrought Girdle'), 'epic', 'swift', 'Mail'],
    ['body', 'bd-fang', tr('Fangsworn Hide'), 'epic', 'hunter', 'Leather'],
    ['back', 'ba-shell', tr('Wings of the Old Queen'), 'epic', 'swift', 'Cloak', undefined, { note: tr('They still hum at night.') }],
    ['body', 'bd-shell', tr('Hivewrought Shell'), 'epic', 'swift', 'Mail', undefined, { note: tr('It grew around somebody stronger.') }]),
  delve: hunt(
    ['wrist', 'wr-jail', tr('Jailbreaker Cuffs'), 'epic', 'guard', 'Plate'],
    ['feet', 'fe-jail', tr('Jailbreaker Irons'), 'epic', 'guard', 'Plate'],
    ['hands', 'ha-jail', tr('Jailbreaker Fists'), 'epic', 'guard', 'Plate'],
    ['legs', 'le-jail', tr('Jailbreaker Greaves'), 'epic', 'guard', 'Plate'],
    ['waist', 'wa-jail', tr('Jailbreaker Padlock'), 'epic', 'guard', 'Plate', undefined, { note: tr('Nobody remembers who had the key.') }],
    ['shoulder', 'sh-jail', tr('Jailbreaker Shackles'), 'epic', 'guard', 'Plate'],
    ['body', 'bd-jail', tr('Jailbreaker Bars'), 'epic', 'guard', 'Plate'],
    ['back', 'ba-jail', tr('Shroud of the Last Prisoner'), 'epic', 'guard', 'Cloak'],
    ['head', 'he-jail', tr('Jailbreaker Cage'), 'epic', 'guard', 'Plate', undefined, { note: tr('The door is open. It always was.') }],
    ['hands', 'ha-king', tr('Kingsfall Gauntlets'), 'epic', 'might', 'Plate'],
    ['feet', 'fe-king', tr('Kingsfall Sabatons'), 'epic', 'might', 'Plate'],
    ['wrist', 'wr-king', tr('Kingsfall Vambraces'), 'epic', 'might', 'Plate'],
    ['waist', 'wa-king', tr('Kingsfall Girdle'), 'epic', 'might', 'Plate'],
    ['legs', 'le-king', tr('Kingsfall Legplates'), 'epic', 'might', 'Plate'],
    ['shoulder', 'sh-king', tr('Kingsfall Pauldrons'), 'epic', 'might', 'Plate'],
    ['back', 'ba-king', tr('Cloak of a Fallen King'), 'epic', 'might', 'Cloak'],
    ['body', 'bd-king', tr('Kingsfall Breastplate'), 'epic', 'might', 'Plate'],
    ['head', 'he-king', tr('Crown of Broken Crowns'), 'epic', 'might', 'Plate', undefined, { note: tr('Every point used to be somebody else’s.') }]),
  pets: hunt(
    ['neck', 'ne-raven', tr("Tollkeeper's Feather"), 'epic', 'hunter', 'Amulet'],
    ['off', 'of-bell', tr('The Cracked Bell'), 'epic', 'mystic', 'Held in off hand', undefined, { note: tr('It rings for bosses only.') }],
    ['neck', 'ne-tusk', tr('Tusk of a Long Grudge'), 'epic', 'might', 'Amulet'],
    ['weapon', 'ax-tusk', tr('Grudgebearer'), 'epic', 'war', 'Axe', undefined, { two: true, note: tr('It remembers every one of them.') }],
    ['off', 'of-shell', tr('Ninth Siege'), 'epic', 'guard', 'Shield', undefined, { note: tr('The first eight are the dents.') }],
    ['weapon', 'ma-shell', tr('Slow and Certain'), 'epic', 'hardy', 'Mace', undefined, { two: true }],
    ['weapon', 'sw-key', tr('Key to Anything'), 'epic', 'duelist', 'Sword', undefined, { note: tr('It opens things. Doors, mostly.') }],
    ['off', 'of-latch', tr('Biting Lid'), 'epic', 'guard', 'Shield', undefined, { note: tr('Mind your fingers.') }],
    ['magic', 'wd-claw', tr('Clawed Crystal'), 'epic', 'mystic', 'Wand'],
    ['weapon', 'pi-drill', tr('Underground Argument'), 'epic', 'might', 'Mace', undefined, { two: true, note: tr('It always gets to the point.') }],
    ['magic', 'st-phoenix', tr('Emberclaw Staff'), 'epic', 'mystic', 'Staff', undefined, { two: true }],
    ['ranged', 'bo-phoenix', tr('Bow of the Second Dawn'), 'legendary', 'hunter', 'Bow', undefined, { two: true, note: tr('Broken once. Better since.') }]),
  streak: hunt(
    ['wrist', 'wr-link', tr('Neverbreak Links'), 'epic', 'balanced', 'Plate'],
    ['hands', 'ha-link', tr('Neverbreak Grips'), 'epic', 'balanced', 'Plate'],
    ['feet', 'fe-link', tr('Neverbreak Boots'), 'epic', 'balanced', 'Plate'],
    ['waist', 'wa-link', tr('Neverbreak Clasp'), 'epic', 'balanced', 'Plate', undefined, { note: tr('Two rings. Neither lets go.') }],
    ['legs', 'le-link', tr('Neverbreak Legplates'), 'epic', 'balanced', 'Plate'],
    ['shoulder', 'sh-link', tr('Neverbreak Rings'), 'epic', 'balanced', 'Plate'],
    ['back', 'ba-link', tr('Neverbreak Cloak'), 'epic', 'balanced', 'Cloak'],
    ['body', 'bd-link', tr('Neverbreak Cuirass'), 'epic', 'balanced', 'Plate'],
    ['head', 'he-link', tr('Neverbreak Helm'), 'epic', 'balanced', 'Plate', undefined, { note: tr('One link for every day you came back.') }]),
  march: hunt(
    ['hands', 'ha-siege', tr('Wallbreaker Fists'), 'epic', 'hardy', 'Plate'],
    ['off', 'of-gate', tr('Somebody’s Front Door'), 'epic', 'guard', 'Shield', undefined, { note: tr('They will want it back.') }],
    ['feet', 'fe-siege', tr('Wallbreaker Boots'), 'epic', 'hardy', 'Plate'],
    ['ranged', 'bo-siege', tr('Pocket Ballista'), 'epic', 'hunter', 'Crossbow', undefined, { two: true, note: tr('It needs a large pocket.') }],
    ['wrist', 'wr-siege', tr('Wallbreaker Bracers'), 'epic', 'hardy', 'Plate'],
    ['magic', 'st-beacon', tr('Beacon Staff'), 'epic', 'calm', 'Staff', undefined, { two: true, note: tr('Lit when the walls fell.') }],
    ['waist', 'wa-siege', tr('Wallbreaker Buckle'), 'epic', 'hardy', 'Plate'],
    ['neck', 'ne-ram', tr('Key to Seven Gates'), 'epic', 'guard', 'Amulet'],
    ['legs', 'le-siege', tr('Wallbreaker Greaves'), 'epic', 'hardy', 'Plate'],
    ['weapon', 'ma-ram', tr('Knock Knock'), 'legendary', 'might', 'Mace', undefined, { two: true, note: tr('Nobody asks who is there.') }],
    ['shoulder', 'sh-siege', tr('Wallbreaker Battlements'), 'epic', 'hardy', 'Plate'],
    ['body', 'bd-siege', tr('Wallbreaker Bulwark'), 'epic', 'hardy', 'Plate'],
    ['back', 'ba-siege', tr('Wallbreaker Pennant'), 'epic', 'hardy', 'Cloak'],
    ['head', 'he-siege', tr('Wallbreaker Tower'), 'epic', 'hardy', 'Plate', undefined, { note: tr('You brought your own fortress.') }]),
  rivals: hunt(
    ['head', 'he-horn', tr('One-Horn Warhelm'), 'epic', 'might', 'Mail', undefined, { note: tr('The other horn is a long story.') }],
    ['weapon', 'cl-teeth', tr('Toothgap Cleaver'), 'epic', 'war', 'Sword'],
    ['head', 'he-cowl', tr('Needle Cowl'), 'epic', 'swift', 'Leather'],
    ['weapon', 'sw-venom', tr('Whisper of Venom'), 'epic', 'duelist', 'Sword', undefined, { note: tr('You hear it afterwards.') }],
    ['head', 'he-jawbone', tr('Jaw of the Dunes'), 'epic', 'hunter', 'Leather'],
    ['weapon', 'sw-jaw', tr('Dunebiter'), 'epic', 'duelist', 'Sword'],
    ['head', 'he-plague', tr('Plague Furnace'), 'epic', 'guard', 'Plate', undefined, { note: tr('Smells like victory. And smoke.') }],
    ['weapon', 'ma-mask', tr('Grinning Mace'), 'epic', 'might', 'Mace', undefined, { note: tr('It thinks this is funny.') }],
    ['head', 'he-wyrm', tr('Wyrmrider Helm'), 'epic', 'war', 'Plate'],
    ['weapon', 'gl-wing', tr('Torn Wing'), 'epic', 'war', 'Sword', undefined, { two: true, note: tr('The rest of the dragon is looking for it.') }],
    ['head', 'he-tyrant', tr('Crown of Nobody’s King'), 'epic', 'balanced', 'Plate'],
    ['weapon', 'sw-tyrant', tr('Last Argument'), 'legendary', 'war', 'Sword', undefined, { two: true, note: tr('It ends them.') }]),
  feathers: hunt(
    ['hands', 'ha-sky', tr('Skyrisen Talons'), 'epic', 'swift', 'Plate'],
    ['wrist', 'wr-sky', tr('Skyrisen Vambraces'), 'epic', 'swift', 'Plate'],
    ['feet', 'fe-sky', tr('Skyrisen Talonboots'), 'epic', 'swift', 'Plate'],
    ['waist', 'wa-sky', tr('Skyrisen Crest'), 'epic', 'swift', 'Plate'],
    ['legs', 'le-sky', tr('Skyrisen Legguards'), 'epic', 'swift', 'Plate'],
    ['shoulder', 'sh-sky', tr('Skyrisen Wing'), 'epic', 'swift', 'Plate'],
    ['body', 'bd-sky', tr('Skyrisen Plumage'), 'epic', 'swift', 'Plate'],
    ['back', 'ba-sky', tr('Skyrisen Pinions'), 'epic', 'swift', 'Cloak', undefined, { note: tr('Every feather was a fall.') }],
    ['head', 'he-sky', tr('Skyrisen Helm'), 'epic', 'swift', 'Plate', undefined, { note: tr('You have seen the top. You went anyway.') }],
    ['neck', 'ne-sky', tr('Star of a Kept Vow'), 'epic', 'sage', 'Amulet'],
    ['off', 'of-feather', tr('Book of Plumes'), 'epic', 'sage', 'Held in off hand', undefined, { note: tr('Every page wants to leave.') }],
    ['magic', 'st-quill', tr('Quill of the Sky'), 'legendary', 'sage', 'Staff', undefined, { two: true, note: tr('It signs in lightning.') }]),
  weekly: hunt(
    ['back', 'ba-wolf', tr('Cloak of the Wolf'), 'epic', 'hardy', 'Cloak', undefined, { note: tr('The wolf is resting. Probably.') }],
    ['back', 'ba-smith', tr("Anvil Keeper's Cloak"), 'epic', 'might', 'Cloak'],
    ['back', 'ba-stag', tr('Cloak of Tines'), 'epic', 'hunter', 'Cloak'],
    ['back', 'ba-gold', tr('Cloak of the Crown'), 'epic', 'balanced', 'Cloak', undefined, { note: tr('Heavy, like most good ideas.') }],
    ['back', 'ba-dusk', tr('Cloak of Sun and Moon'), 'epic', 'calm', 'Cloak'],
    ['back', 'ba-tower', tr('Cloak of the Watchtower'), 'epic', 'guard', 'Cloak', undefined, { note: tr('Moss included.') }]),
  secret: hunt(
    ['weapon', 'cl-beggar', tr("The Beggar's Answer"), 'epic', 'might', 'Mace', undefined, { note: tr('The king stopped laughing.') }],
    ['off', 'of-dented', tr('Third Time'), 'epic', 'guard', 'Shield', undefined, { note: tr('Three dents. Then no more.') }],
    ['magic', 'st-tides', tr('Staff of Both Tides'), 'epic', 'calm', 'Staff', undefined, { two: true, note: tr('Morning on one side, evening on the other.') }],
    ['neck', 'ne-mirror', tr('Empty Mirror'), 'epic', 'balanced', 'Amulet', undefined, { note: tr('There is nothing to hide.') }],
    ['weapon', 'ax-trade', tr('Jack of Three Trades'), 'epic', 'hardy', 'Axe', undefined, { two: true, note: tr('Master of all of them.') }],
    ['off', 'of-lantern', tr('The Light Left On'), 'epic', 'calm', 'Held in off hand', undefined, { note: tr('Somebody knew you would come back.') }],
    ['neck', 'ne-coin', tr('Two-Faced Coin'), 'epic', 'duelist', 'Amulet', undefined, { note: tr('Both sides are you.') }],
    ['magic', 'wd-owl', tr('Sleeping Branch'), 'epic', 'calm', 'Wand', undefined, { note: tr('Shh.') }],
    ['ranged', 'bo-root', tr('Uprooted'), 'epic', 'hunter', 'Bow', undefined, { two: true, note: tr('What is pulled out can grow again.') }],
    ['weapon', 'ma-nine', tr('Ninefold'), 'epic', 'might', 'Mace', undefined, { note: tr('Nine knots, one hand.') }],
    ['off', 'of-hoard', tr("Miser's Claw"), 'epic', 'mystic', 'Held in off hand', undefined, { note: tr('It has never let go of anything.') }],
    ['neck', 'ne-bells', tr('Six Bells'), 'epic', 'hunter', 'Amulet', undefined, { note: tr('You always know who is there.') }])
}
export const HUNTED = Object.values(CHASED).flat()
export const ITEM: Record<string, Item> = Object.fromEntries([...ITEMS, ...HUNTED].map(i => [i.id, i]))
