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
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  test: { include: ['src/**/*.test.ts'] }
})
