import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH: '/' for local preview, '/surgery-next/' for GitHub Pages project site.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [react()],
  define: {
    __APP_BASE__: JSON.stringify(base),
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
  },
});
