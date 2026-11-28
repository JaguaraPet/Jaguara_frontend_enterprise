import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/setup.ts'],
    css: true,
    // Os testes de ponta a ponta (e2e/) rodam no Playwright, não no Vitest.
    exclude: ['**/node_modules/**', 'e2e/**'],
  },
});
