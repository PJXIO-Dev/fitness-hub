import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisTicks } from './axis.js';
import { fmtTime } from './fitness.js';

test('axis values are evenly spaced and cover every reading', () => {
  for (const values of [[2.9, 8.5], [67.4, 69.2], [51, 70], [0.1, 0.32], [14.2, 28], [68, 68]]) {
    const ticks = axisTicks(values);
    assert.ok(ticks[0] <= Math.min(...values) && ticks.at(-1) >= Math.max(...values), String(values));
    assert.ok(ticks.length >= 3 && ticks.length <= 6, ticks.join());
    const step = ticks[1] - ticks[0];
    ticks.slice(1).forEach((tick, i) => assert.ok(Math.abs(tick - ticks[i] - step) < 1e-9, ticks.join()));
  }
  assert.deepEqual(axisTicks([2.9, 8.5]), [2, 4, 6, 8, 10]);
  assert.deepEqual(axisTicks([]), []);
});

test('bar axes start at zero', () => {
  assert.deepEqual(axisTicks([6177, 19709], { zero: true }), [0, 5000, 10000, 15000, 20000]);
  assert.equal(axisTicks([0, 0], { zero: true }).includes(0), true);
});

test('meal times use the same 12-hour clock as sleep times', () => {
  assert.equal(fmtTime('22:19'), '10:19 PM');
  assert.equal(fmtTime('00:05'), '12:05 AM');
  assert.equal(fmtTime('Lunch'), 'Lunch');
  assert.equal(fmtTime(undefined), '');
});
