import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: {
      // only the Japanese line-break model (the package index also pulls in Chinese and Thai)
      '#budoux-parser': fileURLToPath(new URL('./node_modules/budoux/module/parser.js', import.meta.url)),
      '#budoux-ja': fileURLToPath(new URL('./node_modules/budoux/module/data/models/ja.js', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
  },
  server: {
    // `npm run dev:ui` serves the UI with hot reload and forwards /api to
    // `wrangler pages dev` (run `npm run dev` in another terminal).
    proxy: {
      '/api': 'http://localhost:8788',
    },
  },
});
