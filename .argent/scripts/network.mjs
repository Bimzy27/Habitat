// Takes the phone off the network, or puts it back.
import { execFileSync } from 'node:child_process'
execFileSync('adb', ['shell', 'cmd', 'connectivity', 'airplane-mode', process.env.NETWORK === 'off' ? 'enable' : 'disable'], { stdio: 'inherit', timeout: 60000 })
