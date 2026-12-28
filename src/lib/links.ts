import { Browser } from '@capacitor/browser'
import { WEB_APP } from './cloudConfig'
import { isAndroid } from './native'

export const openUrl = (url: string) => isAndroid ? Browser.open({ url }) : window.open(url, '_blank', 'noopener')
/** Google Play and Google sign-in point at these pages in public/, so their addresses must not change. */
export const PRIVACY = WEB_APP + 'privacypolicy.html', RULES = WEB_APP + 'rules.html'
