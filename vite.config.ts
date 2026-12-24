import { defineConfig } from 'vite'
import { NAME } from './shared/name.ts'
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { outDir: 'dist', assetsDir: 'files', target: 'es2022', chunkSizeWarningLimit: 1200 },
  plugins: [{ name: 'game-name', transformIndexHtml: (h: string) => h.replaceAll('%NAME%', NAME) }],
} as never)
