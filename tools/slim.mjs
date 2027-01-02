// Takes out of the phone app what only the website needs. Capacitor runs it by itself after it has copied the built app ("capacitor:copy:after" in package.json).
// The website keeps everything: it shows these pictures to browsers and to other apps, and plays the music as MP3, because not every browser knows Opus.
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

if (process.env.CAPACITOR_PLATFORM_NAME === 'android') {
  const at = 'android/app/src/main/assets/public', songs = readdirSync(join(at, 'assets')).filter(f => /^music-/.test(f)), song = f => f.match(/^music-([a-z]+)/)[1]
  const small = new Set(songs.filter(f => f.endsWith('.opus')).map(song)), big = songs.filter(f => f.endsWith('.mp3'))
  const alone = big.filter(f => !small.has(song(f))); if (!big.length || alone.length) throw Error('Music without a small version for the phone: ' + (alone.join(', ') || 'none was found'))
  const film = readdirSync(join(at, 'assets')).filter(f => /^opening-.*\.(mp4|webm)$/.test(f)); if (film.length !== 2) throw Error('The opening should be there as MP4 and as WebM: ' + film.join(', '))
  const out = ['share.jpg', 'icon-512.png', 'icon-maskable.png', ...[...big, ...film.filter(f => f.endsWith('.mp4'))].map(f => join('assets', f))], gone = out.filter(f => !existsSync(join(at, f))); if (gone.length) throw Error('Not there any more, so change tools/slim.mjs: ' + gone.join(', '))
  let n = 0; for (const f of out) { n += statSync(join(at, f)).size; rmSync(join(at, f)) }
  console.log(`Left ${out.length} files out of the phone app that only the website needs: ${(n / 1e6).toFixed(1)} MB`)
}
// iPhones only know Opus since iOS 18.4, so there it is the other way round: the MP3s stay, and the opening as MP4.
if (process.env.CAPACITOR_PLATFORM_NAME === 'ios') {
  const at = 'ios/App/App/public', out = ['share.jpg', 'icon-512.png', 'icon-maskable.png', ...readdirSync(join(at, 'assets')).filter(f => /^music-.*\.opus$|^opening-.*\.webm$/.test(f)).map(f => join('assets', f))]
  for (const f of out) rmSync(join(at, f)); console.log(`Left ${out.length} files out of the iPhone app that it does not need`)
}
