import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  root: path('web'),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@shared': path('shared'), '@': path('web/src') } },
  build: {
    outDir: path('dist'),
    emptyOutDir: true,
    // Scripts stay in files, because the page's security policy allows no inline code.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { input: readdirSync(path('web')).filter((file) => file.endsWith('.html')).map((file) => path(`web/${file}`)) },
  },
  server: { proxy: { '/api': `http://localhost:${process.env.PORT ?? 8080}` } },
});
