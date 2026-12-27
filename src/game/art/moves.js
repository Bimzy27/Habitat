/* Moves are key poses. Each key: [time 0-1, pose, easing].
   sw = sword angle to wind up to (0 is forward, negative is up), d = swing from there, fl = 1 upright swing, .28 flat swing,
   re = reach of the hands, lean, ox = step forward, jy = height, cr = crouch, rot = body flip, sy = stretch.
   ev: [time, what happens]. */
const PI = Math.PI
const MOVES = {
  chop: { dur: .4, k: [[.3, { sw: -2.5, lean: -.25, ox: -5, cr: 2, sy: 1.08 }, 'w'], [.44, { d: 3.35, lean: .42, ox: 15, cr: 8, sy: .88 }, 's'], [.66, { d: .1, sy: .97 }], [1, { lean: .1, ox: 8, cr: 3, sy: 1 }]], ev: [[.38, 'hit'], [.37, 'arc', -2.3, .9]] },
  rise: { dur: .42, k: [[.3, { sw: 2.35, lean: .3, ox: 2, cr: 10, sy: .88 }, 'w'], [.45, { d: -4, lean: -.22, ox: 14, jy: -13, cr: 0, sy: 1.14 }, 's'], [.66, { d: -.12, jy: -9, sy: 1.04 }], [1, { lean: 0, ox: 8, jy: 0, sy: 1 }]], ev: [[.39, 'hit', { up: 150 }], [.38, 'arc', 1.2, -2]] },
  sweep: { dur: .42, k: [[.28, { sw: 2.95, fl: .28, lean: -.12, ox: -4, cr: 6, sy: .95 }, 'w'], [.46, { d: -3.4, lean: .3, ox: 18, cr: 7, sy: .92 }, 's'], [.66, { d: -.15 }], [1, { fl: 1, lean: .05, ox: 8, cr: 2, sy: 1 }]], ev: [[.36, 'hit'], [.36, 'flat', 2.6, -.5]] },
  back: { dur: .4, k: [[.22, { sw: -.5, fl: .28, lean: .3, ox: 10, cr: 6 }, 'w'], [.42, { d: 3.6, lean: -.1, ox: 16, cr: 5, sy: .95 }, 's'], [.62, { d: .12 }], [1, { fl: 1, lean: .05, ox: 8, cr: 2, sy: 1 }]], ev: [[.3, 'hit'], [.3, 'flat', -.5, 2.7]] },
  spin: { dur: .78, k: [[.18, { sw: 2.9, fl: .28, lean: -.1, cr: 9, sy: .9 }, 'w'], [.76, { d: -13, lean: .12, ox: 30, cr: 3, sy: 1.04 }, 'l'], [1, { d: -.6, fl: 1, ox: 10, cr: 2, sy: 1 }]], ev: [[.24, 'hit'], [.24, 'flat', 2.8, -3.2], [.42, 'hit'], [.43, 'flat', 2.8, -3.2], [.6, 'hit'], [.6, 'flat', 2.8, -3.2]] },
  thrust: { dur: .36, k: [[.34, { sw: 0, fl: 1, re: -10, lean: -.28, ox: -12, cr: 8, sy: .94 }, 'w'], [.44, { d: 0, re: 30, lean: .5, ox: 30, cr: 7, sy: .92 }, 's'], [.68, { re: 27 }], [1, { re: 15, lean: .1, ox: 10, cr: 2, sy: 1 }]], ev: [[.38, 'hit', { far: 1.35 }], [.36, 'lance']] },
  slam: { dur: .74, k: [[.38, { sw: -2.35, lean: -.3, ox: 12, jy: -84, cr: -4, sy: 1.14 }, 'o'], [.48, { d: 3.15, lean: .5, ox: 32, jy: 0, cr: 13, sy: .74 }, 'i'], [.7, { d: .02, sy: .96 }], [1, { lean: .1, ox: 10, cr: 3, sy: 1 }]], ev: [[.44, 'arc', -2, 1], [.48, 'quake']] },
  launch: { dur: .46, k: [[.3, { sw: 2.5, lean: .34, cr: 13, sy: .8 }, 'w'], [.5, { d: -4.2, lean: -.2, ox: 20, jy: -74, cr: -3, sy: 1.2 }, 's'], [1, { jy: -78, sy: 1.02 }]], air: 1, ev: [[.36, 'hit', { up: 330 }], [.36, 'arc', 1.4, -2.2]] },
  flip: { dur: .56, k: [[.12, { sw: .15, lean: .2, jy: -80, sy: .9 }], [.72, { d: 0, rot: 2 * PI, jy: -66, ox: 34 }, 'l'], [1, { jy: 0, ox: 16, cr: 8, sy: .86 }, 'i']], ev: [[.26, 'hit', { up: 120 }], [.5, 'hit', { up: 60 }], [.9, 'land']] },
  dash: { dur: .62, k: [[.26, { sw: 2.95, fl: .5, lean: .36, ox: -16, cr: 13, sy: .84 }, 'w'], [.34, { d: -3, lean: .55, ox: 96, cr: 9, sy: .86 }, 's'], [.62, { d: -.1, fl: 1 }], [.8, { ox: 50, jy: -20, lean: -.1, sy: 1.06 }], [1, { ox: 8, jy: 0, cr: 3, sy: 1 }]], ghost: 1, ev: [[.3, 'streak'], [.5, 'cuts', 7], [.56, 'hit', { far: 1.7 }]] },
  drag: { dur: .58, k: [[.18, { sw: 2.72, lean: .45, ox: -10, cr: 9, sy: .9 }, 'w'], [.44, { d: -.1, ox: 26, lean: .5 }, 'l'], [.56, { d: -4.6, lean: -.28, ox: 34, jy: -18, cr: 0, sy: 1.16 }, 's'], [.76, { d: -.1, jy: -12 }], [1, { lean: 0, ox: 10, jy: 0, sy: 1 }]], ev: [[.2, 'scrape'], [.28, 'scrape'], [.36, 'scrape'], [.43, 'scrape'], [.49, 'hit', { up: 240 }], [.48, 'arc', 1.5, -2.3]] },
  toss: { dur: .86, k: [[.2, { sw: -2.6, lean: -.32, ox: -8, cr: 5, sy: 1.05 }, 'w'], [.3, { d: 2.6, lean: .5, ox: 14, cr: 6, sy: .9 }, 's'], [.84, { lean: .2, ox: 6, cr: 3, sy: 1 }], [.92, { lean: -.22, ox: -4 }, 's'], [1, { lean: 0, ox: 4 }]], fly: [.28, .88], ev: [[.42, 'hit', { far: 1.5 }], [.6, 'hit', { far: 1.7 }], [.76, 'hit', { far: 1.3 }]] },
  // bow: pl is how far the string is drawn
  shot: { dur: .46, k: [[.46, { sw: 0, fl: 1, re: 21, lean: -.06, ox: -3, cr: 4, pl: 1 }, 'w'], [.54, { d: 0, pl: 0, re: 19, lean: -.16, ox: -9 }, 's'], [1, { lean: 0, ox: -2, cr: 2 }]], ev: [[.5, 'arrow']] },
  volley: { dur: .8, k: [[.18, { sw: -.12, fl: 1, re: 21, lean: -.05, cr: 6, pl: 1 }, 'w'], [.23, { pl: 0, ox: -4 }, 's'], [.42, { sw: 0, pl: 1 }, 'w'], [.47, { pl: 0, ox: -8 }, 's'], [.66, { sw: .1, pl: 1 }, 'w'], [.71, { pl: 0, ox: -12, lean: -.14 }, 's'], [1, { sw: 0, lean: 0, ox: 0, cr: 0 }]], ev: [[.21, 'arrow', -.1, .9], [.45, 'arrow', 0, .9], [.69, 'arrow', .08, .9]] },
  pierce: { dur: .74, k: [[.62, { sw: 0, fl: 1, re: 23, lean: -.14, ox: -8, cr: 9, pl: 1.15 }, 'w'], [.68, { pl: 0, re: 18, lean: -.32, ox: -22 }, 's'], [1, { lean: 0, ox: 0, cr: 0 }]], ev: [[.15, 'charge'], [.35, 'charge'], [.64, 'arrow', 0, 2.2, 1], [.64, 'streak']] },
  sky: { dur: .8, k: [[.42, { sw: -1.05, fl: 1, re: 20, lean: -.26, cr: 6, pl: 1.1 }, 'w'], [.5, { pl: 0, re: 17 }, 's'], [1, { sw: -.2, lean: 0, cr: 0 }]], ev: [[.46, 'arrow', -1.05, 0], [.5, 'rain', 8]] },
  hop: { dur: .62, k: [[.14, { sw: .2, fl: 1, cr: 12, sy: .82, ox: 4 }], [.42, { sw: .32, jy: -66, ox: -26, cr: -3, sy: 1.08, lean: -.12, pl: 1 }, 'o'], [.5, { pl: 0 }, 's'], [1, { sw: 0, jy: 0, ox: -8, cr: 6, sy: .9, lean: 0 }, 'i']], ev: [[.46, 'arrow', .3, 1.4], [.94, 'land']] },
  // staff and wand
  cast: { dur: .52, k: [[.42, { sw: -2.1, fl: 1, lean: -.2, ox: -5, re: 9, cr: 3 }, 'w'], [.54, { d: 1.72, lean: .3, ox: 12, re: 24, cr: 5 }, 's'], [1, { lean: .05, ox: 4, re: 16, cr: 0 }]], ev: [[.06, 'charge'], [.5, 'bolt']] },
  barrage: { dur: .9, k: [[.2, { sw: -1.2, fl: 1, lean: -.12, re: 12 }, 'w'], [.28, { sw: -.3, re: 24, lean: .2, ox: 6 }, 's'], [.46, { sw: -.95, re: 14 }, 'w'], [.54, { sw: -.2, re: 25, ox: 9 }, 's'], [.72, { sw: -.95, re: 14 }, 'w'], [.8, { sw: -.1, re: 26, ox: 13, lean: .3 }, 's'], [1, { sw: -.6, lean: 0, ox: 2, re: 15 }]], ev: [[.05, 'charge'], [.27, 'bolt', -.06, .8, .8], [.53, 'bolt', 0, .8, .8], [.79, 'bolt', .05, 1.1, 1.15]] },
  nova: { dur: .74, k: [[.4, { sw: -1.57, fl: 1, lean: -.1, jy: -40, re: 24, sy: 1.12 }, 'o'], [.5, { sw: -1.5, jy: 0, re: 8, cr: 12, sy: .8 }, 'i'], [.72, { sy: .97 }], [1, { sw: -1.4, cr: 0, re: 15, sy: 1 }]], ev: [[.05, 'charge'], [.2, 'charge'], [.5, 'nova']] },
  comet: { dur: .96, k: [[.5, { sw: -1.6, fl: 1, lean: -.22, re: 26, cr: -2, sy: 1.08 }, 'w'], [.6, { sw: -.5, lean: .32, ox: 10, re: 24, cr: 8, sy: .92 }, 's'], [1, { sw: -1.2, lean: 0, ox: 0, re: 15, cr: 0, sy: 1 }]], ev: [[.05, 'charge'], [.2, 'charge'], [.35, 'charge'], [.56, 'comet']] },
  // shield
  bash: { dur: .5, k: [[.32, { sw: -2.4, lean: -.24, ox: -12, cr: 7, sy: .94 }, 'w'], [.44, { d: .1, lean: .42, ox: 42, cr: 5, sy: .92 }, 's'], [.64, { ox: 36 }], [1, { lean: .05, ox: 8, cr: 2, sy: 1 }]], ev: [[.42, 'hit', { push: 190, d: 1.2, shake: 6 }], [.42, 'streak']] },
  wave: { dur: .72, k: [[.5, { sw: -2.55, lean: -.34, ox: -10, cr: 9, sy: .92 }, 'w'], [.6, { d: 3.4, lean: .5, ox: 20, cr: 9, sy: .86 }, 's'], [.8, { d: .05 }], [1, { lean: .1, ox: 8, cr: 3, sy: 1 }]], ev: [[.06, 'charge'], [.2, 'charge'], [.34, 'charge'], [.56, 'hit'], [.55, 'arc', -2.3, 1], [.56, 'beam']] }
}
const COMBOS = { Woodcutter: ['chop', 'rise', 'sweep'], Whirlwind: ['sweep', 'back', 'spin'], Skyfall: ['launch', 'flip', 'slam'], Needlepoint: ['thrust', 'thrust', 'dash'], Earthbreaker: ['drag', 'chop', 'slam'], Boomerang: ['toss', 'back', 'rise'], Moonrise: ['rise', 'chop', 'wave'], Tempest: ['dash', 'spin', 'launch', 'flip', 'wave'] }
/** Each way of fighting has its own chains. More of them open with his level. */
const WAYS = {
  bow: { Quickdraw: ['shot', 'shot', 'volley'], Piercer: ['shot', 'pierce'], Rainmaker: ['shot', 'sky'], Skirmisher: ['hop', 'volley'], Deadeye: ['hop', 'pierce'] },
  staff: { Sparks: ['cast', 'cast'], Barrage: ['cast', 'barrage'], Nova: ['cast', 'nova'], Comet: ['barrage', 'comet'], Cataclysm: ['nova', 'comet'] },
  shield: { Bulwark: ['bash', 'chop'], 'Hold the line': ['bash', 'rise', 'sweep'], Earthbreaker: ['bash', 'slam'], Whirlwind: ['bash', 'back', 'spin'], Skyfall: ['launch', 'flip', 'slam'] }
}
/** Powers were written for a sword. This is what they become in other hands. */
const INSTEAD = { bow: { slam: 'sky', dash: 'hop', spin: 'volley', launch: 'hop', flip: 'pierce' }, staff: { slam: 'comet', dash: 'cast', spin: 'barrage', launch: 'nova', flip: 'cast' } }
export { PI, MOVES, COMBOS, INSTEAD, WAYS }
