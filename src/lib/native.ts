import { Capacitor, registerPlugin } from '@capacitor/core'
export const isAndroid = Capacitor.getPlatform() === 'android'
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
/** Google Play's card for a rating (rating.ts). It resolves when that is over, whether or not the card was shown. */
export const Rating = registerPlugin<{ ask(): Promise<void> }>('Rating')
export const AppUsage = registerPlugin<AppUsagePlugin>('AppUsage')
