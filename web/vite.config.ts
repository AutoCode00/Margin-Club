import { copyFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), { name: 'pages-routes', closeBundle() { try { for (const f of ['404', 'app', 'privacy']) copyFileSync('dist/index.html', `dist/${f}.html`); } catch { /* preview builds use another folder */ } } }],
  build: { chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
});
