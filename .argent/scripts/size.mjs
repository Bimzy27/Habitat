// Makes everything on the phone smaller, so that more fits on the screen, or puts it back.
import { execFileSync } from 'node:child_process'
execFileSync('adb', ['shell', 'wm', 'density', process.env.SIZE === 'small' ? '240' : 'reset'], { stdio: 'inherit', timeout: 60000 })
await new Promise(r => setTimeout(r, 5000)) // the home screen builds itself again
