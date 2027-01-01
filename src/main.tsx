import './lib/lab' // first, because it may move the clock
import { receive } from './lib/arrive'
import { startWords } from './lib/tongue'
import { catchFaults } from './lib/faults'
import { open } from './lib/again'
catchFaults()
// The rest of the app looks up many of its texts while it loads, so the language has to be there before it.
receive().then(startWords).then(() => open(() => import('./open')))
