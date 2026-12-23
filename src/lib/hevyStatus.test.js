import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hevyRuns, hevyStatus, settling } from './hevyStatus.js';

const now = Date.parse('2026-12-23T15:00:00+03:00');
const ago = hours => now - hours * 3600e3;
const show = (runs, day = {}) => hevyStatus({ runs, failed: false }, { now, ...day });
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

test('an old check stops claiming there is no workout, then warns', () => {
  // Dec 23: the last check was 2:56 AM and a 7:47 AM workout was still missing at 11:01 AM.
  const at = time => hevyStatus({ runs: [{ ok: true, at: Date.parse('2026-12-23T02:56:00+03:00') }] },
    { now: Date.parse('2026-12-23T' + time + ':00+03:00') });
  assert.equal(at('03:30').title, 'No workout today');
  assert.deepEqual(at('04:30'), { tone: 'idle', title: 'No workout as of 2:56 AM' });
  assert.deepEqual(at('11:01'), { tone: 'late', title: 'Hevy check is late', detail: 'Last checked 2:56 AM' });
  assert.equal(show([{ ok: true, at: ago(9) }], { workouts: 1 }).title, '1 workout today');
});

test('a check that just started is not reported as an empty day', () => {
  const runs = [{ ok: null, at: now - 20e3 }, { ok: true, at: ago(8) }];
  assert.deepEqual(show(runs), { tone: 'idle', title: 'Checking Hevy now…' });
  assert.equal(settling(runs, now), 160e3);
  // Finished, but the deploy may not be live yet.
  assert.equal(show([{ ok: true, at: now - 60e3 }]).title, 'Checking Hevy now…');
  assert.equal(show([{ ok: false, at: now - 60e3 }]).title, 'Hevy sync failed');
  // A run that got stuck does not hide how old the last good check is.
  assert.equal(show([{ ok: null, at: now - 600e3 }, { ok: true, at: ago(8) }]).tone, 'late');
  assert.equal(settling(null), 0);
});

test('a check from yesterday makes no claim about today', () => {
  const midnight = Date.parse('2026-12-23T00:20:00+03:00');
  const status = hevyStatus({ runs: [{ ok: true, at: midnight - 3600e3 }] }, { now: midnight });
  assert.deepEqual(status, { tone: 'idle', title: 'Not checked yet today', detail: 'Hevy checked Dec 22, 11:20 PM' });
});

test('an unreachable GitHub is not reported as a Hevy failure', () => {
  assert.equal(hevyStatus({ runs: null, failed: true }, {}).title, 'Hevy status unavailable');
  assert.equal(hevyStatus({ runs: null, failed: false }, {}).title, 'Checking Hevy sync…');
  assert.equal(hevyStatus({ runs: worked, failed: true }, { now }).title, 'No workout today');
  assert.equal(show([]).title, 'Hevy hasn’t been checked yet');
});

test('runs are sorted and ones that never reached Hevy are ignored', () => {
  const run = (conclusion, run_started_at) => ({ conclusion, run_started_at });
  assert.deepEqual(hevyRuns({ workflow_runs: [run('success', '2026-12-22T19:00:00Z'), run('cancelled', '2026-12-23T01:00:00Z'),
    run('failure', '2026-12-22T23:00:00Z'), run(null, '2026-12-23T02:00:00Z'), run('success', 'bad date')] }),
  [{ ok: null, at: Date.UTC(2026, 11, 23, 2) }, { ok: false, at: Date.UTC(2026, 11, 22, 23) }, { ok: true, at: Date.UTC(2026, 11, 22, 19) }]);
  assert.deepEqual(hevyRuns(null), []);
});
