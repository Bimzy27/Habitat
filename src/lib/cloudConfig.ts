import { isAndroid } from './native'

// Both values are meant to be public. The database rules in supabase/migrations decide who can see what.
export const CLOUD_URL: string = import.meta.env.VITE_CLOUD_URL ?? 'https://aklggofogmuthsxealin.supabase.co'
export const CLOUD_KEY: string = import.meta.env.VITE_CLOUD_KEY ?? 'sb_publishable_PD1viUdjUvPFcpUGhTEGUw_kRmVKJON'
/** The web client from Google Cloud, also public. Android needs it to show the accounts on the phone. Empty: the browser is used instead. */
export const GOOGLE_CLIENT: string = import.meta.env.VITE_GOOGLE_CLIENT ?? '775158676903-js9lgqtvdrjdqvcmp98m9geagfqgnfh1.apps.googleusercontent.com'
/** The website. What is public there (privacy policy, rules, press) is linked from stores and posts, so its addresses never change. */
export const WEB_APP: string = import.meta.env.VITE_WEB_APP ?? 'https://streakbound.com/'
/** Where a sign-in or an emailed link comes back to: the very page it started on, or the website when it started in the app. Supabase has to allow the address. */
export const comeBack = () => isAndroid ? WEB_APP : location.origin + location.pathname
