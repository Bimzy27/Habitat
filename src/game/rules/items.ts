import type { Item, Kind, Rarity, Slot } from './types'

// Ids match the drawings in ../art/gear.js and are saved in people's data, so never rename one.
export const REALMS = [
  { name: 'Dawnwood', bosses: ['Bramble', 'The Tusked One', 'Old Mossback'], set: 'Woodwarden' }, { name: 'Tidefall', bosses: ['Saltjaw', 'The Pale Diver', 'The Undertow'], set: 'Deepdiver' }, { name: 'Dustreach', bosses: ['Rattlebones', 'The Sun Eater', 'Bonepicker'], set: 'Sunbleached' }, { name: 'Gloamhollow', bosses: ['Sporeling King', 'The Damp', 'Mother Morel'], set: 'Sporekeeper' },
  { name: 'Frostspire', bosses: ['Icemaw', 'The White Hush', 'The Long Winter'], set: 'Longwinter' }, { name: 'Cinder', bosses: ['Slagfist', 'The Bellows', 'The Kiln King'], set: 'Kilnforged' }, { name: 'Last Eclipse', bosses: ['The Hollow Star', 'Dusk', 'Your Shadow'], set: 'Eclipsed' }
]
/** Relics fall from bosses. A second one of the same kind raises its level. */
export const RELICS = [
  { id: 'heart', name: 'Ember Heart', effect: (n: number) => `+${n * 8}% power` }, { id: 'stone', name: 'Whetstone', effect: (n: number) => `+${n * 10}% power from gear` }, { id: 'tooth', name: "Giant's Tooth", effect: (n: number) => `+${n * 10}% power against bosses` },
  { id: 'horn', name: 'War Horn', effect: (n: number) => `+${n * 5}% power on a full day` }, { id: 'glass', name: 'Hourglass', effect: (n: number) => `Habits surge ${n * 10}% further` }, { id: 'quill', name: 'Owl Quill', effect: (n: number) => `+${n * 4}% XP` },
  { id: 'coin', name: "Miser's Coin", effect: (n: number) => `+${n * 10}% gold` }, { id: 'lantern', name: 'Camp Lantern', effect: (n: number) => `Fights alone ${Math.min(24, n * 2)} hours longer` }, { id: 'clover', name: 'Iron Clover', effect: (n: number) => `Better odds in chests, step ${n}` }
]
export const TRACKS = [{ id: 'might', name: 'Might' }, { id: 'vigour', name: 'Vigour' }, { id: 'speed', name: 'Speed' }, { id: 'focus', name: 'Precision' }]
export const TOPICS = [
  { id: 'blade', name: 'Swordplay', effect: (n: number) => `+${n * 8}% power` }, { id: 'smith', name: 'Smithing', effect: (n: number) => `+${n * 8}% power from gear` }, { id: 'lore', name: 'Boss lore', effect: (n: number) => `+${n * 10}% power against bosses` },
  { id: 'breath', name: 'Breathing', effect: (n: number) => `Habits surge ${n * 10}% further` }, { id: 'trade', name: 'Haggling', effect: (n: number) => `+${n * 10}% gold` }
]
export const KINDS: Record<Kind, string> = { stretch: 'Suppleness', gym: 'Strength', move: 'Stamina', food: 'Nourishment', water: 'Clarity', rest: 'Rest', focus: 'Discipline' }
export const FROM: Record<Kind, string> = { stretch: 'Stretching', gym: 'Gym days', move: 'Steps and cardio', food: 'Logging meals', water: 'Drinking water', rest: 'Sleep and rest', focus: 'All other habits' }
export const SLOTS: Record<Slot, string> = { weapon: 'Weapon', head: 'Head', body: 'Body', back: 'Back' }
export const NOUN: Record<Slot, string> = { weapon: 'weapon', head: 'helmet', body: 'armour', back: 'back piece' }
export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary']

const list = (slot: Slot, rows: [string, string, Rarity, number?][]): Item[] => rows.map(([id, name, rarity, realm]) => ({ id, slot, name, rarity, realm }))
export const ITEMS: Item[] = [
  ...list('weapon', [
    ['knight', 'Oathkeeper', 'common'], ['breaker', 'Stonebreaker', 'common'], ['cleaver', 'Slab Cleaver', 'common'], ['runeblade', 'Runeblade', 'rare'], ['petal', 'Nightpetal', 'rare'], ['bell', 'Temple Bell', 'rare'],
    ['storm', 'Stormsplitter', 'epic'], ['soul', 'Soulreaver', 'epic'], ['lion', 'Lionheart', 'epic'], ['dragon', 'Dragonfang', 'legendary'], ['meteor', 'Fallen Star', 'legendary'], ['dawn', 'Dawnbringer', 'legendary'],
    ['thorn', 'Thornblade', 'epic', 0], ['anchor', 'Drowned Anchor', 'epic', 1], ['jaw', 'Wyrmjaw', 'epic', 2], ['maul', 'Rotcap Maul', 'epic', 3], ['fang', "Winter's Fang", 'epic', 4], ['kiln', 'Kiln Hammer', 'legendary', 5], ['black', 'Black Sun', 'legendary', 6]
  ]),
  ...list('head', [
    ['visor', 'Plumed Visor', 'common'], ['viking', 'Horned Helm', 'common'], ['hood', 'Shadow Hood', 'rare'], ['wizard', 'Stargazer Hat', 'rare'], ['crown', "King's Crown", 'epic'], ['dragonhelm', 'Dragon Helm', 'legendary'],
    ['antler', 'Antler Helm', 'epic', 0], ['abyss', 'Abyss Helm', 'epic', 1], ['skull', 'Beast Skull', 'epic', 2], ['rotcap', 'Rotcap', 'epic', 3], ['icecrown', 'Frost Crown', 'epic', 4], ['ember', 'Ember Helm', 'legendary', 5], ['sun', 'Halo of the Eclipse', 'legendary', 6]
  ]),
  ...list('body', [
    ['squire', "Squire's Tabard", 'common'], ['shadow', 'Shadow Leathers', 'rare'], ['paladin', 'Paladin Plate', 'epic'], ['scales', 'Dragonscale', 'legendary'],
    ['bark', 'Bark Plate', 'epic', 0], ['tidemail', 'Tidemail', 'epic', 1], ['nomad', 'Nomad Wraps', 'epic', 2], ['spore', 'Blight Robes', 'epic', 3], ['wolf', 'Wolf Furs', 'epic', 4], ['molten', 'Molten Plate', 'legendary', 5], ['starrobe', 'Star Robes', 'legendary', 6]
  ]),
  ...list('back', [
    ['traveller', "Traveller's Cape", 'common'], ['twin', 'Twin Blades', 'rare'], ['royal', 'Royal Mantle', 'rare'], ['seraph', 'Seraph Wings', 'epic'], ['wings', 'Dragon Wings', 'legendary'],
    ['leaf', 'Leaf Mantle', 'epic', 0], ['manta', 'Manta Cloak', 'epic', 1], ['banner', 'War Banner', 'epic', 2], ['jar', 'Soul Jar', 'epic', 3], ['icicle', 'Icicle Cloak', 'epic', 4], ['flame', 'Burning Cloak', 'legendary', 5], ['blades', 'Blade Wings', 'legendary', 6]
  ])
]
export const ITEM: Record<string, Item> = Object.fromEntries(ITEMS.map(i => [i.id, i]))
