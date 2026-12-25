import { defineConfig } from 'vitest/config';

// The bundle is loaded from three kinds of place: inside the Android app
// (https://appassets.androidplatform.net/assets/www/), from a GitHub Pages sub-path,
// and from a local preview server. Relative asset paths work in all three.
export default defineConfig({
  base: './',
  build: {
    target: ['es2020', 'chrome80'],
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts', 'scripts/ci/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
