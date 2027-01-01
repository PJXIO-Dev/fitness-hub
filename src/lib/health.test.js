import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthDays, healthNights, healthWeights, withPublishedHealth, withLastWeights, withoutEmptyValues } from './health.js';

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

test('a sync before the night has sleep keeps its steps and every other day', () => {
  const early = '{"updated":"2026-12-29T04:44:47+03:00","days":[{"date":"2026-12-29","steps":0,"asleepMinutes":,"core":,"deep":,"rem":,"awake":},' +
    '{"date":"2026-12-28","steps":12343,"asleepMinutes":346}],"weights":["2026-12-28 07:12|67.9|kg"]}';
  const fixed = withoutEmptyValues(early);
  const payload = JSON.parse(fixed);
  assert.deepEqual(healthDays(payload), { '2026-12-28': { steps: 12343, asleepMinutes: 346 }, '2026-12-29': { steps: 0 } });
  assert.deepEqual(healthWeights(payload), { '2026-12-28': 67.9 });
  assert.equal(withoutEmptyValues(fixed), fixed, 'a valid file stays as it is');
});

test('weigh-ins are read however the phone writes numbers, and the first one of a day counts', () => {
  const weights = [
    '2026-12-27 21:40|68.8|kg', '2026-12-27 07:12|67.9|kg', '2026-12-26 07:05|67,85|kg', '2026-12-25 07:01|٦٧٫٦|kg',
    '2026-12-24 07:00|149.9|lb', '2026-12-23 07:00|67.9|', '2026-12-22 07:00||kg', 'today|67.9|kg', '2026-12-21 07:00|6.79|kg', null,
  ];
  assert.deepEqual(healthWeights({ weights }),
    { '2026-12-24': 67.99, '2026-12-25': 67.6, '2026-12-26': 67.85, '2026-12-27': 67.9 });
  assert.deepEqual(Object.keys(healthWeights({ weights })).at(-1), '2026-12-27');
  for (const payload of [null, {}, { weights: 'nope' }]) assert.deepEqual(healthWeights(payload), {});
});

test('a sync without weight gets the last weigh-ins back, for 60 days', () => {
  const days = [{ date: '2026-12-31', steps: 1 }];
  const line = '2026-12-28 06:27|69.65|kg';
  const older = [{ days }, null, { days, weights: [line, '2026-10-01 07:00|66|kg'] }, { days, weights: ['2026-12-01 07:00|68|kg'] }];
  assert.deepEqual(withLastWeights({ days }, older, '2026-11-01').weights, [line]);
  for (const payload of [{ days, weights: ['2026-12-31 07:00|69|kg'] }, null, {}]) assert.equal(withLastWeights(payload, older, '2026-11-01'), payload);
  const plain = { days };
  assert.equal(withLastWeights(plain, older, '2027-01-01'), plain);
});

test('weigh-ins join the older ones and become the current weight', () => {
  const data = { ...feed, trends: { ...feed.trends, weight: [{ date: '2026-12-15', value: 69 }, { date: '2026-12-16', value: 68 }] } };
  const merged = withPublishedHealth(data, {}, {}, { '2026-12-16': 67.8, '2026-12-18': 67.7 });
  assert.deepEqual(merged.trends.weight.map((d) => d.value), [69, 67.8, 67.7]);
  assert.equal(merged.today.weightKg, 67.7);
  assert.equal(merged.today.steps, 100);
  assert.equal(withPublishedHealth(data, healthDays({ days: [{ date: '2026-12-17', steps: 1 }] })).trends.weight.length, 2);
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
