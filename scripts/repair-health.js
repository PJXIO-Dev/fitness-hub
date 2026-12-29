// Usage: node scripts/repair-health.js
// Removes empty values from public/health.json, so the shortcut can read the file at its next run.
import { readFile, writeFile } from 'node:fs/promises';
import { withoutEmptyValues } from '../src/lib/health.js';

const file = new URL('../public/health.json', import.meta.url);
const text = await readFile(file, 'utf8').catch(() => ''); // the file is optional
const fixed = withoutEmptyValues(text);
if (fixed !== text) {
  await writeFile(file, fixed);
  console.log('Removed empty values from health.json.');
}
