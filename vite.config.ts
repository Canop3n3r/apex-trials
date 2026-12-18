import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/apex-trials/',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
