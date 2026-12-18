import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyState, dailySummary, toggleTask } from './daily.js';
import { mealsNewestFirst, mergeNutrition, nutritionEntries, nutritionWeek, offsetDay } from './nutrition.js';
import { resolvePlan, revision } from './plan.js';
import { workoutSession, sessionTimer, finishedSession } from './session.js';

const today = { date: '2026-01-02' };
const data = { today, coach: { nextWorkout: { title: 'Pull', exercises: [
  'Rows: 3 sets of 5-9 reps at 20 kg', 'Chin ups',
] } } };
const plan = resolvePlan(data, null);
const start = dailyState(null, new Date(2026, 0, 2));

test('Set progress stays with the exercise when reordered and is scoped to plan and day', () => {
  const session = workoutSession(data, plan, start);
  assert.equal(session.exercises[0].steps.length, 3);
  assert.equal(session.exercises[1].count, null);
  assert.equal(session.totalSets, null);
  const changed = toggleTask(start, { id: session.exercises[0].steps[1].id });
  const reordered = resolvePlan(data, { revision: revision(data), id: 'coach', order: [1, 0] });
  const resumed = workoutSession(data, reordered, changed);
  assert.equal(resumed.exercises[1].steps[1].checked, true);
  assert.equal(resumed.checkedSets, 1);
  assert.equal(workoutSession(data, { ...plan, id: 'other' }, changed).checkedSets, 0);
  const tomorrow = dailyState(changed, new Date(2026, 0, 3));
  assert.equal(workoutSession(data, plan, tomorrow).checkedSets, 0);
});

test('Starting, pausing and finishing a workout update Today and Coach together', () => {
  const { key, activeKey } = workoutSession(data, plan, start);
  const running = toggleTask(start, { id: activeKey });
  assert.equal(dailySummary(data, plan, running).inProgress, true);
  const paused = toggleTask(running, { id: activeKey, checked: true });
  assert.equal(dailySummary(data, plan, paused).inProgress, false);
  const done = toggleTask(running, { id: key });
  const summary = dailySummary(data, plan, done);
  assert.equal(summary.completed, true);
  assert.equal(summary.inProgress, false);
  assert.equal(summary.progress.tasks.find(t => t.kind === 'training').checked, true);
  assert.equal(workoutSession(data, plan, done).active, false);
  assert.equal(workoutSession(data, plan, done).finished, true);
});

test('Dated meals, explicit history and undated feed meals stay on the correct days', () => {
  const entries = nutritionEntries({
    today, meals: [{ id: '2026-01-01-0', kcal: 330 }, { kcal: 420 }],
    nutritionHistory: [{ date: '2025-12-31', meals: [{ name: 'Rice', kcal: 123 }], macros: { kcal: 401 },
      targets: { kcal: 2000 } }],
  });
  assert.equal(entries['2025-12-31'].macros.kcal, 401);
  assert.equal(entries['2025-12-31'].targets.kcal, 2000);
  assert.equal(entries['2026-01-01'].macros.kcal, 330);
  assert.equal(entries[today.date].macros.kcal, 420);
  assert.deepEqual(nutritionEntries({ today, macrosToday: { kcal: 0, proteinG: 0 } }), {});
});

test('Reviews parse only recent dated complete totals at the new year, with explicit records taking priority', () => {
  const feed = { today, coach: { weeklyReview:
    'Dec 31: 2,560 kcal, P192, C307, F62. Jan 1: 860 kcal, P76, C75, F20. ' +
    'Dec 3: 750 kcal, P82, C33, F24. Jan 3: 860 kcal, P76, C75, F20. Dec 30: 420 kcal.' },
    nutritionHistory: [{ date: '2026-01-01', kcal: 965 }] };
  const result = nutritionEntries(feed);
  assert.deepEqual(Object.keys(result).sort(), ['2025-12-31', '2026-01-01']);
  assert.equal(result['2026-01-01'].macros.kcal, 965);
  assert.deepEqual(result['2025-12-31'].macros, { kcal: 2560, proteinG: 192, carbsG: 307, fatG: 62 });
  assert.equal(result['2025-12-31'].source, 'review');
  assert.deepEqual(result['2025-12-31'].meals, []);
});

test('Refreshing a day replaces meals without duplicates, ignores stale updates and retains details with review totals', () => {
  const early = nutritionEntries({ today, lastUpdated: '2026-01-02T08:00:00Z', meals: [{ name: 'Oats', kcal: 300 }] });
  const late = nutritionEntries({ today, lastUpdated: '2026-01-02T08:15:00Z', meals: [{ name: 'Oats', kcal: 330 }] });
  const corrected = mergeNutrition(mergeNutrition(early, late), early);
  assert.equal(corrected[today.date].macros.kcal, 330);
  const review = nutritionEntries({ today: { date: '2026-01-03' }, lastUpdated: '2026-01-03T09:30:00Z',
    coach: { weeklyReview: 'Jan 2: 1,840 kcal, P120, C150, F75' } });
  const saved = mergeNutrition(mergeNutrition(corrected, review), late);
  assert.equal(saved[today.date].macros.kcal, 1840);
  assert.deepEqual(saved[today.date].meals, [{ name: 'Oats', kcal: 330 }]);
});

test('Seven-day averages ignore missing readings, count recorded zeros and page across year boundaries', () => {
  const entries = nutritionEntries({ today, macrosToday: { kcal: 400, proteinG: 0 },
    nutritionHistory: [{ date: '2026-01-01', proteinG: 30 }, { date: '2025-12-31', kcal: 1200 }] });
  const week = nutritionWeek(entries, today.date, '2025-12-31');
  assert.equal(week.dates[0], '2025-12-27');
  assert.equal(week.count, 3);
  assert.equal(week.calories, 800);
  assert.equal(week.protein, 15);
  const previous = nutritionWeek(entries, today.date, offsetDay(week.dates[0], -1));
  assert.equal(previous.dates.at(-1), '2025-12-26');
  assert.equal(previous.calories, null);
});

test('The day list shows the newest meal at the top and untimed meals last', () => {
  const meals = [
    { name: 'Breakfast', time: '08:15' },
    { name: 'No time' },
    { name: 'Lunch', time: '12:40' },
    { name: 'Snack', time: '16:05' },
    { name: 'Lunch again', time: '12:40' },
    { name: 'Bad time', time: '25:00' },
  ];
  assert.deepEqual(mealsNewestFirst(meals).map(m => m.name),
    ['Snack', 'Lunch', 'Lunch again', 'Breakfast', 'No time', 'Bad time']);
  assert.equal(meals[0].name, 'Breakfast');
  assert.deepEqual(mealsNewestFirst([]), []);
});

test('Local finish retains only checked sets, excludes pauses and survives plan changes until midnight', () => {
  const { activeKey, exercises } = workoutSession(data, plan, start);
  const timing = sessionTimer(null, activeKey, true, 1000);
  const pause = sessionTimer(timing, activeKey, false, 61000);
  const day = { ...start, checks: [activeKey, exercises[0].steps[0].id],
    timer: sessionTimer(pause, activeKey, true, 181000) };
  const result = finishedSession(day, workoutSession(data, plan, day), plan, 241000);
  assert.deepEqual(result.finished, { title: 'Pull', durationMin: 2, groups: { back: 1 }, sets: 1 });
  const other = { id: 'other', exercises: ['Squat'] };
  assert.equal(dailySummary(data, other, { ...result, resting: true }).completed, true);
  assert.equal(workoutSession(data, other, result).finished, true);
  assert.equal(workoutSession(data, other, dailyState(result, new Date(2026, 0, 3))).finished, false);
});
