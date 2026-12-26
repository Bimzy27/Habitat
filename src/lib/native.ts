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
export const AppUsage = registerPlugin<AppUsagePlugin>('AppUsage')
