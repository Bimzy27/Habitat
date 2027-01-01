/* What the drawings need to know about each item beyond its painting, keyed by item id. The paintings themselves are in src/assets/items
   (the item on its own) and src/assets/pieces (worn, see painted.js). Names, rarity and power live in ../rules/items.ts, so either side can change alone. */
/** Colours of light: [core, light, main, deep]. An item with one leaves trails and sparks in it. */
const GLOW = {
  wood: ['#ffffff', '#ecffd6', '#a4ee6c', '#2f9a4a'], tide: ['#ffffff', '#cdfbff', '#38d6ff', '#1266d6'], dust: ['#ffffff', '#dafff5', '#3cf0d0', '#0f8f9a'], gloam: ['#ffffff', '#ffdcff', '#ff5fe0', '#8a1fd0'],
  frost: ['#ffffff', '#eafaff', '#79c9ff', '#2f6ae8'], cinder: ['#ffffff', '#fff0b4', '#ff9a2e', '#d63a0a'], eclipse: ['#ffffff', '#fffae0', '#ffd96c', '#b8842a'],
  dull: ['#ffffff', '#f1ece0', '#cfc4ae', '#8a7c66'], steel: ['#ffffff', '#eef4ff', '#b9d0ff', '#5b78c8'], stone: ['#ffffff', '#fff3d8', '#e8c48a', '#94643a'], blood: ['#ffffff', '#ffe0d8', '#ff6a6a', '#a81f3c'], rune: ['#ffffff', '#e2dcff', '#9a84ff', '#4a2fd0'], petal: ['#ffffff', '#ffe6f2', '#ff8fc0', '#c22f7a'],
  molten: ['#ffffff', '#ffe27a', '#ff8a1e', '#c22a0c'], moon: ['#ffffff', '#dcebff', '#9cc4ff', '#4a6fd8'], night: ['#ffffff', '#f0c8ff', '#b04aff', '#4c12a0'],
  brass: ['#ffffff', '#fff2c0', '#ffcf4a', '#c07a10'], storm: ['#ffffff', '#fffcd0', '#ffe63a', '#3a7bff'], soul: ['#ffffff', '#dcffe9', '#5dffb0', '#0f8a5c'], dragon: ['#ffffff', '#ffe4b8', '#ff6a3c', '#a30f1e'], star: ['#ffffff', '#ffe6fb', '#ff7ab8', '#6a2fc0'], dawn: ['#ffffff', '#fffbe6', '#ffe27a', '#e09a1a'], oath: ['#ffffff', '#dcfff8', '#2fe0c8', '#0f8f86']
}
/** Every item by the slot it goes in, with its light. */
const LIST = {
  weapon: 'aw-axe-1:molten aw-axe-2:molten aw-axe-3:molten aw-axe-4:molten aw-bow-1:moon aw-bow-2:moon aw-bow-3:moon aw-bow-4:moon aw-staff-1:night aw-staff-2:night aw-staff-3:night aw-staff-4:night oa-blade-1 oa-blade-2:oath oa-blade-3:oath oa-bow-1 oa-bow-2:oath oa-bow-3:oath oa-staff-1 oa-staff-2:oath oa-staff-3:oath club:dull bo-bent st-twig knight:steel breaker:stone cleaver:blood runeblade:rune petal:petal bell:brass storm:storm soul:soul lion:brass dragon:dragon meteor:star dawn:dawn ax-wood ax-doom:rune da-shiv da-viper:wood bo-short bo-long bo-wind:tide bo-star:star bo-cross:steel st-oak:wood st-moon:frost st-ember:cinder st-tree:dawn wd-spark:storm wd-void:star thorn:wood anchor:tide jaw:dust maul:gloam fang:frost kiln:cinder black:eclipse bo-yew bo-bolt bo-horn bo-twin bo-blade:blood bo-bat:blood bo-ice:frost bo-snake:soul bo-drake:dragon bo-thunder:storm st-crook wd-bone st-lamp st-raven:tide wd-rose:blood st-hour:dust wd-comet:frost st-claw:dragon st-crown:rune pi-vein:soul wd-vein:soul ax-amber:cinder st-amber:cinder sp-wreck:tide bo-wreck:tide',
  head: 'visor:steel hood:rune wizard:rune viking:steel crown:dawn dragonhelm:dragon antler:wood abyss:tide skull:dust rotcap:gloam icecrown:frost ember:cinder sun:eclipse he-vein:soul he-amber:cinder he-wreck:tide',
  body: 'rags squire shadow paladin scales bark:wood tidemail:tide nomad spore wolf molten:cinder starrobe:eclipse bd-vein:soul bd-amber:cinder bd-wreck:tide',
  back: 'traveller royal twin seraph:dawn wings:dragon leaf:wood manta:tide banner:dust jar:gloam icicle:frost flame:cinder blades:eclipse ba-vein ba-amber:cinder ba-wreck:tide',
  shoulder: 'sh-wood:wood sh-tide:tide sh-dust:dust sh-gloam:gloam sh-frost:frost sh-cinder:cinder sh-eclipse:eclipse sh-pads sh-hide sh-iron sh-rune:rune sh-lion:brass sh-storm:storm sh-dragon:dragon sh-vein:soul sh-amber:cinder sh-wreck:tide',
  hands: 'ha-wood:wood ha-tide:tide ha-dust:dust ha-gloam:gloam ha-frost:frost ha-cinder:cinder ha-eclipse:eclipse ha-wraps ha-hide ha-iron ha-rune:rune ha-lion:brass ha-giant:stone ha-vein:soul ha-amber:cinder ha-wreck:tide',
  wrist: 'wr-wood:wood wr-tide:tide wr-dust:dust wr-gloam:gloam wr-frost:frost wr-cinder:cinder wr-eclipse:eclipse wr-cord wr-hide wr-iron wr-rune:rune wr-vein:soul wr-amber:cinder wr-wreck:tide',
  waist: 'wa-wood:wood wa-tide:tide wa-dust:dust wa-gloam:gloam wa-frost:frost wa-cinder:cinder wa-eclipse:eclipse wa-rope wa-hide wa-iron wa-champ:blood wa-vein:soul wa-amber:cinder wa-wreck:tide',
  legs: 'le-wood:wood le-tide:tide le-dust:dust le-gloam:gloam le-frost:frost le-cinder:cinder le-eclipse:eclipse le-rags le-wool le-hide le-iron le-rune:rune le-lion:brass le-vein:soul le-amber:cinder le-wreck:tide',
  feet: 'fe-wood:wood fe-tide:tide fe-dust:dust fe-gloam:gloam fe-frost:frost fe-cinder:cinder fe-eclipse:eclipse fe-rags fe-shoes fe-hide fe-iron fe-rune:rune fe-road:wood fe-vein:soul fe-amber:cinder fe-wreck:tide',
  neck: 'ne-tooth ne-moon:frost ne-eye:wood ne-heart:blood ne-star:tide ne-oath:dawn ne-wolf ne-tear:tide',
  ring: 'ri-copper ri-bone ri-jade:wood ri-signet ri-rune:rune ri-blood:blood ri-tide:tide ri-serpent:wood ri-sun:dawn ri-thorn:blood ri-skull:soul',
  trinket: 'tr-dice tr-drum tr-eye tr-orb:star tr-idol:wood tr-watch:brass tr-phoenix:cinder tr-compass:dust tr-egg:dragon',
  off: 'of-plank of-round of-tome:rune of-kite of-lamp:soul of-lion:brass of-skull:gloam of-aegis:dawn of-dirk:steel of-claw:dust of-kris:gloam of-spike of-horn:blood of-grim:cinder of-storm:storm of-eagle:dawn of-vein:soul of-amber:cinder of-wreck:tide'
}
const ART = {}; for (const slot in LIST) for (const s of LIST[slot].split(' ')) { const [id, x] = s.split(':'); ART[id] = { slot, ...(x && { x }) } }
const mark = (key, l) => { for (const [v, ids] of l) for (const id of ids.split(' ')) ART[id][key] = v }
/** How it is held, if not as a blade. How long it is, next to an ordinary weapon. What the other hand carries, and what is stiff on his back where the rest are capes. */
mark('way', [['bow', 'aw-bow-1 aw-bow-2 aw-bow-3 aw-bow-4 oa-bow-1 oa-bow-2 oa-bow-3 bo-bent bo-short bo-long bo-wind bo-star bo-cross bo-yew bo-bolt bo-horn bo-twin bo-blade bo-bat bo-ice bo-snake bo-drake bo-thunder bo-wreck'], ['staff', 'aw-staff-1 aw-staff-2 aw-staff-3 aw-staff-4 oa-staff-1 oa-staff-2 oa-staff-3 st-twig st-oak st-moon st-ember st-tree wd-spark wd-void st-crook wd-bone st-lamp st-raven wd-rose st-hour wd-comet st-claw st-crown wd-vein st-amber']])
mark('long', [[0.86, 'knight soul thorn'], [0.82, 'cleaver'], [0.9, 'petal'], [0.84, 'storm jaw'], [0.56, 'da-shiv'], [0.62, 'da-viper wd-spark wd-bone'], [0.7, 'wd-void wd-rose wd-comet wd-vein'], [0.88, 'fang']])
mark('held', [['shield', 'of-plank of-round of-kite of-lion of-aegis of-spike of-horn of-eagle of-vein of-amber of-wreck'], ['tome', 'of-tome of-grim'], ['lamp', 'of-lamp'], ['skull', 'of-skull of-storm'], ['blade', 'of-dirk of-claw of-kris']])
mark('pack', [[1, 'twin seraph wings jar blades']])

/** How grand an item is, 0 to 5. It has to follow the quality in ../rules/items.ts (a test checks). Below 3 nothing on it gives off light, and it decides
 *  how big a weapon, helmet or shoulder is, so a hero grows from a beggar into a legend even when he is small on the screen. */
const GRADES = [
  'club bo-bent st-twig rags le-rags fe-rags',
  'knight breaker ax-wood da-shiv bo-short st-oak visor squire traveller sh-pads ha-wraps wr-cord wa-rope le-wool fe-shoes ne-tooth ri-copper ri-bone of-plank bo-yew bo-bolt st-crook',
  'oa-blade-1 oa-bow-1 oa-staff-1 poor cleaver wd-spark thorn viking antler bark leaf sh-hide sh-iron sh-wood ha-hide ha-iron ha-wood wr-hide wr-wood wa-hide wa-iron wa-wood le-hide le-iron le-wood fe-hide fe-iron fe-wood ne-moon ri-jade ri-signet tr-dice tr-drum of-round of-tome of-dirk bo-horn bo-twin wd-bone st-lamp ne-wolf of-spike',
  'runeblade petal bell bo-long st-moon anchor jaw hood wizard abyss skull shadow tidemail nomad twin royal manta banner sh-rune sh-lion sh-tide sh-dust ha-rune ha-lion ha-tide ha-dust wr-iron wr-rune wr-tide wr-dust wa-tide wa-dust le-rune le-tide le-dust fe-rune fe-tide fe-dust ne-eye ri-rune ri-blood tr-eye tr-orb of-kite of-lamp of-claw bo-blade bo-bat bo-ice st-raven wd-rose st-hour ri-thorn tr-compass of-horn of-storm',
  'oa-blade-2 oa-bow-2 oa-staff-2 storm soul lion ax-doom da-viper bo-cross bo-wind st-ember wd-void maul fang crown rotcap icecrown paladin spore wolf seraph jar icicle sh-storm sh-gloam sh-frost ha-giant ha-gloam ha-frost wr-gloam wr-frost wa-champ wa-gloam wa-frost le-lion le-gloam le-frost fe-road fe-gloam fe-frost ne-heart ne-star ri-tide ri-serpent tr-idol tr-watch of-lion of-skull of-kris bo-snake bo-drake wd-comet st-claw ne-tear ri-skull of-grim he-vein bd-vein ba-vein sh-vein ha-vein wr-vein wa-vein le-vein fe-vein of-vein he-amber bd-amber ba-amber sh-amber ha-amber wr-amber wa-amber le-amber fe-amber of-amber he-wreck bd-wreck ba-wreck sh-wreck ha-wreck wr-wreck wa-wreck le-wreck fe-wreck of-wreck wd-vein ax-amber sp-wreck',
  'aw-axe-1 aw-axe-2 aw-axe-3 aw-axe-4 aw-bow-1 aw-bow-2 aw-bow-3 aw-bow-4 aw-staff-1 aw-staff-2 aw-staff-3 aw-staff-4 oa-blade-3 oa-bow-3 oa-staff-3 dragon meteor dawn bo-star st-tree kiln black dragonhelm ember sun scales molten starrobe wings flame blades sh-dragon sh-cinder sh-eclipse ha-cinder ha-eclipse wr-cinder wr-eclipse wa-cinder wa-eclipse le-cinder le-eclipse fe-cinder fe-eclipse ne-oath ri-sun tr-phoenix of-aegis bo-thunder st-crown tr-egg of-eagle pi-vein st-amber bo-wreck'
]
GRADES.forEach((l, g) => { for (const id of l.split(' ')) if (ART[id]) ART[id].g = g })
const GROW = { weapon: [.72, .8, .9, 1, 1.08, 1.16], shoulder: [.6, .66, .8, .94, 1.06, 1.24], head: [1, 1, 1, 1.03, 1.08, 1.15] }, SEEN = ['weapon', 'weapon', 'head', 'shoulder', 'body', 'back', 'hands', 'legs', 'feet']
const grow = (slot, id) => GROW[slot][ART[id]?.g ?? 3]
/** The light a whole outfit gives off: 0 none, 1 once most of it is epic, 2 on the way to legendary, 3 when nearly all of it is. */
const gloryOf = gear => { const n = SEEN.reduce((a, k) => a + (ART[gear?.[k]]?.g ?? 0), 0) / SEEN.length; return n >= 4.7 ? 3 : n >= 4.2 ? 2 : n >= 3.5 ? 1 : 0 }
export { ART, GLOW, gloryOf, grow }
