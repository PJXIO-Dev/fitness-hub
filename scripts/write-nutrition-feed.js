// Usage: node scripts/write-nutrition-feed.js [output file, dist/nutrition.json by default]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { normalizeLogbook } from '../src/lib/logbookSync.js';
import { nutritionFeed } from './nutrition-feed.js';

// Asia/Riyadh has no daylight saving, so its offset never changes.
const offset = '+03:00';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

// A shallow checkout would silently leave out earlier days.
if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
  throw new Error('nutrition.json needs the full git history (fetch-depth: 0).');
}
const versions = git('log', '--since=10.days', '--format=%H', '--', 'public/fitness.json').split('\n').filter(Boolean)
  .map((commit) => parse(git('show', commit + ':public/fitness.json'))).filter(Boolean);
const now = new Date();
const feed = nutritionFeed(versions, normalizeLogbook(parse(git('show', 'HEAD:public/logbook.json'))), {
  today: new Date(now.getTime() + 3 * 3600000).toISOString().slice(0, 10), offset, now: now.toISOString(),
});
writeFileSync(process.argv[2] || 'dist/nutrition.json', JSON.stringify(feed, null, 2) + '\n');
console.log(`nutrition.json: ${feed.meals.length} meals.`); // No names, the log is public.
