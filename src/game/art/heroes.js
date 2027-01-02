/* The six peoples a hero can come from, and a soldier of the watch: what the poses need to know about each, and what they say.
   How they look is painted, see painted.js. The human is the face of the game and the one everyone starts as. */
import { tr } from '../../lib/words'

/** Shared by all: how long the bones are, so that anyone can wear anything. The head sits R above the shoulders. z: how tall they are. */
const RIG = { hip: 28, sp: 19.5, leg: 11.6, arm: 11.6, st: 14, neck: -9 }, LINES = { hi: tr('You again. Good. Let’s move.'), gear: tr('Now that feels right.'), stretch: tr('Loose. Quick. Ready.'), gym: tr('Put your back into it!'), food: tr('Never fight hungry.'), water: tr('Better. Much better.'), focus: tr('Quiet now. I see it.'), boss: tr('Bigger they are. You know the rest.') }
const like = (z, R, lines) => ({ rig: { ...RIG, R, z }, lines: { ...LINES, ...lines } })
/** Some are built another way: how high the hip is, how long the back, and how far one bends forward. */
const built = (z, R, hip, sp, stoop, lines) => { const h = like(z, R, lines); Object.assign(h.rig, { hip, sp, stoop }); return h }
const HEROES = {
  wanderer: like(1, 27),
  dwarf: like(0.92, 28, { hi: tr('Took you long enough.'), gym: tr('HEAVE!'), food: tr('Second breakfast!'), boss: tr('Finally, something my size.') }),
  elf: like(1.04, 25.5, { hi: tr('The wind is with us.'), stretch: tr('Like water.'), gym: tr('Strength is a kind of patience.'), boss: tr('It is only large.') }),
  orc: like(1, 26.5, { hi: tr('Up. We ride.'), gym: tr('MORE!'), focus: tr('Even thunder waits.'), boss: tr('Good. A real fight.') }),
  goblin: like(0.86, 28, { hi: tr('I have a great idea. Probably.'), gym: tr('Lever. It is all about the lever.'), food: tr('Is anyone eating that?'), boss: tr('How much is that thing worth?') }),
  darkelf: like(1.02, 25, { hi: tr('Do try to keep up.'), gear: tr('It suits me. Everything does.'), stretch: tr('Smooth as a knife.'), gym: tr('Is that all it weighs?'), food: tr('Even I get hungry.'), water: tr('Cold. Perfect.'), focus: tr('Hush. I am choosing.'), boss: tr('Kneel. Or fall. I am not fussy.') }),
  guard: like(1, 27),
  stone: built(1.16, 27.5, 24, 24.5, 0, {}), stone2: built(1.08, 26.5, 25, 22.5, 0, {}),
  thorn: built(1.1, 22, 37.5, 21.5, 0, {}), thorn2: built(1.08, 23, 37, 21, 0, {}),
  mouse: built(.77, 27, 27.5, 19.3, .02, {}), mouse2: built(.75, 27, 27.5, 19.2, .02, {}),
  mino: built(1.17, 23, 28, 25, .05, {}), mino2: built(1.1, 24.5, 28.5, 22, .02, {}),
  troll: built(1.1, 21, 36, 22, .1, {}), troll2: built(1.06, 22.5, 36, 21, .07, {}),
  hollow: built(1, 25, 29.5, 21, 0, {}), hollow2: built(.98, 25.5, 29.5, 20.5, 0, {})
}
/* The other one of each people, a woman where the first is a man and the other way round: same bones and same words, with a head and a chest of their own. */
for (const k of ['wanderer', 'dwarf', 'elf', 'orc', 'goblin', 'darkelf']) HEROES[k + '2'] = HEROES[k]
/** Race ids of the rules, and the figure that stands for each. 'ogre' is the saved id of the people that are now dark elves. */
const FIGURE = { human: 'wanderer', dwarf: 'dwarf', elf: 'elf', orc: 'orc', goblin: 'goblin', ogre: 'darkelf', stoneborn: 'stone', whisker: 'mouse', thornwood: 'thorn', minotaur: 'mino', troll: 'troll', hollow: 'hollow' }, BORN = { ogre: 'f' }
/** The figure for a people in an outfit. The outfit says man or woman (as), because it goes wherever somebody is drawn. Without it, or for another race than these, it is the one this people began with. */
const figure = (race, gear) => { const f = FIGURE[race] || 'wanderer', as = gear?.as; return (as === 'f' || as === 'm') && as !== (BORN[race] || 'm') ? f + '2' : f }
/** The people a figure is of, whichever of the two. */
const folkOf = hero => hero.replace('2', '')
export { figure, folkOf, HEROES }
