import { defineConfig } from 'vitest/config';
import { hmrPause } from './vite-plugin-hmr-pause.ts';

export default defineConfig({
  plugins: [hmrPause()],
  server: { port: 5173, strictPort: true },
  test: { include: ['src/**/*.test.ts'] },
});
