import { defineConfig } from 'vitest/config';

// The bundle is loaded from four kinds of place: inside the Android app
// (https://appassets.androidplatform.net/assets/www/), inside the desktop programs (nile://game/),
// from a GitHub Pages sub-path, and from a local preview server. Relative asset paths work in all.
export default defineConfig({
  base: './',
  build: {
    // The licences of the libraries in the bundle travel with it, wherever it goes.
    license: { fileName: 'licences-of-libraries.md' },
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
