import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyState, dailySummary, dayReadings, nutritionForDay, toggleTask, weeklyRecap } from './daily.js';
import { resolvePlan } from './plan.js';
import { stageNights } from './stages.js';

const day = dailyState(null, new Date(2026, 0, 5));
const data = {
  today: { date: day.date, stepsGoal: 10000, steps: 9000, sleepHours: 6.98 },
  targets: { kcal: 2000, proteinG: 100 },
  macrosToday: { kcal: 480, proteinG: 25 },
  coach: { nextWorkout: { title: 'Leg day', exercises: ['Squat'] } },
  workouts: [{ id: 'a', date: '2026-01-04', title: 'Push', durationMin: 45 }],
};
const plan = resolvePlan(data, null);

test('Daily checks follow recorded events and do not imply nutrition or sleep targets were met', () => {
  assert.equal(day.date, '2026-01-05');
  const { progress, completed, focus } = dailySummary(data, plan, day);
  assert.deepEqual(progress.tasks.filter(t => t.checked).map(t => t.kind), ['fuel', 'sleep']);
  assert.equal(completed, false);
  assert.equal(focus.title, 'Squat');
  const rest = dailySummary(data, plan, { ...day, resting: true });
  assert.equal(rest.progress.total, 3);
  assert.equal(rest.focus.page, 'sleep');
  const logged = { ...data, today: { ...data.today, steps: 10000 },
    workouts: [...data.workouts, { date: day.date, title: 'Pull', durationMin: 23 }] };
  const result = dailySummary(logged, plan, day);
  assert.equal(result.completed, true);
  assert.equal(result.readings.workout.title, 'Pull');
  assert.equal(result.progress.done, 4);
  assert.equal(result.focus.page, 'nutrition');
  assert.match(result.focus.title, /75 g/);
});

test('Explicit overrides survive a refresh and expire at local midnight', () => {
  const task = (state, kind) => dailySummary(data, plan, state).progress.tasks.find(t => t.kind === kind);
  const off = toggleTask(day, task(day, 'sleep'));
  const saved = dailyState(JSON.parse(JSON.stringify(off)), new Date(2026, 0, 5, 23, 59));
  assert.equal(task(saved, 'sleep').checked, false);
  const on = toggleTask(saved, task(saved, 'training'));
  assert.equal(task(on, 'training').checked, true);
  const reset = toggleTask(on, task(on, 'sleep'));
  assert.equal(task(reset, 'sleep').checked, true);
  assert.deepEqual(reset.unchecked, []);
  const tomorrow = dailyState(on, new Date(2026, 0, 6));
  assert.deepEqual(tomorrow.checks, []);
  assert.equal(tomorrow.unchecked, undefined);
});

test('A stale feed, empty workout, or zero macros cannot auto-complete today', () => {
  const sample = {
    ...data, today: { ...data.today, date: '2026-01-04', steps: 12000 },
    workouts: [...data.workouts, { date: day.date, id: 'b', title: 'Unlogged', exercises: [] }],
    meals: [{ kcal: 590 }],
  };
  const { progress, readings } = dailySummary(sample, plan, day);
  assert.equal(progress.done, 0);
  assert.deepEqual(readings.meals, []);
  assert.deepEqual(readings.macros, {});
  assert.equal(readings.steps, undefined);
  assert.equal(readings.sleep, undefined);
  const empty = { ...data, today: { date: day.date }, macrosToday: { kcal: 0, proteinG: 0 },
    meals: [{ name: ' ', kcal: 0 }], workouts: [{ date: day.date, exercises: [{ sets: [{ reps: 0 }] }] }] };
  assert.equal(dailySummary(empty, plan, day).progress.done, 0);
});

test('Today uses same-date step history and imported sleep as fallbacks, giving published totals priority', () => {
  const sample = { today: { date: day.date, stepsGoal: 10000 }, trends: {
    steps: [{ date: '2026-01-04', value: 1300 }, { date: day.date, value: 10100 }],
  } };
  const nights = stageNights(sample, { [day.date]: { deep: 45, core: 310, rem: 100, awake: 20 } });
  const { readings, progress } = dailySummary(sample, null, day, nights);
  assert.equal(readings.sleep, 455);
  assert.equal(readings.steps, 10100);
  assert.equal(progress.done, 2);
  const explicit = dayReadings({ ...sample, today: { date: day.date, steps: 0, sleepHours: 7 } }, day.date, nights);
  assert.equal(explicit.sleep, 420);
  assert.equal(explicit.steps, 0);
});

test('Missing totals only use complete fields from meals for today', () => {
  const { macros, meals } = nutritionForDay({ today: data.today, macrosToday: { kcal: 870 },
    meals: [{ date: '2026-01-04', kcal: 400, proteinG: 43 },
      { kcal: 500, proteinG: 20, carbsG: 50 }, { kcal: 300, proteinG: 16 }] }, day.date);
  assert.equal(meals.length, 2);
  assert.deepEqual(macros, { kcal: 870, proteinG: 36 });
});

test('When a plan is missing only recurring routines can be suggested, with published plans taking priority', () => {
  const workouts = ['2025-12-05', '2025-12-11', '2025-12-19', '2025-12-21', '2025-12-26', '2026-01-02']
    .map((date, i) => ({ date, id: String(i), title: ['Old', 'Old', 'Pull', 'Push', 'Pull', 'Push'][i],
      exercises: [{ name: 'Exercise', sets: [{ reps: 7, weightKg: 20 }] }] }));
  const suggestion = resolvePlan({ workouts }, null, day.date);
  assert.equal(suggestion.suggested, true);
  assert.equal(suggestion.id, '4');
  assert.equal(resolvePlan({ workouts: workouts.slice(0, 4) }, null, day.date), undefined);
  assert.equal(resolvePlan({ ...data, workouts }, null, day.date).id, 'coach');
});

test('Automatic recap uses the previous calendar week, skipping missing days and incomplete volume', () => {
  const sample = {
    workouts: [{ date: '2025-12-28', volumeKg: 900 }, { date: '2025-12-29', volumeKg: 800 },
      { date: '2026-01-04', durationMin: 40 }, { date: day.date, volumeKg: 550 }],
    trends: { steps: [{ date: day.date, value: 12000 }, { date: '2026-01-01', value: 4000 },
      { date: '2026-01-03', value: 6000 }], sleep: [{ date: '2025-12-31', value: 7.25 }] },
  };
  const result = weeklyRecap(sample, day.date);
  assert.match(result, /Dec 29 – Jan 4/);
  assert.match(result, /2 workouts/);
  assert.doesNotMatch(result, /kg lifted/);
  assert.match(result, /5,000 steps per day \(2 of 7 recorded\)/);
  assert.match(result, /7h 15m/);
  assert.equal(weeklyRecap({}, day.date), '');
});
