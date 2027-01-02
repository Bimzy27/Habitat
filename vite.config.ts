import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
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
  // Many tests play whole days with the real rules: a slow computer in CI needs more than the usual five seconds for one.
  test: { include: ['src/**/*.test.ts'], testTimeout: 30_000 }
})
