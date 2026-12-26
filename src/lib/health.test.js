import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthDays, healthNights, withPublishedHealth } from './health.js';

const feed = {
  today: { date: '2026-12-17', steps: 100, sleepHours: 5 },
  trends: {
    steps: [{ date: '2026-12-16', value: 9000 }],
    sleep: [{ date: '2026-12-16', value: 7 }],
  },
};

test('health feed keeps valid days and drops bad values', () => {
  const days = healthDays({
    days: [
      { date: '2026-12-17', steps: 4802, asleepMinutes: 397, core: 273, deep: 47, rem: 77, awake: 18 },
      { date: '2026-12-18', steps: -5, asleepMinutes: 2000 },
      { date: 'not-a-date', steps: 10 },
      null,
    ],
  });
  assert.deepEqual(Object.keys(days), ['2026-12-17']);
  assert.equal(days['2026-12-17'].steps, 4802);
  assert.equal(days['2026-12-17'].asleepMinutes, 397);
  assert.deepEqual(healthDays(null), {});
  assert.deepEqual(healthDays({ days: 'nope' }), {});
});

test('health feed overrides feed steps and sleep for the dates it covers', () => {
  const merged = withPublishedHealth(feed, healthDays({
    days: [{ date: '2026-12-17', steps: 4802, asleepMinutes: 397 }],
  }));
  assert.equal(merged.today.steps, 4802);
  assert.equal(merged.today.sleepHours, 397 / 60);
  assert.deepEqual(merged.trends.steps.map((d) => d.date), ['2026-12-16', '2026-12-17']);
  assert.equal(merged.trends.steps.at(-1).value, 4802);
  assert.equal(merged.trends.sleep.at(-1).value, 397 / 60);
  assert.equal(merged.trends.steps[0].value, 9000);
});

test('a longer night synced by the shortcut replaces the feed total, a shorter or manual one does not', () => {
  const days = healthDays({ days: [{ date: '2026-12-17', asleepMinutes: 366 }] });
  const hours = night => withPublishedHealth(feed, days, { '2026-12-17': night });
  const synced = hours({ asleep: 510, shortcut: true });
  assert.equal(synced.today.sleepHours, 510 / 60);
  assert.equal(synced.trends.sleep.at(-1).value, 510 / 60);
  assert.equal(hours({ asleep: 300, shortcut: true }).today.sleepHours, 366 / 60);
  assert.equal(hours({ asleep: 510 }).today.sleepHours, 366 / 60);
});

test('health feed leaves the dashboard untouched when it is empty', () => {
  assert.equal(withPublishedHealth(feed, {}), feed);
  assert.equal(withPublishedHealth(null, { '2026-12-17': { steps: 1 } }), null);
});

test('only nights with stage detail reach the stage charts', () => {
  const days = healthDays({
    days: [
      { date: '2026-12-17', steps: 4802, asleepMinutes: 397, core: 273, deep: 47, rem: 77 },
      { date: '2026-12-18', steps: 100 },
    ],
  });
  assert.deepEqual(Object.keys(healthNights(days)), ['2026-12-17']);
});
