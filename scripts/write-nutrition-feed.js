// Usage: node scripts/write-nutrition-feed.js [folder of the built site, dist by default]
// Writes nutrition.json, and adds the last four weeks of meals to the site's copy of fitness.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeLogbook, riyadhDay } from '../src/lib/logbookSync.js';
import { offsetDay } from '../src/lib/nutrition.js';
import { olderVersions } from './history.js';
import { mealHistory, nutritionFeed } from './nutrition-feed.js';

// Asia/Riyadh has no daylight saving, so its offset never changes.
const offset = '+03:00';
const folder = (process.argv[2] || 'dist') + '/';
const today = riyadhDay();
const read = (name) => JSON.parse(readFileSync(folder + name, 'utf8'));
const versions = olderVersions('fitness.json', 35);

const feed = nutritionFeed(versions, normalizeLogbook(read('logbook.json')), { today, offset, now: new Date().toISOString() });
writeFileSync(folder + 'nutrition.json', JSON.stringify(feed, null, 2) + '\n');
console.log(`nutrition.json: ${feed.meals.length} meals.`); // No names, the log is public.

// Without this, only the browser that was open on a day knows its meals, and the coach judges by what it knows.
const nutritionHistory = mealHistory(versions, offsetDay(today, -27));
writeFileSync(folder + 'fitness.json', JSON.stringify({ ...read('fitness.json'), nutritionHistory }));
console.log(`fitness.json: ${nutritionHistory.length} days of meals.`);
