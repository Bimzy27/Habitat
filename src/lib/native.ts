import { Capacitor, registerPlugin } from '@capacitor/core'
export const isAndroid = Capacitor.getPlatform() === 'android', isIOS = Capacitor.getPlatform() === 'ios'
/** The app on a phone, as opposed to the web version. */
export const isPhone = isAndroid || isIOS
export interface PhoneApp { name: string; packageName: string }
interface AppUsagePlugin {
  hasAccess(): Promise<{ granted: boolean }>
  openAccessSettings(): Promise<void>
  openAppInfo(): Promise<void>
  isInstalled(o: { packageName: string }): Promise<{ installed: boolean }>
  launch(o: { packageName: string }): Promise<{ opened: boolean }>
  listApps(): Promise<{ apps: PhoneApp[] }>
  dailyMinutes(o: { packageNames: string[]; days: number }): Promise<{ usage: Record<string, Record<string, number>> }>
}
/** Rejects with the code 'cancelled' when the person closed it, and 'unavailable' when this phone or this copy of the app cannot do it. */
export const GoogleAccount = registerPlugin<{ choose(o: { client: string; nonce: string }): Promise<{ token: string }> }>('GoogleAccount')
/** The card for a rating from Google Play or the App Store (rating.ts). It resolves when that is over, whether or not the card was shown. */
export const Rating = registerPlugin<{ ask(): Promise<void> }>('Rating')
/** Which link led to this copy of the app, as Google Play remembers it (invite.ts). Rejects with 'unavailable' where it does not know. */
export const Referrer = registerPlugin<{ read(): Promise<{ referrer: string }> }>('Referrer')
/** Apple's own sheet to sign in, on iPhones only (Shell.swift). The nonce goes in hashed. Rejects with 'cancelled' when the person closed it. */
export const AppleAccount = registerPlugin<{ choose(o: { nonce: string }): Promise<{ token: string }> }>('AppleAccount')
export const AppUsage = registerPlugin<AppUsagePlugin>('AppUsage')
