// Usage: node scripts/repair-health.js
// Keeps public/health.json complete: removes empty values, so the shortcut can read the file at its next run,
// and puts the last weigh-ins back when a sync arrived without weight.
import { readFile, writeFile } from 'node:fs/promises';
import { withLastWeights, withoutEmptyValues } from '../src/lib/health.js';
import { riyadhDay } from '../src/lib/logbookSync.js';
import { offsetDay } from '../src/lib/nutrition.js';
import { olderVersions } from './history.js';

const file = new URL('../public/health.json', import.meta.url);
const text = await readFile(file, 'utf8').catch(() => ''); // the file is optional
let fixed = withoutEmptyValues(text);
if (fixed !== text) console.log('Removed empty values from health.json.');
if (fixed.trim()) {
  const payload = JSON.parse(fixed);
  const complete = withLastWeights(payload, olderVersions('health.json', 60), offsetDay(riyadhDay(), -60));
  if (complete !== payload) {
    fixed = JSON.stringify(complete);
    console.log('Put the last weigh-ins back into health.json.');
  }
}
if (fixed !== text) await writeFile(file, fixed);
