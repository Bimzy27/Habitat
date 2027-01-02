/* The page behind `node tools/prologue.mjs`: plays the opening scene (src/game/art/prologue.js) picture by picture, as fast as the computer can. */
import '@fontsource/lilita-one'
import '@fontsource-variable/figtree'
import { Prologue, KITS, RAGS, heroOf } from '/src/game/art/prologue.js'
import { duelPieces, heroPieces, need } from '/src/game/art/painted.js'
import { sight } from '/src/game/art/scenes.js'
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(W * 16 / 9); document.body.append(cv)
let z = +(q.get('seed') || 7); Math.random = () => { z = (z * 16807) % 2147483647; return z / 2147483647 } // the same film every time
await Promise.all([document.fonts.load('400 20px "Lilita One"'), document.fonts.load('600 15px "Figtree Variable"'), sight(6), sight(0)]); await need([...Object.values(KITS).flatMap(k => heroPieces(heroOf('human'), k.gear)), ...heroPieces(heroOf('human'), RAGS), ...duelPieces(6)])
const f = new Prologue(cv, { race: 'human', might: 200 }); f.run2(f.script()); window.f = f
/** Goes on by n sixtieths of a second and hands back the picture. */
window.shoot = async (n, type = 'image/jpeg', quality = .93) => { for (let i = 0; i < n; i++) f.step(1 / 60); if (type) { f.draw(); const b = await new Promise(r => cv.toBlob(r, type, quality)), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return [btoa(s), !!f.over] } return [null, !!f.over] }
window.notes = () => ({ sounds: f.sounds, marks: f.marks, secs: f.real })
document.title = 'ready'
