import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseShortcutSleep, mergeShortcutSleep } from './shortcutSleep.js';
import { withPublishedSleep } from './sleep.js';

const now = Date.parse('2026-12-15T09:00:00+03:00');
const fragment = text => '#sleep-v1=' + 'a'.repeat(32) + '.' + Buffer.from(text).toString('base64');
const sample = [
  'In Bed|2026-12-14T23:15:00+03:00|2026-12-15T06:00:00+03:00',
  'Asleep (Core)|2026-12-14T23:30:00+03:00|2026-12-15T00:45:00+03:00',
  '3|2026-12-14T23:30:00+03:00|2026-12-15T00:45:00+03:00',
  'Awake|2026-12-15T00:45:00+03:00|2026-12-15T01:00:00+03:00',
  'HKCategoryValueSleepAnalysisAsleepDeep|2026-12-15T01:00:00+03:00|2026-12-15T02:00:00+03:00',
  'REM|2026-12-15T02:00:00+03:00|2026-12-15T02:45:00+03:00',
].join('\n');
test('shortcut preserves overnight times, skips In Bed and counts Awake separately', () => {
  const { nights } = parseShortcutSleep(fragment(sample), now);
  const n = nights['2026-12-15'];
  assert.deepEqual(n.timeline.map(t => t[0]), ['core','awake','deep','rem']);
  assert.equal(n.timeline[0][1], Date.parse('2026-12-14T20:30:00Z'));
  assert.equal(n.asleep, 180);
  assert.equal(n.awake, 15);
  const saved = mergeShortcutSleep({}, nights);
  assert.deepEqual(mergeShortcutSleep(saved, nights), saved);
  const manual = { '2026-12-15': { core: 120, asleep: 120 } };
  assert.deepEqual(mergeShortcutSleep(manual, nights), manual);
  assert.equal(withPublishedSleep({ today: { date: '2026-12-15' } }, {}, saved).today.sleepHours, 3);
});
test('invalid or empty transfers cannot replace existing nights', () => {
  for (const input of ['', 'Core|bad|bad', sample.replace('REM|','Unknown|'), sample.replace('02:45','01:45')]) {
    assert.throws(() => parseShortcutSleep(fragment(input), now));
  }
});
