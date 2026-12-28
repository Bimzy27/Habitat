import type { Item, ItemSlot, Kind, Rarity, Slot } from './types'
import type { Attr, Build, School } from './stats'

// Ids match the drawings in ../art/gear.js and are saved in people's data, so never rename one.
export const REALMS = [
  { name: 'Dawnwood', bosses: ['Bramble', 'The Tusked One', 'Old Mossback'], set: 'Woodwarden', school: 'nature' as School }, { name: 'Tidefall', bosses: ['Saltjaw', 'The Pale Diver', 'The Undertow'], set: 'Deepdiver', school: 'frost' as School }, { name: 'Dustreach', bosses: ['Rattlebones', 'The Sun Eater', 'Bonepicker'], set: 'Sunbleached', school: 'fire' as School }, { name: 'Gloamhollow', bosses: ['Sporeling King', 'The Damp', 'Mother Morel'], set: 'Sporekeeper', school: 'shadow' as School },
  { name: 'Frostspire', bosses: ['Icemaw', 'The White Hush', 'The Long Winter'], set: 'Longwinter', school: 'frost' as School }, { name: 'Cinder', bosses: ['Slagfist', 'The Bellows', 'The Kiln King'], set: 'Kilnforged', school: 'fire' as School }, { name: 'Last Eclipse', bosses: ['The Hollow Star', 'Dusk', 'Your Shadow'], set: 'Eclipsed', school: 'arcane' as School }
]
/** Relics fall from bosses. A second one of the same kind raises its level. */
export const RELICS = [
  { id: 'heart', name: 'Ember Heart', effect: (n: number) => `+${n * 2.5}% all attributes` }, { id: 'stone', name: 'Whetstone', effect: (n: number) => `+${n * 3}% stats from gear` }, { id: 'tooth', name: "Giant's Tooth", effect: (n: number) => `+${n * 10}% power against bosses` },
  { id: 'horn', name: 'War Horn', effect: (n: number) => `+${n * 1.5}% attributes on a full day` }, { id: 'glass', name: 'Hourglass', effect: (n: number) => `Habits surge ${n * 10}% further` }, { id: 'quill', name: 'Owl Quill', effect: (n: number) => `+${n * 4}% XP` },
  { id: 'coin', name: "Miser's Coin", effect: (n: number) => `+${n * 10}% gold` }, { id: 'lantern', name: 'Camp Lantern', effect: (n: number) => `Fights alone ${Math.min(24, n * 2)} hours longer` }, { id: 'clover', name: 'Iron Clover', effect: (n: number) => `Better odds in chests, step ${n}` }
]
/** What gold buys from the trainer. Each trains one attribute. The ids are saved, the names are not. */
export const TRACKS: { id: string; name: string; attrs: Attr[] }[] = [{ id: 'might', name: 'Weapon drills', attrs: ['str'] }, { id: 'speed', name: 'Footwork', attrs: ['agi'] }, { id: 'vigour', name: 'Conditioning', attrs: ['sta'] }, { id: 'focus', name: 'Meditation', attrs: ['int', 'spi'] }]
/** The workshop, worked on one at a time. The ids are saved, the names are not. */
export const TOPICS = [
  { id: 'blade', name: 'Enchanting', effect: (n: number) => `+${n * 2.5}% all attributes` }, { id: 'smith', name: 'Blacksmithing', effect: (n: number) => `+${n * 2}% stats from gear` }, { id: 'lore', name: 'Alchemy', effect: (n: number) => `+${n * 10}% power against bosses` },
  { id: 'breath', name: 'Banner weaving', effect: (n: number) => `Habits surge ${n * 10}% further` }, { id: 'trade', name: 'Trading', effect: (n: number) => `+${n * 10}% gold` }
]
/** Which attribute each kind of habit builds, for good. */
export const BUILDS_UP: Record<Kind, Attr> = { gym: 'str', stretch: 'agi', move: 'sta', food: 'sta', focus: 'int', water: 'spi', rest: 'spi' }
export const KINDS: Record<Kind, string> = { gym: 'Lifting', stretch: 'Suppleness', move: 'Endurance', food: 'Nourishment', focus: 'Discipline', water: 'Clarity', rest: 'Rest' }
export const FROM: Record<Kind, string> = { stretch: 'Stretching', gym: 'Gym days', move: 'Steps and cardio', food: 'Logging meals', water: 'Drinking water', rest: 'Sleep and rest', focus: 'All other habits' }

/** Every place on the character sheet, in the order it is laid out: left column, right column, bottom row. */
export const DOLL: { left: Slot[]; right: Slot[]; low: Slot[] } = { left: ['head', 'neck', 'shoulder', 'back', 'body', 'wrist'], right: ['hands', 'waist', 'legs', 'feet', 'ring1', 'ring2'], low: ['trinket1', 'weapon', 'off', 'trinket2'] }
export const POSITIONS: Slot[] = [...DOLL.left, ...DOLL.right, ...DOLL.low]
export const SLOTS: Record<Slot, string> = { head: 'Head', neck: 'Neck', shoulder: 'Shoulder', back: 'Back', body: 'Chest', wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', ring1: 'Finger', ring2: 'Finger', trinket1: 'Trinket', trinket2: 'Trinket', weapon: 'Main hand', off: 'Off hand' }
export const NOUN: Record<ItemSlot, string> = { head: 'Head', neck: 'Neck', shoulder: 'Shoulder', back: 'Back', body: 'Chest', wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', ring: 'Finger', trinket: 'Trinket', weapon: 'Weapon', off: 'Off hand' }
export const slotsFor = (i: { slot: ItemSlot }): Slot[] => i.slot === 'ring' ? ['ring1', 'ring2'] : i.slot === 'trinket' ? ['trinket1', 'trinket2'] : [i.slot]
export const itemSlot = (s: Slot): ItemSlot => s.replace(/\d$/, '') as ItemSlot
/** How much of a full item's points each slot carries. */
export const WEIGHT: Record<ItemSlot, number> = { weapon: 1, head: 1, body: 1, legs: 1, shoulder: .75, hands: .75, waist: .75, feet: .75, back: .55, wrist: .55, neck: .55, ring: .55, off: .55, trinket: .7 }
/** What a new hero stands there in. Everyone owns these, so these four places are never quite bare. The screen that creates him shows it. */
export const STARTER: Partial<Record<Slot, string>> = { weapon: 'club', body: 'rags', legs: 'le-rags', feet: 'fe-rags' }
export const RARITIES: Rarity[] = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary']

type Row = [id: string, name: string, rarity: Rarity, build: Build, type: string, realm?: number, more?: Partial<Item>]
const TWO = { two: true }, list = (slot: ItemSlot, rows: Row[]): Item[] => rows.map(([id, name, rarity, build, type, realm, more]) => ({ id, slot, name, rarity, build, type, realm, ...more }))
/** Ids match the drawings in ../art and are saved in people's data, so never rename one. All of them are our own inventions. */
export const ITEMS: Item[] = [
  ...list('weapon', [
    ['club', 'Wooden Club', 'poor', 'balanced', 'Mace', undefined, { note: 'It was a branch this morning.' }],
    ['knight', 'Militia Sword', 'common', 'balanced', 'Sword'], ['breaker', 'Quarry Hammer', 'common', 'might', 'Mace', undefined, TWO], ['cleaver', 'Slab Cleaver', 'uncommon', 'might', 'Axe'], ['runeblade', 'Runeblade', 'rare', 'mystic', 'Sword', undefined, { two: true, note: 'It hums when you keep your word.' }], ['petal', 'Nightpetal', 'rare', 'swift', 'Sword'], ['bell', 'Temple Bell', 'rare', 'mender', 'Mace', undefined, TWO],
    ['storm', 'Stormsplitter', 'epic', 'duelist', 'Sword', undefined, { proc: ['Chance on hit: calls down lightning.', .03] }], ['soul', 'Soulreaver', 'epic', 'mystic', 'Sword', undefined, { proc: ['Chance on hit: drinks a little of the enemy’s life.', .03] }], ['lion', 'Lionheart', 'epic', 'war', 'Sword', undefined, TWO],
    ['dragon', 'Dragonfang', 'legendary', 'war', 'Sword', undefined, { two: true, proc: ['Chance on hit: breathes a cone of fire.', .04] }], ['meteor', 'Fallen Star', 'legendary', 'might', 'Mace', undefined, { two: true, proc: ['Chance on hit: a falling star strikes the ground.', .04] }], ['dawn', 'Dawnbringer', 'legendary', 'balanced', 'Sword', undefined, { two: true, proc: ['Chance on hit: a burst of first light.', .04], note: 'For those who got up anyway.' }],
    ['ax-wood', "Forester's Axe", 'common', 'might', 'Axe', undefined, TWO], ['ax-doom', 'Moonreaver', 'epic', 'war', 'Axe', undefined, TWO], ['da-shiv', 'Alley Shiv', 'common', 'swift', 'Dagger'], ['da-viper', 'Viper Fang', 'epic', 'duelist', 'Dagger', undefined, { proc: ['Chance on hit: poisons the enemy.', .03] }],
    ['bo-short', 'Ash Shortbow', 'common', 'hunter', 'Bow', undefined, TWO], ['bo-long', 'Longbow of the Heights', 'rare', 'hunter', 'Bow', undefined, TWO], ['bo-cross', 'Siege Crossbow', 'epic', 'war', 'Crossbow', undefined, { two: true, proc: ['Chance on hit: the bolt goes straight through.', .03] }], ['bo-wind', 'Windsong', 'epic', 'swift', 'Bow', undefined, TWO], ['bo-star', 'Starfall Bow', 'legendary', 'hunter', 'Bow', undefined, { two: true, proc: ['Chance on hit: a handful of stars comes down.', .04] }],
    ['st-oak', 'Gnarled Staff', 'common', 'sage', 'Staff', undefined, TWO], ['st-moon', 'Moonlit Staff', 'rare', 'mystic', 'Staff', undefined, TWO], ['st-ember', 'Emberheart Staff', 'epic', 'mystic', 'Staff', undefined, { two: true, proc: ['Chance on hit: the target burns.', .03] }], ['st-tree', 'Branch of the First Tree', 'legendary', 'sage', 'Staff', undefined, { two: true, proc: ['Chance on hit: roots and thorns.', .04], note: 'Plant something today.' }], ['wd-spark', 'Spark Wand', 'uncommon', 'mystic', 'Wand'], ['wd-void', 'Wand of Quiet Stars', 'epic', 'sage', 'Wand'],
    ['thorn', 'Thornblade', 'uncommon', 'swift', 'Sword', 0], ['anchor', 'Drowned Anchor', 'rare', 'might', 'Mace', 1, TWO], ['jaw', 'Wyrmjaw', 'rare', 'duelist', 'Sword', 2], ['maul', 'Rotcap Maul', 'epic', 'sage', 'Mace', 3, TWO], ['fang', "Winter's Fang", 'epic', 'swift', 'Sword', 4], ['kiln', 'Kiln Hammer', 'legendary', 'war', 'Mace', 5, { two: true, proc: ['Chance on hit: scatters burning coals.', .04] }], ['black', 'Black Sun', 'legendary', 'mystic', 'Sword', 6, { two: true, proc: ['Chance on hit: the light goes out for a moment.', .04] }]
  ]),
  ...list('head', [
    ['visor', 'Dented Pot Helm', 'common', 'guard', 'Plate'], ['viking', 'Horned Helm', 'uncommon', 'might', 'Mail'], ['hood', 'Shadow Hood', 'rare', 'swift', 'Leather'], ['wizard', 'Stargazer Hat', 'rare', 'mystic', 'Cloth'], ['crown', "King's Crown", 'epic', 'balanced', 'Plate'], ['dragonhelm', 'Dragon Helm', 'legendary', 'war', 'Plate'],
    ['antler', 'Antler Helm', 'uncommon', 'hunter', 'Leather', 0], ['abyss', 'Abyss Helm', 'rare', 'guard', 'Mail', 1], ['skull', 'Beast Skull', 'rare', 'might', 'Leather', 2], ['rotcap', 'Rotcap', 'epic', 'sage', 'Cloth', 3], ['icecrown', 'Rimecrown', 'epic', 'calm', 'Mail', 4], ['ember', 'Ember Helm', 'legendary', 'war', 'Plate', 5], ['sun', 'Halo of the Eclipse', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('body', [
    ['rags', 'Tattered Rags', 'poor', 'balanced', 'Cloth', undefined, { note: 'Everyone starts somewhere.' }],
    ['squire', 'Padded Jack', 'common', 'balanced', 'Mail'], ['shadow', 'Shadow Leathers', 'rare', 'swift', 'Leather'], ['paladin', 'Lightsworn Plate', 'epic', 'guard', 'Plate'], ['scales', 'Dragonscale', 'legendary', 'war', 'Mail'],
    ['bark', 'Bark Plate', 'uncommon', 'hardy', 'Leather', 0], ['tidemail', 'Tidemail', 'rare', 'guard', 'Mail', 1], ['nomad', 'Nomad Wraps', 'rare', 'duelist', 'Leather', 2], ['spore', 'Blight Robes', 'epic', 'sage', 'Cloth', 3], ['wolf', 'Wolf Furs', 'epic', 'hardy', 'Mail', 4], ['molten', 'Molten Plate', 'legendary', 'might', 'Plate', 5], ['starrobe', 'Star Robes', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('back', [
    ['traveller', "Traveller's Cape", 'common', 'hardy', 'Cloak'], ['twin', 'Twin Blades', 'rare', 'duelist', 'Back'], ['royal', 'Royal Mantle', 'rare', 'balanced', 'Cloak'], ['seraph', 'Seraph Wings', 'epic', 'mender', 'Back'], ['wings', 'Dragon Wings', 'legendary', 'war', 'Back'],
    ['leaf', 'Leaf Mantle', 'uncommon', 'hunter', 'Cloak', 0], ['manta', 'Manta Cloak', 'rare', 'hardy', 'Cloak', 1], ['banner', 'War Banner', 'rare', 'war', 'Back', 2], ['jar', 'Soul Jar', 'epic', 'mystic', 'Back', 3], ['icicle', 'Icicle Cloak', 'epic', 'calm', 'Cloak', 4], ['flame', 'Burning Cloak', 'legendary', 'might', 'Cloak', 5], ['blades', 'Blade Wings', 'legendary', 'duelist', 'Back', 6]
  ]),
  ...list('shoulder', [
    ['sh-pads', 'Padded Mantle', 'common', 'balanced', 'Cloth'], ['sh-hide', "Trapper's Spaulders", 'uncommon', 'swift', 'Leather'], ['sh-iron', 'Bulwark Pauldrons', 'uncommon', 'guard', 'Plate'], ['sh-rune', 'Runed Mantle', 'rare', 'mystic', 'Cloth'], ['sh-lion', 'Lionhead Pauldrons', 'rare', 'might', 'Plate'], ['sh-storm', 'Stormcaller Spaulders', 'epic', 'duelist', 'Mail'], ['sh-dragon', 'Wyrmgate Pauldrons', 'legendary', 'war', 'Plate', undefined, { note: 'Doorways are a problem.' }],
    ['sh-wood', 'Woodwarden Spaulders', 'uncommon', 'hunter', 'Leather', 0], ['sh-tide', 'Deepdiver Pauldrons', 'rare', 'guard', 'Mail', 1], ['sh-dust', 'Sunbleached Spaulders', 'rare', 'might', 'Leather', 2], ['sh-gloam', 'Sporekeeper Mantle', 'epic', 'sage', 'Cloth', 3], ['sh-frost', 'Longwinter Pauldrons', 'epic', 'hardy', 'Mail', 4], ['sh-cinder', 'Kilnforged Pauldrons', 'legendary', 'war', 'Plate', 5], ['sh-eclipse', 'Eclipsed Mantle', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('hands', [
    ['ha-wraps', 'Linen Handwraps', 'common', 'balanced', 'Cloth'], ['ha-hide', "Trapper's Gloves", 'uncommon', 'swift', 'Leather'], ['ha-iron', 'Bulwark Gauntlets', 'uncommon', 'guard', 'Plate'], ['ha-rune', 'Runed Gloves', 'rare', 'mystic', 'Cloth'], ['ha-lion', 'Lionheart Gauntlets', 'rare', 'might', 'Plate'], ['ha-giant', 'Giantgrip Gauntlets', 'epic', 'war', 'Plate'],
    ['ha-wood', 'Woodwarden Grips', 'uncommon', 'hunter', 'Leather', 0], ['ha-tide', 'Deepdiver Gauntlets', 'rare', 'guard', 'Mail', 1], ['ha-dust', 'Sunbleached Grips', 'rare', 'duelist', 'Leather', 2], ['ha-gloam', 'Sporekeeper Gloves', 'epic', 'sage', 'Cloth', 3], ['ha-frost', 'Longwinter Gauntlets', 'epic', 'hardy', 'Mail', 4], ['ha-cinder', 'Kilnforged Gauntlets', 'legendary', 'might', 'Plate', 5], ['ha-eclipse', 'Eclipsed Gloves', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('wrist', [
    ['wr-cord', 'Knotted Cords', 'common', 'balanced', 'Cloth'], ['wr-hide', "Trapper's Bracers", 'uncommon', 'swift', 'Leather'], ['wr-iron', 'Bulwark Vambraces', 'rare', 'guard', 'Plate'], ['wr-rune', 'Runed Cuffs', 'rare', 'mystic', 'Cloth'],
    ['wr-wood', 'Woodwarden Bracers', 'uncommon', 'hunter', 'Leather', 0], ['wr-tide', 'Deepdiver Bracers', 'rare', 'guard', 'Mail', 1], ['wr-dust', 'Sunbleached Bracers', 'rare', 'might', 'Leather', 2], ['wr-gloam', 'Sporekeeper Cuffs', 'epic', 'calm', 'Cloth', 3], ['wr-frost', 'Longwinter Bracers', 'epic', 'hardy', 'Mail', 4], ['wr-cinder', 'Kilnforged Vambraces', 'legendary', 'war', 'Plate', 5], ['wr-eclipse', 'Eclipsed Cuffs', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('waist', [
    ['wa-rope', 'Rope Belt', 'common', 'balanced', 'Cloth'], ['wa-hide', "Trapper's Belt", 'uncommon', 'swift', 'Leather'], ['wa-iron', 'Bulwark Girdle', 'uncommon', 'guard', 'Plate'], ['wa-champ', "Champion's Girdle", 'epic', 'might', 'Plate'],
    ['wa-wood', 'Woodwarden Belt', 'uncommon', 'hunter', 'Leather', 0], ['wa-tide', 'Deepdiver Girdle', 'rare', 'guard', 'Mail', 1], ['wa-dust', 'Sunbleached Belt', 'rare', 'duelist', 'Leather', 2], ['wa-gloam', 'Sporekeeper Cord', 'epic', 'sage', 'Cloth', 3], ['wa-frost', 'Longwinter Girdle', 'epic', 'hardy', 'Mail', 4], ['wa-cinder', 'Kilnforged Girdle', 'legendary', 'might', 'Plate', 5], ['wa-eclipse', 'Eclipsed Cord', 'legendary', 'calm', 'Cloth', 6]
  ]),
  ...list('legs', [
    ['le-rags', 'Torn Breeches', 'poor', 'balanced', 'Cloth'], ['le-wool', 'Wool Trousers', 'common', 'balanced', 'Cloth'], ['le-hide', "Trapper's Leggings", 'uncommon', 'swift', 'Leather'], ['le-iron', 'Bulwark Legplates', 'uncommon', 'guard', 'Plate'], ['le-rune', 'Runed Leggings', 'rare', 'mystic', 'Cloth'], ['le-lion', 'Lionheart Legplates', 'epic', 'might', 'Plate'],
    ['le-wood', 'Woodwarden Leggings', 'uncommon', 'hunter', 'Leather', 0], ['le-tide', 'Deepdiver Legguards', 'rare', 'guard', 'Mail', 1], ['le-dust', 'Sunbleached Leggings', 'rare', 'might', 'Leather', 2], ['le-gloam', 'Sporekeeper Leggings', 'epic', 'sage', 'Cloth', 3], ['le-frost', 'Longwinter Legguards', 'epic', 'hardy', 'Mail', 4], ['le-cinder', 'Kilnforged Legplates', 'legendary', 'war', 'Plate', 5], ['le-eclipse', 'Eclipsed Leggings', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('feet', [
    ['fe-rags', 'Foot Wraps', 'poor', 'balanced', 'Cloth'], ['fe-shoes', 'Worn Shoes', 'common', 'balanced', 'Cloth'], ['fe-hide', "Trapper's Boots", 'uncommon', 'swift', 'Leather'], ['fe-iron', 'Bulwark Sabatons', 'uncommon', 'guard', 'Plate'], ['fe-rune', 'Runed Slippers', 'rare', 'calm', 'Cloth'], ['fe-road', 'Boots of the Long Road', 'epic', 'hardy', 'Leather', undefined, { note: 'Ten thousand steps, and then the next one.' }],
    ['fe-wood', 'Woodwarden Boots', 'uncommon', 'hunter', 'Leather', 0], ['fe-tide', 'Deepdiver Boots', 'rare', 'guard', 'Mail', 1], ['fe-dust', 'Sunbleached Boots', 'rare', 'duelist', 'Leather', 2], ['fe-gloam', 'Sporekeeper Slippers', 'epic', 'calm', 'Cloth', 3], ['fe-frost', 'Longwinter Boots', 'epic', 'hardy', 'Mail', 4], ['fe-cinder', 'Kilnforged Sabatons', 'legendary', 'might', 'Plate', 5], ['fe-eclipse', 'Eclipsed Slippers', 'legendary', 'mystic', 'Cloth', 6]
  ]),
  ...list('neck', [['ne-tooth', 'Wolf Tooth Necklace', 'common', 'might', 'Amulet'], ['ne-moon', 'Moonstone Pendant', 'uncommon', 'calm', 'Amulet'], ['ne-eye', 'Eye of the Watcher', 'rare', 'duelist', 'Amulet'], ['ne-heart', 'Heart of the Mountain', 'epic', 'hardy', 'Amulet'], ['ne-star', 'Choker of the First Star', 'epic', 'mystic', 'Amulet'], ['ne-oath', 'Medallion of Kept Promises', 'legendary', 'balanced', 'Amulet', undefined, { note: 'Every link is a day you showed up.' }]]),
  ...list('ring', [['ri-copper', 'Copper Band', 'common', 'balanced', 'Ring'], ['ri-bone', 'Bone Ring', 'common', 'hardy', 'Ring'], ['ri-jade', 'Jade Loop', 'uncommon', 'swift', 'Ring'], ['ri-signet', 'Captain’s Signet', 'uncommon', 'guard', 'Ring'], ['ri-rune', 'Runed Ring', 'rare', 'mystic', 'Ring'], ['ri-blood', 'Bloodstone Band', 'rare', 'might', 'Ring'], ['ri-tide', 'Ring of Still Water', 'epic', 'calm', 'Ring'], ['ri-serpent', 'Coiled Serpent', 'epic', 'duelist', 'Ring'], ['ri-sun', 'Band of the Undying Sun', 'legendary', 'war', 'Ring']]),
  ...list('trinket', [
    ['tr-dice', 'Lucky Bones', 'uncommon', 'duelist', 'Trinket'], ['tr-drum', 'War Drum', 'uncommon', 'war', 'Trinket'], ['tr-eye', 'Frog in a Jar', 'rare', 'hardy', 'Trinket', undefined, { note: 'Ribbit.' }], ['tr-orb', 'Swirling Orb', 'rare', 'mystic', 'Trinket'], ['tr-idol', 'Idol of the Old Bear', 'epic', 'guard', 'Trinket'], ['tr-watch', 'Stopped Pocket Watch', 'epic', 'sage', 'Trinket', undefined, { note: 'Right twice a day. You only need it once.' }], ['tr-phoenix', 'Phoenix Ember', 'legendary', 'balanced', 'Trinket', undefined, { proc: ['Use: rises again, brighter.', .03] }]
  ]),
  ...list('off', [
    ['of-plank', 'Plank Shield', 'common', 'hardy', 'Shield'], ['of-round', 'Ironbound Buckler', 'uncommon', 'guard', 'Shield'], ['of-tome', "Apprentice's Tome", 'uncommon', 'mystic', 'Held in off hand'], ['of-kite', 'Kite Shield of the Watch', 'rare', 'guard', 'Shield'], ['of-lamp', 'Spirit Lamp', 'rare', 'calm', 'Held in off hand'], ['of-lion', 'Lionguard Bulwark', 'epic', 'guard', 'Shield'], ['of-skull', 'Whispering Skull', 'epic', 'mystic', 'Held in off hand'], ['of-aegis', 'Aegis of the Dawn', 'legendary', 'guard', 'Shield'],
    ['of-dirk', 'Parrying Dirk', 'uncommon', 'swift', 'Dagger'], ['of-claw', 'Raptor Claw', 'rare', 'duelist', 'Dagger'], ['of-kris', 'Serpent Kris', 'epic', 'swift', 'Dagger']
  ])
]
export const ITEM: Record<string, Item> = Object.fromEntries(ITEMS.map(i => [i.id, i]))
