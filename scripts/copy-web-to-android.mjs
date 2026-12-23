// Copies the built web bundle (dist/) into the Android project's assets so that Gradle
// packages it inside the APK. Run through `npm run build:android-assets`.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = resolve(root, 'dist');
const to = resolve(root, 'android', 'app', 'src', 'main', 'assets', 'www');

if (!existsSync(resolve(from, 'index.html'))) {
  console.error('dist/index.html not found: run `npm run build` first.');
  process.exit(1);
}
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log(`Copied web bundle to ${to}`);
