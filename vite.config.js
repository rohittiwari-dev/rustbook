import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The Rust Playground API allows cross-origin requests, so the app calls it
// directly. This proxy is only a fallback for `npm run dev` (for example behind
// a network that blocks the direct call): /play-api/* → https://play.rust-lang.org/*.
// It does not exist in the built dist/index.html.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  // Relative paths, so dist/ works from any sub-folder (and the manifest, icons and sw.js resolve next to index.html).
  base: './',
  build: { outDir: 'dist' },
  server: {
    proxy: {
      '/play-api': { target: 'https://play.rust-lang.org', changeOrigin: true, rewrite: (p) => p.replace(/^\/play-api/, '') },
    },
  },
});
