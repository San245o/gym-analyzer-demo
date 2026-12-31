import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Old WebViews on Android 8 and later get plain, widely supported code.
  build: { target: 'es2020', chunkSizeWarningLimit: 800 },
});
