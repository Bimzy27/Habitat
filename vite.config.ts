import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
/** What Cloudflare sends along with every file of the website, so that a preview behaves the same. The walks also play the Android app in it, which asks GitHub for a newer version. */
const headers = Object.fromEntries([...readFileSync('.github/site/_headers', 'utf8').split(/^\/\*$/m)[1].split(/^[#/]/m)[0].matchAll(/^ {2}([\w-]+): (.*)$/gm)].map(m => [m[1], m[2].replace('connect-src', 'connect-src https://api.github.com')]))
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? '0.0.0-dev'),
    __PLAY__: JSON.stringify(process.env.STORE === 'play'),
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? 'Bimzy27/Streakbound')
  },
  // The pieces of the painted figures, the scenery and the sounds stay files of their own, however small: they are loaded when they are needed, by three threads.
  build: { target: 'es2022', chunkSizeWarningLimit: 800, assetsInlineLimit: f => /assets\/(pieces|items|scenery|sound)\//.test(f) ? false : undefined },
  preview: { headers },
  test: { include: ['src/**/*.test.ts'] }
})
