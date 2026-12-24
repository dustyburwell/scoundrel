import { defineConfig } from 'vitest/config';
import { hmrPause } from './vite-plugin-hmr-pause.ts';

export default defineConfig({
  // Relative asset URLs: works at a domain root, on the LAN, and under /scoundrel/ on GitHub Pages
  base: './',
  plugins: [hmrPause()],
  server: { port: 5173, strictPort: true },
  test: { include: ['src/**/*.test.ts'] },
});
