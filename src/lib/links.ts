import { Browser } from '@capacitor/browser'
import { WEB_APP } from './cloudConfig'
import { isAndroid } from './native'
import { VERSION } from './update'

/** Where new players find the game: on the pictures people share, and in the message beside them. When the website gets an address of its own, change it here. */
export const SITE = WEB_APP

export const openUrl = (url: string) => isAndroid ? Browser.open({ url }) : window.open(url, '_blank', 'noopener')
/** Google Play and Google sign-in point at these pages in public/, so their addresses must not change. */
export const PRIVACY = WEB_APP + 'privacypolicy.html', RULES = WEB_APP + 'rules.html'
/** Where players write to. Opens their mail app, with the version in the subject. Also in the pages in public/ and on the store page. */
export const CONTACT = `mailto:streakbound@gmail.com?subject=${encodeURIComponent(`Streakbound ${VERSION}`)}`
