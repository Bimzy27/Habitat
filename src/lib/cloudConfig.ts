import { REPO } from './update'

// Both values are meant to be public. The database rules in supabase/migrations decide who can see what.
export const CLOUD_URL: string = import.meta.env.VITE_CLOUD_URL ?? 'https://aklggofogmuthsxealin.supabase.co'
export const CLOUD_KEY: string = import.meta.env.VITE_CLOUD_KEY ?? 'sb_publishable_PD1viUdjUvPFcpUGhTEGUw_kRmVKJON'
/** The web client from Google Cloud, also public. Android needs it to show the accounts on the phone. Empty: the browser is used instead. */
export const GOOGLE_CLIENT: string = import.meta.env.VITE_GOOGLE_CLIENT ?? '775158676903-js9lgqtvdrjdqvcmp98m9geagfqgnfh1.apps.googleusercontent.com'
/** GitHub Pages serves the web version under the name of the repo, so this follows when the repo is renamed. */
export const WEB_APP = `https://${REPO.split('/')[0].toLowerCase()}.github.io/${REPO.split('/')[1]}/`
