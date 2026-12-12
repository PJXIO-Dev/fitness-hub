import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefing, checkProgress, dailyState } from './daily.js';
import { sleepReport, duration } from './sleep.js';
import { options, resolvePlan, revision } from './plan.js';

test('Sleep follows calendar dates, skips missing nights and uses the latest reading once', () => {
  const sample = {
    targets: { sleepHours: 7.5 },
    today: { date: '2026-01-02', sleepHours: 7.75 },
    trends: { sleep: [
      { date: '2025-12-26', value: 9 },
      { date: '2025-12-27', value: 6.25 },
      { date: '2026-01-01', value: null },
      { date: '2026-01-02', value: 6 },
    ] },
  };
  const report = sleepReport(sample, 7);
  assert.equal(report.days[0].date, '2025-12-27');
  assert.equal(duration(report.latest.minutes), '7h 45m');
  assert.equal(report.logged.length, 2);
  assert.equal(report.met, 1);
  assert.equal(report.average, 420);
  assert.equal(sleepReport(sample, 14).logged.length, 3);
  assert.equal(sleepReport({}, 7), null);
  assert.equal(sleepReport({ today: { date: '2026-03-01' } }, 30).average, null);
});

const data = {
  coach: { nextWorkout: { title: 'Upper', exercises: ['Press', 'Row'] } },
  workouts: ['01', '04'].map(id => ({
    id, title: 'Lower', date: '2026-01-' + id,
    exercises: [{ name: 'Squat', sets: [{ weightKg: 40, reps: 6 }] }],
  })),
};

test('Exercise order persists through unrelated refreshes and expires on a new workout or plan', () => {
  const choice = { revision: revision(data), id: 'coach', order: [1, 0] };
  assert.deepEqual(resolvePlan({ ...data, lastUpdated: 'later' }, choice).exercises, ['Row', 'Press']);
  const updated = { ...data, workouts: [...data.workouts, { date: '2026-01-05', id: '05' }] };
  assert.equal(resolvePlan(updated, choice).exercises[0], 'Press');
  const changed = { ...data, coach: { nextWorkout: { title: 'Pull', exercises: ['Row', 'Curl'] } } };
  assert.equal(resolvePlan(changed, choice).exercises[0], 'Row');
  assert.equal(resolvePlan(data, { ...choice, order: [1, 1] }).exercises[0], 'Press');
  assert.equal(resolvePlan(data, null).exercises[0], 'Press');
});

test('Repeat uses the latest session with that title and keeps the logged set details', () => {
  assert.deepEqual(options(data).map(p => p.id), ['coach', '04']);
  const plan = resolvePlan(data, { revision: revision(data), id: '04', order: [0] });
  assert.equal(plan.title, 'Lower');
  assert.match(plan.exercises[0], /6 reps × 40 kg/);
  assert.equal(resolvePlan({}, null), undefined);
});

test('Rest and checks expire at local midnight, independent of the feed date', () => {
  const now = new Date(2026, 11, 31, 23, 59);
  const state = { ...dailyState(null, now), resting: true, checks: ['sleep'] };
  assert.equal(dailyState(state, now), state);
  const tomorrow = dailyState(state, new Date(2027, 0, 1, 0, 0));
  assert.equal(tomorrow.resting, false);
  assert.deepEqual(tomorrow.checks, []);
  assert.equal(dailyState({ date: state.date }, now).resting, false);
});

test('A rest day preserves the plan and replaces only the training check', () => {
  const plan = resolvePlan(data, null);
  const today = dailyState();
  const { training } = checkProgress(data, plan, today);
  today.checks = [training, 'sleep'];
  assert.equal(checkProgress(data, plan, today).done, 2);
  const rest = { ...today, resting: true };
  assert.equal(checkProgress(data, plan, rest).done, 1);
  assert.match(briefing(data, plan, true).caption, /Upper/);
  assert.equal(briefing(data, plan, false).title, 'Press');
});

test('Coach uses a matching working weight and respects the planned rep ceiling', () => {
  const plan = { exercises: ['Press', 'Squat: 2 sets of 5-8 reps at 40 kg'] };
  const sample = { ...data, coach: { todayNote: 'Focus on squats.' } };
  assert.equal(briefing(sample, plan, false).title, 'Squat');
  assert.match(briefing(sample, plan, false).detail, /Aim for 7 reps/);
  const capped = { exercises: ['Squat: 2 sets of 5-6 reps at 40 kg'] };
  assert.doesNotMatch(briefing(sample, capped, false).detail, /Aim for 7 reps/);
  const changed = { exercises: ['Squat: 2 sets of 5-8 reps at 50 kg'] };
  assert.doesNotMatch(briefing(sample, changed, false).detail, /Last time/);
  assert.equal(briefing(sample, options(sample)[0], false).title, 'Squat');
});
