// Usage: node scripts/coach.js brief|finish [--end YYYY-MM-DD]
// `brief` prints everything known about the week. `finish` checks public/coach.json and fills in its numbers.
// The week runs from Friday to Thursday in Riyadh unless --end names another last day.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { withLastWeights, withoutEmptyValues } from '../src/lib/health.js';
import { normalizeLogbook, riyadhDay } from '../src/lib/logbookSync.js';
import { offsetDay } from '../src/lib/nutrition.js';
import { validDate } from '../src/lib/stages.js';
import { finishNotes, lastThursday, weekBrief } from './coach-week.js';
import { olderVersions } from './history.js';

const file = (name) => new URL('../public/' + name, import.meta.url);
const read = (name, fallback = null) => {
  let text;
  try { text = readFileSync(file(name), 'utf8'); } catch { return fallback; }
  return JSON.parse(withoutEmptyValues(text));
};

const [command, ...rest] = process.argv.slice(2);
const end = rest.includes('--end') ? rest[rest.indexOf('--end') + 1] : lastThursday(riyadhDay());
try {
  if (!validDate(end)) throw new Error('--end needs a date such as 2026-12-31.');
  const files = {
    fitness: read('fitness.json'), health: withLastWeights(read('health.json'), olderVersions('health.json', 35), offsetDay(end, -60)),
    sleep: read('sleep.json', []), bodycomp: read('bodycomp.json', []),
    logbook: normalizeLogbook(read('logbook.json')), notes: read('coach.json'), versions: olderVersions('fitness.json', 35),
  };
  if (!files.versions.length) throw new Error('The Git history has no older fitness.json, so most meals would be missing.');
  if (command === 'brief') {
    console.log(JSON.stringify(weekBrief(files, end), null, 1));
  } else if (command === 'finish') {
    const { problems = [], notes } = finishNotes(files, end);
    const published = JSON.parse(execFileSync('git', ['show', 'HEAD:public/fitness.json'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
    if (!isDeepStrictEqual(published.targets, files.fitness.targets) && !rest.includes('--targets-approved')) {
      problems.push('targets in fitness.json changed. Put them back, or add --targets-approved if the person said yes to these numbers.');
    }
    if (problems.length) {
      console.error('coach.json is not ready:\n- ' + problems.join('\n- '));
      process.exitCode = 1;
    } else {
      writeFileSync(file('coach.json'), JSON.stringify(notes, null, 2) + '\n');
      console.log(`coach.json is ready: ${notes.weeks[0].notes.length} notes for the week after ${end}.`);
    }
  } else {
    throw new Error('Use brief or finish.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
