/* The six peoples a hero can come from, and a soldier of the watch: what the poses need to know about each, and what they say.
   How they look is painted, see painted.js. The human is the face of the game and the one everyone starts as. */
/** Shared by all: how long the bones are, so that anyone can wear anything. The head sits R above the shoulders. z: how tall they are. */
const RIG = { hip: 28, sp: 19.5, leg: 11.6, arm: 11.6, st: 14, neck: -9 }, LINES = { hi: 'You again. Good. Let’s move.', gear: 'Now that feels right.', stretch: 'Loose. Quick. Ready.', gym: 'Put your back into it!', food: 'Never fight hungry.', water: 'Better. Much better.', focus: 'Quiet now. I see it.', boss: 'Bigger they are. You know the rest.' }
const like = (z, R, lines) => ({ rig: { ...RIG, R, z }, lines: { ...LINES, ...lines } })
const HEROES = {
  wanderer: like(1, 27),
  dwarf: like(0.92, 28, { hi: 'Took you long enough.', gym: 'HEAVE!', food: 'Second breakfast!', boss: 'Finally, something my size.' }),
  elf: like(1.04, 25.5, { hi: 'The wind is with us.', stretch: 'Like water.', gym: 'Strength is a kind of patience.', boss: 'It is only large.' }),
  orc: like(1, 26.5, { hi: 'Up. We ride.', gym: 'MORE!', focus: 'Even thunder waits.', boss: 'Good. A real fight.' }),
  goblin: like(0.86, 28, { hi: 'I have a great idea. Probably.', gym: 'Lever. It is all about the lever.', food: 'Is anyone eating that?', boss: 'How much is that thing worth?' }),
  darkelf: like(1.02, 25, { hi: 'Do try to keep up.', gear: 'It suits me. Everything does.', stretch: 'Smooth as a knife.', gym: 'Is that all it weighs?', food: 'Even I get hungry.', water: 'Cold. Perfect.', focus: 'Hush. I am choosing.', boss: 'Kneel. Or fall. I am not fussy.' }),
  guard: like(1, 27)
}
/** Race ids of the rules, and the figure that stands for each. 'ogre' is the saved id of the people that are now dark elves. */
const FIGURE = { human: 'wanderer', dwarf: 'dwarf', elf: 'elf', orc: 'orc', goblin: 'goblin', ogre: 'darkelf' }
export { FIGURE, HEROES }
