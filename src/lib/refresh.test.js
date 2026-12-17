import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canPoll, refreshMinutes, refreshMs, startAutoRefresh } from './refresh.js';

function fakeTimer() {
  const calls = [];
  return {
    calls,
    schedule: (fn, ms) => { calls.push({ fn, ms }); return calls.length; },
    cancel: (id) => { calls[id - 1].cancelled = true; },
  };
}

test('auto refresh polls every five minutes and stops on cleanup', () => {
  const timer = fakeTimer();
  let ticks = 0;
  const stop = startAutoRefresh(() => { ticks += 1; }, {
    schedule: timer.schedule, cancel: timer.cancel, visibility: () => 'visible',
  });
  assert.equal(refreshMinutes, 5);
  assert.equal(timer.calls[0].ms, refreshMs());
  assert.equal(timer.calls[0].ms, 5 * 60 * 1000);
  timer.calls[0].fn();
  assert.equal(ticks, 1);
  stop();
  assert.equal(timer.calls[0].cancelled, true);
});

test('auto refresh skips a hidden tab and honours a custom interval', () => {
  const timer = fakeTimer();
  let ticks = 0;
  startAutoRefresh(() => { ticks += 1; }, {
    minutes: 1, schedule: timer.schedule, cancel: timer.cancel, visibility: () => 'hidden',
  });
  assert.equal(timer.calls[0].ms, 60 * 1000);
  timer.calls[0].fn();
  assert.equal(ticks, 0);
  assert.equal(canPoll('visible'), true);
  assert.equal(canPoll('hidden'), false);
});
