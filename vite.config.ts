import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'

/** Says in index.html which files the page is about to need, so a slow connection never waits for one file to find out about the next. The app itself comes at once, and while the phone works
    through it: the letters, and the thread of the fight. prefetch only puts them into the browser's memory, after everything that is more urgent. */
const ahead = (): Plugin => ({
  name: 'ahead', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_, { bundle }) => {
    const all = Object.keys(bundle ?? {}), find = (what: RegExp) => { const f = all.filter(x => what.test(x)); if (f.length !== 1) throw Error(`${what} fits ${f.length} files: change what vite.config.ts asks for ahead of time`); return './' + f[0] }
    const link = (attrs: Record<string, string | boolean>) => ({ tag: 'link', attrs, injectTo: 'head' as const })
    return [link({ rel: 'preload', as: 'style', crossorigin: true, href: find(/\/open-.*\.css$/) }), link({ rel: 'modulepreload', crossorigin: true, href: find(/\/open-.*\.js$/) }),
      ...[/\/lilita-one-latin-400-normal-.*\.woff2$/, /\/figtree-latin-wght-normal-.*\.woff2$/].map(f => link({ rel: 'prefetch', as: 'font', crossorigin: true, href: find(f) })), link({ rel: 'prefetch', href: find(/\/show-worker-.*\.js$/) })]
  } }
})
export default defineConfig({
  base: './',
  plugins: [react(), ahead()],
  // Two parts of Supabase that this app never uses come along with it otherwise, see the file.
  resolve: { alias: ['realtime', 'storage'].map(x => ({ find: `@supabase/${x}-js`, replacement: fileURLToPath(new URL('./src/lib/unused.ts', import.meta.url)) })) },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? '0.0.0-dev'),
    __PLAY__: JSON.stringify(process.env.STORE === 'play'),
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? 'Bimzy27/Streakbound')
  },
  // The pieces of the painted figures, the scenery and the sounds stay files of their own, however small: they are loaded when they are needed, by three threads.
  build: { target: 'es2022', chunkSizeWarningLimit: 800, assetsInlineLimit: f => /assets\/(pieces|items|scenery|sound)\//.test(f) ? false : undefined },
  test: { include: ['src/**/*.test.ts'] }
})
