/* The page behind `node tools/prologue.mjs`: plays the opening (src/game/art/opening.js) picture by picture, as fast as the computer can. */
import '@fontsource/lilita-one'
import '@fontsource-variable/figtree'
import { Opening, SHOTS, TALK, FAST } from '/src/game/art/opening.js'
import { KITS, RAGS, heroOf } from '/src/game/art/prologue.js'
import { duelPieces, heroPieces, need } from '/src/game/art/painted.js'
import { sight } from '/src/game/art/scenes.js'
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(W * 16 / 9); document.body.append(cv)
let z = 7; Math.random = () => { z = (z * 16807) % 2147483647; return z / 2147483647 }
const clips = {}, load = async (n, i) => { const r = await fetch(`/out/opening/${n}/${String(i).padStart(3, '0')}.jpg`); return createImageBitmap(await r.blob()) }
await Promise.all([document.fonts.load('400 20px "Lilita One"'), document.fonts.load('600 15px "Figtree Variable"'), sight(6), sight(0)]); await need([...Object.values(KITS).flatMap(k => heroPieces(heroOf('human'), k.gear)), ...heroPieces(heroOf('human'), RAGS), ...duelPieces(6)])
const f = new Opening(cv, { race: 'human', might: 200, clips }); f.run2(f.script()); window.f = f
/** Only the pictures of this moment are kept unpacked: all of them together take gigabytes. */
const near = async () => { for (const n in clips) if (n !== f.shot) { clips[n].forEach(b => b.close()); delete clips[n] } if (f.shot) clips[f.shot] ||= await Promise.all(Array.from({ length: 124 }, (_, i) => load(f.shot, i + 1))) }
window.shoot = async (n, type = 'image/jpeg', quality = .93) => { for (let i = 0; i < n; i++) f.step(1 / 60); if (type) { await near(); f.draw(); const b = await new Promise(r => cv.toBlob(r, type, quality)), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return [btoa(s), !!f.over] } return [null, !!f.over] }
window.notes = () => ({ sounds: f.sounds, marks: f.marks, secs: f.real, talk: TALK, shots: SHOTS, fast: FAST })
document.title = 'ready'
