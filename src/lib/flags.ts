import { LAB } from './lab'

/**
 * Features that are built but not shown yet. To show one to everyone, set it to true here. Everything behind it stays in the app and in the checks.
 * On one device only, such as in the browser walks: `localStorage.setItem('streakbound-flags', 'store')`. The test lab shows them all, unless the note says 'none', as for the playthrough video of what players see.
 */
const SHOWN = {
  /** The Store tab in the footer. Whether gems can be spent there is TUNING.shop, and supporter packs also wait for real payments (lib/till.ts). */
  store: false
}
const here = (): string[] => { try { return (localStorage.getItem('streakbound-flags') ?? '').split(' ') } catch { return [] } }
export const shown = (f: keyof typeof SHOWN): boolean => SHOWN[f] || here().includes(f) || (LAB && !here().includes('none'))
