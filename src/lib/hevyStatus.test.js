import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { hevyRuns, hevyStatus, nextSync, syncHours, syncMinute } from './hevyStatus.js';

const now = new Date(2026, 11, 23, 15, 0).getTime();
const ago = hours => now - hours * 3600e3;
const show = (runs, day = {}) => hevyStatus({ runs, failed: false }, { date: '2026-12-23', now, ...day });
const worked = [{ ok: true, at: ago(1) }];

test('an empty day after a good check reads as working, not broken', () => {
  assert.deepEqual(show(worked), { tone: 'ok', title: 'No workout today', detail: 'Hevy checked 2:00 PM' });
  assert.equal(show(worked, { resting: true }).title, 'Rest day');
  assert.equal(show(worked, { workouts: 1, resting: true }).title, '1 workout today');
  assert.equal(show(worked, { workouts: 2 }).title, '2 workouts today');
  assert.equal(show(worked, { completed: true }).title, 'Workout not in Hevy yet');
});

test('a failed check is reported even on a rest day, with the last good time', () => {
  const runs = [{ ok: false, at: ago(1) }, { ok: true, at: ago(3) }];
  assert.deepEqual(show(runs, { resting: true }), { tone: 'failed', title: 'Hevy sync failed', detail: 'Last worked 12:00 PM' });
  assert.equal(show([{ ok: false, at: ago(1) }]).detail, 'Tried 2:00 PM');
});

test('late allows for the overnight gap and delayed runs', () => {
  const last = Date.UTC(2026, 11, 22, 21, 50);
  const at = (day, hour) => hevyStatus({ runs: [{ ok: true, at: last }] }, { date: '2026-12-23', now: Date.UTC(2026, 11, day, hour, 0) });
  assert.equal(nextSync(last), Date.UTC(2026, 11, 23, 3, 37));
  assert.equal(nextSync(Date.UTC(2026, 11, 31, 22, 0)), Date.UTC(2027, 0, 1, 3, 37));
  assert.notEqual(at(23, 8).tone, 'late');
  assert.equal(at(23, 9).tone, 'late');
});

test('a check from yesterday makes no claim about today', () => {
  const midnight = new Date(2026, 11, 23, 0, 20).getTime();
  const status = hevyStatus({ runs: [{ ok: true, at: midnight - 3600e3 }] }, { date: '2026-12-23', now: midnight });
  assert.deepEqual(status, { tone: 'idle', title: 'Not checked yet today', detail: 'Hevy checked Dec 22, 11:20 PM' });
});

test('an unreachable GitHub is not reported as a Hevy failure', () => {
  assert.equal(hevyStatus({ runs: null, failed: true }, { date: '2026-12-23' }).title, 'Hevy status unavailable');
  assert.equal(hevyStatus({ runs: null, failed: false }, { date: '2026-12-23' }).title, 'Checking Hevy sync…');
  assert.equal(hevyStatus({ runs: worked, failed: true }, { date: '2026-12-23', now }).title, 'No workout today');
  assert.equal(show([]).title, 'Hevy hasn’t been checked yet');
});

test('runs are sorted and ones that never reached Hevy are ignored', () => {
  const run = (conclusion, run_started_at) => ({ conclusion, run_started_at });
  assert.deepEqual(hevyRuns({ workflow_runs: [run('success', '2026-12-22T19:00:00Z'), run('cancelled', '2026-12-23T01:00:00Z'),
    run('failure', '2026-12-22T23:00:00Z'), run('success', 'bad date')] }),
  [{ ok: false, at: Date.UTC(2026, 11, 22, 23) }, { ok: true, at: Date.UTC(2026, 11, 22, 19) }]);
  assert.deepEqual(hevyRuns(null), []);
});

test('the expected check times match the workflow schedule', async () => {
  const yml = await readFile(new URL('../../.github/workflows/hevy-sync.yml', import.meta.url), 'utf8');
  assert.ok(yml.includes(`cron: '${syncMinute} ${syncHours[0]}-${syncHours.at(-1)}/${syncHours[1] - syncHours[0]} * * *'`));
});
