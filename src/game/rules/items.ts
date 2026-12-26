import type { Item, Rarity, Slot } from './types'

// Ids match the drawings in ../art/gear.js and are saved in people's data, so never rename one.
export const REALMS = [
  { name: 'Dawnwood', boss: 'Old Mossback', set: 'Woodwarden' }, { name: 'Tidefall', boss: 'The Undertow', set: 'Deepdiver' }, { name: 'Dustreach', boss: 'Bonepicker', set: 'Sunbleached' }, { name: 'Gloamhollow', boss: 'Mother Morel', set: 'Sporekeeper' },
  { name: 'Frostspire', boss: 'The Long Winter', set: 'Longwinter' }, { name: 'Cinder', boss: 'The Kiln King', set: 'Kilnforged' }, { name: 'Last Eclipse', boss: 'Your Shadow', set: 'Eclipsed' }
]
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
