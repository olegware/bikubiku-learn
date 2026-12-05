import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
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
