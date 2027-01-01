import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNotes } from './coachNotes.js';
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

test('holding weight allows small changes, and only a clear rise lowers the calories', () => {
  const entries = Object.fromEntries([1, 2, 3, 4].map(n => [ago(n), day(2550, 190)]));
  const hold = perDay => ({ profile: { goal: 'Hold weight' }, targets: { kcal: 2500, proteinG: 150 }, trends: { weight: weights(68, perDay) },
    coach: { weeklyReview: 'Goal was 0.25-0.35 kg gain per week' } });
  const steady = weekReport(hold(0.02), entries, date);
  assert.equal(steady.status.find(s => s.label === 'Weight a week').ok, true);
  assert.ok(!steady.fixes.some(f => /calorie goal/.test(f.title)));
  assert.ok(!steady.wins.some(w => /Protein/.test(w)), '190 of 150 g is not "on target"');
  assert.ok(titles(hold(0.04), entries).includes('Lower your calorie goal by 150'));
  assert.ok(titles(hold(-0.04), entries).includes('Raise your calorie goal by 150'));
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

const note = (metric, from, goal, extra) => ({ title: 'Do ' + metric, why: 'Because.', metric, from, goal, ...extra });
const withNotes = (data, end, notes, rest) => ({ ...data, coachNotes: readNotes({ weeks: [{ end, verdict: 'Good.', notes }], ...rest }) });

test('the coach agent’s notes lead the week, show progress and replace the same advice', () => {
  const sleep = Array.from({ length: 10 }, (_, i) => ({ date: ago(i), value: i < 3 ? 7 : 5 }));
  const base = { ...bulk, trends: { sleep }, workouts: [log(1, lift('Bench Press', [50, 8, 'warmup'], [50, 8], [50, 8]))] };
  const notes = [note('sleepMin', 300, 420), note('kcal', 2300, 2800), note('sets', 0, 6, { muscle: 'chest' })];
  const data = withNotes(base, ago(3), notes);
  const entries = { [ago(1)]: day(2500, 150), [date]: day(600, 20) };
  const rest = { date, resting: true, checks: [] };
  const { week, report, title, caption } = coachDay({ data, daily: rest, nutrition: { entries } });
  assert.deepEqual([week.from, week.to], [ago(2), offsetDay(date, 4)]);
  assert.deepEqual(week.notes.map(n => [n.progress, n.met]), [
    ['Now 7h a night · goal 7h', true], ['Now 2,500 kcal a day · goal 2,800', false], ['2 of 6 sets so far', false]]);
  assert.equal(title, 'Do kcal', 'a reached goal makes room for the next one');
  assert.equal(caption, 'Best use of a rest day');
  assert.equal(report.status.find(s => s.label === 'Sleep').goal, 'This week 7h');
  assert.ok(!report.fixes.some(f => /Sleep/.test(f.title)));
  assert.ok(coachDay({ data: withNotes(base, ago(15), notes), daily: rest }).report.fixes.some(f => /Sleep/.test(f.title)), 'old notes are gone');
  assert.equal(coachDay({ data: withNotes(base, date, notes), daily: rest }).week, null, 'notes start the day after their week');
  assert.equal(coachDay({ data: withNotes(base, ago(1), [note('kcal', 2300, 2800)]), daily: rest }).week.notes[0].progress,
    'Last week 2,300 kcal a day · goal 2,800');
});

test('the coach agent can hold back a muscle and mark focus lifts', () => {
  const data = withNotes({ workouts: [log(2, lift('Calf Press', [80, 8]), lift('Bench Press', [50, 8]))] }, ago(1), [], {
    focus: ['Bench Press'], careful: [{ muscle: 'calves', reason: 'Calf strain.', until: date }] });
  const plan = { exercises: ['Calf Press: 3 sets', 'Bench Press: 3 sets'] };
  const daily = { date, resting: false, checks: [] };
  const [calf, bench] = coachDay({ data, plan, daily }).targets;
  assert.deepEqual([calf.aim, calf.kind, calf.note, calf.focus], ['80 kg × 8', 'careful', 'Calf strain.', false]);
  assert.deepEqual([bench.aim, bench.kind, bench.focus], ['50 kg × 9', 'reps', true]);
  assert.equal(coachDay({ data, plan, daily: { ...daily, date: offsetDay(date, 1) } }).targets[0].kind, 'reps', 'it ends by itself');
});

test('a broken notes file leaves the coach working', () => {
  for (const raw of [null, [], 'x', { weeks: 'x', focus: [1], careful: [{}], facts: [null] }, { weeks: [null, { end: 'x' }, { end: ago(1), notes: [{ title: 'No metric' }, { ...note('constructor', 1, 2) }] }] }]) {
    const coachNotes = readNotes(raw);
    assert.equal(coachDay({ data: { coachNotes }, daily: { date, resting: true, checks: [] } }).week, null);
    assert.deepEqual([coachNotes.focus, coachNotes.careful, coachNotes.facts], [[], [], []]);
  }
});

test('exercises count toward the muscle they train', () => {
  const groups = { 'Hip Abduction (Machine)': 'legs', 'Skullcrusher (Barbell)': 'arms', 'Behind the Back Curl (Cable)': 'arms',
    'Overhead Curl (Cable)': 'arms', 'Overhead Press (Barbell)': 'shoulders', 'Pullover (Machine)': 'back', 'Lying Leg Curl (Machine)': 'legs' };
  for (const [name, group] of Object.entries(groups)) assert.equal(muscleOf(name), group, name);
});
