import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sleepResult, syncNotice } from './syncNotice.js';

const today = '2026-12-26';
const at = new Date(2026, 11, 26, 6, 23).getTime();
const ago = minutes => new Date(at - minutes * 60e3).toISOString();
const sleep = { date: today, minutes: 510 };
const fresh = { days: { [today]: { steps: 1204 } }, updated: ago(5), check: 'done' };
const show = (result, health) => {
  const { tone, title, items } = syncNotice({ at, sleep: result }, health, today);
  return [tone, title, ...items.map(i => i.name + ': ' + i.text)];
};

test('a complete run lists sleep and steps with the time', () => {
  assert.deepEqual(show(sleep, fresh), ['ok', 'Synced from iPhone · 6:23 AM', 'Sleep: 8h 30m', 'Steps: 1,204']);
  assert.deepEqual(show({ date: '2026-12-25', minutes: 366 }, { ...fresh, days: {} }).slice(2),
    ['Sleep: 6h 6m · Dec 25', 'Steps: None yet today']);
  assert.equal(show({ date: today, kept: true }, fresh)[2], 'Sleep: Kept your own entry');
});

test('a synced weight is listed with its day, and left out when none came', () => {
  assert.equal(show(sleep, { ...fresh, weights: { '2026-12-24': 68, [today]: 67.85 } })[4], 'Weight: 67.9 kg');
  assert.equal(show(sleep, { ...fresh, weights: { '2026-12-24': 68 } })[4], 'Weight: 68 kg · Dec 24');
  assert.equal(show(sleep, { ...fresh, weights: {} }).length, 4);
});

test('steps are only called updated when the saved file belongs to this run', () => {
  const old = { days: { [today]: { steps: 900 } }, updated: ago(90) };
  assert.deepEqual(show(sleep, { ...old, check: 'checking' }), ['idle', 'Syncing from iPhone…', 'Sleep: 8h 30m', 'Steps: Checking…']);
  const missed = show(sleep, { ...old, check: 'missing' });
  assert.deepEqual(missed.slice(0, 2), ['failed', 'iPhone sync incomplete']);
  assert.match(missed[3], /^Steps: Not updated · last Dec 26, 4:53/);
  assert.deepEqual(show(sleep, { days: {}, updated: null, check: 'unreachable' }),
    ['late', 'Synced from iPhone · 6:23 AM', 'Sleep: 8h 30m', 'Steps: Couldn’t check']);
});

test('a sleep problem is named and never hides the steps', () => {
  const error = { error: 'Couldn’t be saved.' };
  assert.deepEqual(show(error, fresh), ['failed', 'iPhone sync incomplete', 'Sleep: Couldn’t be saved.', 'Steps: 1,204']);
  assert.equal(show(error, { days: {}, updated: null, check: 'missing' })[1], 'iPhone sync failed');
});

test('the bar is gone the next day, and manual nights are reported as kept', () => {
  assert.equal(syncNotice({ at, sleep }, fresh, '2026-12-27'), null);
  const nights = { '2026-12-25': {}, [today]: {} };
  assert.deepEqual(sleepResult({ [today]: { asleep: 510, shortcut: true } }, nights), sleep);
  assert.deepEqual(sleepResult({ [today]: { asleep: 480 } }, nights), { date: today, kept: true });
});
