import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachDay, foodWeek, liftTarget, mealIdeas, readiness, sessionReview, weekReport, weightTrend } from './coach.js';
import { muscleOf } from './insights.js';
import { offsetDay } from './nutrition.js';

const date = '2026-03-20';
const ago = days => offsetDay(date, -days);
const lift = (name, ...sets) => ({ name, sets: sets.map(([weightKg, reps, type]) => ({ weightKg, reps, type })) });
const log = (days, ...exercises) => ({ id: 'w' + days, date: ago(days), title: 'Session ' + days, durationMin: 50, exercises });
// Sessions of one exercise, newest first, a week apart.
const history = (...sessions) => ({ workouts: sessions.map((sets, i) => log(2 + i * 7, lift('Press', ...sets))) });
const aim = (data, ...rest) => { const t = liftTarget(data, 'Press', date, ...rest); return [t.kind, t.aim]; };

test('a target asks for one more rep on the heaviest set, ignoring warm-ups', () => {
  const data = history([[80, 12, 'warmup'], [60, 8], [60, 6]]);
  assert.deepEqual(aim(data), ['reps', '60 kg × 9']);
  assert.equal(liftTarget(data, 'Press', date).last, '60 kg × 8, 6');
  assert.deepEqual(aim(data, true), ['hold', '60 kg × 8']);
  assert.equal(liftTarget(data, 'Squat', date).kind, 'new');
});

test('weight goes up only when the sets are ready for it', () => {
  assert.deepEqual(aim(history([[60, 12], [60, 10]])), ['weight', '62.5 kg × 8']);
  assert.deepEqual(aim(history([[160, 12]])), ['weight', '167.5 kg × 8']);
  assert.deepEqual(aim(history([[60, 12], [60, 6]])), ['sets', '60 kg × 10']);
  // Small dumbbells and cables move in unknown steps, so no number is invented.
  assert.deepEqual(aim(history([[12.5, 12], [12.5, 12]])), ['weight', 'Next weight up × 8']);
});

test('a lift resets after three sessions without beating its best, and not before', () => {
  assert.deepEqual(aim(history([[50, 7]], [[50, 6]], [[50, 5]], [[50, 7]])), ['reset', '45 kg × 10']);
  const early = liftTarget(history([[50, 5]], [[50, 6]], [[50, 9]]), 'Press', date);
  assert.deepEqual([early.kind, early.aim], ['reps', '50 kg × 6']);
  assert.match(early.note, /You did 9 on Mar 4/);
  // Fewer reps with more weight can still be progress.
  assert.equal(aim(history([[55, 6]], [[50, 6]], [[50, 5]], [[50, 7]]))[0], 'reps');
});

test('tired sets, records and unusual exercises get suitable advice', () => {
  assert.match(liftTarget(history([[50, 7], [50, 3]]), 'Press', date).note, /fell from 7 to 3/);
  const prs = [{ exercise: 'Press', weightKg: 50, reps: 7, date: ago(2) }];
  assert.equal(liftTarget({ ...history([[50, 7]]), prs }, 'Press', date).record, true);
  assert.equal(liftTarget({ ...history([[50, 5]]), prs }, 'Press', date).record, false);
  const data = { workouts: [log(1, lift('Pull Up (Assisted)', [20, 12]), lift('Push Up', [undefined, 15]),
    { name: 'Plank', sets: [{ durationSeconds: 60 }] }, { name: 'Lunge', sets: [{ weightKg: 20, distanceMeters: 25 }] })] };
  assert.equal(liftTarget(data, 'Pull Up (Assisted)', date).aim, '20 kg × 13');
  assert.equal(liftTarget(data, 'Push Up', date).aim, '16 reps');
  assert.equal(liftTarget(data, 'Plank', date).aim, '60 s');
  assert.equal(liftTarget(data, 'Lunge', date).aim, '20 kg × 25 m');
});

test('a workout is compared with the last time each exercise was done', () => {
  const workout = log(0, lift('Press', [50, 8]), lift('Row', [40, 8]), lift('Curl', [54, 15]), lift('Fly', [20, 10]));
  const data = { workouts: [workout, log(5, lift('Press', [50, 7])), log(6, lift('Row', [40, 10]), lift('Curl', [61, 8]))] };
  const { lifts, up, down, same, first } = sessionReview(data, workout);
  assert.deepEqual(lifts.map(l => l.change), ['up', 'down', 'same', 'new']);
  assert.deepEqual([up, down, same, first], [1, 1, 1, 1]);
  assert.equal(lifts[0].before, '50 kg × 7');
});

test('readiness follows sleep, training days in a row and fresh heart readings', () => {
  const plan = { title: 'Legs', exercises: ['Squat: 3 sets of 8 reps at 60 kg'] };
  const slept = hours => ({ today: { date, sleepHours: hours } });
  assert.equal(readiness(slept(7.5), plan, date).level, 'go');
  assert.equal(readiness(slept(5.5), plan, date).level, 'steady');
  assert.equal(readiness(slept(4.5), plan, date).level, 'easy');
  assert.deepEqual(readiness({}, plan, date).reasons, []);
  const days = [1, 2, 3].map(n => log(n, lift('Bench Press', [50, 8])));
  assert.match(readiness({ workouts: days }, plan, date).reasons[0].text, /3 days in a row/);
  const legs = { workouts: [log(1, lift('Squat', [60, 8]))] };
  assert.match(readiness(legs, plan, date).reasons[0].text, /Legs trained yesterday/);
  const heart = last => ({ trends: { restingHr: Array.from({ length: 12 }, (_, i) => ({ date: ago(last + 11 - i), value: i === 11 ? 70 : 56 })) } });
  assert.equal(readiness(heart(0), plan, date).level, 'steady');
  assert.equal(readiness(heart(8), plan, date).level, 'go');
});

const day = (kcal, proteinG) => ({ macros: { kcal, proteinG }, meals: [{}] });
const weights = (start, perDay, last = 0) => Array.from({ length: 28 }, (_, i) => ({ date: ago(last + 27 - i), value: start + i * perDay }));
const bulk = { profile: { goal: 'Lean bulk' }, targets: { kcal: 2800, proteinG: 140 },
  coach: { flags: ['Lean bulk: aim for 0.25-0.35 kg gain per week'] } };
const titles = (data, entries) => weekReport(data, entries, date).fixes.map(f => f.title);

test('weight change comes from four weeks of weigh-ins and is compared with the written goal', () => {
  const trend = weightTrend({ ...bulk, trends: { weight: weights(68, 0.02) } }, date);
  assert.equal(trend.rate.toFixed(2), '0.14');
  assert.deepEqual([trend.goal.low, trend.goal.high], [0.25, 0.35]);
  assert.equal(weightTrend({ trends: { weight: weights(68, 0.02).slice(-5) } }, date).rate, undefined);
  assert.equal(weightTrend({}, date), null);
});

test('calories are judged on full days only, and explain slow weight gain', () => {
  const entries = Object.fromEntries([1, 2, 3, 4].map(n => [ago(n), day(2300, 170)]));
  entries[ago(5)] = day(430, 27);
  entries[date] = day(500, 40);
  const food = foodWeek(entries, bulk.targets, date);
  assert.deepEqual([food.days, food.partial, food.kcal], [4, 1, 2300]);
  const data = { ...bulk, trends: { weight: weights(68, 0.02) } };
  const { fixes, wins } = weekReport(data, entries, date);
  assert.equal(fixes[0].title, 'Eat about 500 kcal more a day');
  assert.match(fixes[0].text, /slow weight gain.*left out 1 day/);
  assert.ok(wins.some(w => /Protein on target: 170 g/.test(w)));
  // The calorie goal itself is only questioned once it is being met.
  assert.ok(!fixes.some(f => /calorie goal/.test(f.title)));
  assert.deepEqual(titles(data, {}), ['Log full days of eating']);
  const met = Object.fromEntries([1, 2, 3].map(n => [ago(n), day(2800, 150)]));
  assert.ok(titles(data, met).includes('Raise your calorie goal by 150'));
  assert.ok(titles({ ...data, trends: { weight: weights(68, 0.1) } }, met).includes('Lower your calorie goal by 150'));
  assert.deepEqual(titles({ ...data, trends: { weight: weights(68, 0.043) } }, met), []);
});

test('missing readings are asked for instead of guessed', () => {
  const fixes = titles({ ...bulk, trends: { weight: weights(68, 0.02, 8) } }, {});
  assert.deepEqual(fixes, ['No weigh-in here since Mar 12', 'Log full days of eating']);
  assert.deepEqual(weekReport({}, {}, date), { status: [], fixes: [], wins: [] });
});

test('sleep, stuck lifts and undertrained muscles are named', () => {
  const sleep = Array.from({ length: 7 }, (_, i) => ({ date: ago(i), value: 6 }));
  const presses = [[50, 7], [50, 6], [50, 5], [50, 7]].map((set, i) => log(i * 6, lift('Bench Press', set, set, set, set, set, set, set, set, set, set)));
  const { fixes } = weekReport({ trends: { sleep }, workouts: presses }, {}, date);
  assert.deepEqual(fixes.map(f => f.title), ['Sleep 2h more a night', 'Bench Press is stuck', 'Train back and shoulders more']);
});

test('meal ideas come from the logbook, fit what is left and are not repeated', () => {
  const book = { saved: [
    { name: 'Rice', kcal: 400, proteinG: 8, carbsG: 88, fatG: 1 }, { name: 'Chicken bowl', kcal: 590, proteinG: 55, carbsG: 60, fatG: 8 },
    { name: 'Chicken bowl again', kcal: 590, proteinG: 55, carbsG: 60, fatG: 8 }, { name: 'Family pizza', kcal: 2100, proteinG: 90, carbsG: 200, fatG: 80 },
  ] };
  const { kcal, proteinG, foods } = mealIdeas(book, {}, { kcal: 2000, proteinG: 80 }, bulk.targets);
  assert.deepEqual([kcal, proteinG], [800, 60]);
  assert.deepEqual(foods.map(f => f.name), ['Chicken bowl', 'Rice']);
  assert.deepEqual(mealIdeas(book, {}, { kcal: 2790, proteinG: 150 }, bulk.targets).foods, []);
  assert.equal(mealIdeas(book, {}, {}, {}), null);
});

test('the day’s message follows training, rest and a finished workout', () => {
  const daily = { date, resting: false, checks: [] };
  const data = { ...bulk, today: { date, sleepHours: 7.5 }, workouts: [log(3, lift('Press', [50, 8]))] };
  const plan = { id: 'coach', title: 'Push', exercises: ['Press: 1 working sets of 8 reps at 50 kg'] };
  const train = coachDay({ data, plan, daily });
  assert.deepEqual([train.mode, train.title, train.caption], ['train', 'Push today', 'Press: aim for 50 kg × 9']);
  assert.deepEqual(coachDay({ data: { ...data, today: { date, sleepHours: 4 } }, plan, daily }).targets.map(t => t.aim), ['50 kg × 8']);
  assert.equal(coachDay({ data, plan, daily: { ...daily, resting: true } }).mode, 'rest');
  const done = coachDay({ data: { ...data, workouts: [log(0, lift('Press', [50, 9])), ...data.workouts] }, plan, daily });
  assert.deepEqual([done.mode, done.title], ['done', 'Good session']);
  assert.match(done.text, /1 up\. 2,800 kcal and 140 g of protein left today\./);
  assert.equal(coachDay({ data: {}, daily }).mode, 'none');
});

test('exercises count toward the muscle they train', () => {
  const groups = { 'Hip Abduction (Machine)': 'legs', 'Skullcrusher (Barbell)': 'arms', 'Behind the Back Curl (Cable)': 'arms',
    'Overhead Curl (Cable)': 'arms', 'Overhead Press (Barbell)': 'shoulders', 'Pullover (Machine)': 'back', 'Lying Leg Curl (Machine)': 'legs' };
  for (const [name, group] of Object.entries(groups)) assert.equal(muscleOf(name), group, name);
});
