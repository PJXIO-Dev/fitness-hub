// Usage: HEVY_API_KEY=... node scripts/sync-hevy.js [--dry-run]
import { readFile, writeFile } from 'node:fs/promises';
import { applyHevy, fetchWorkouts } from './hevy-sync.js';

const file = new URL('../public/fitness.json', import.meta.url);
const apiKey = process.env.HEVY_API_KEY?.trim();
const timeZone = process.env.HEVY_TIME_ZONE || 'Asia/Riyadh';

try {
  if (!apiKey) throw new Error('HEVY_API_KEY is not set.');
  const data = JSON.parse(await readFile(file, 'utf8'));
  const raw = await fetchWorkouts(apiKey);
  const next = applyHevy(data, raw, { timeZone });
  if (next === data) {
    console.log(`Already up to date with ${raw.length} Hevy workouts.`);
  } else {
    const known = new Set((data.workouts || []).map((w) => w.id));
    const added = next.workouts.filter((w) => !known.has(w.id));
    console.log(`New workouts: ${added.map((w) => `${w.date} ${w.title}`).join('; ') || 'none, details updated'}.`);
    if (!process.argv.includes('--dry-run')) await writeFile(file, JSON.stringify(next, null, 2));
  }
} catch (error) {
  console.error(`Hevy sync failed: ${error.message}`);
  process.exitCode = 1;
}
