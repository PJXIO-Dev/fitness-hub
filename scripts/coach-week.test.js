import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishNotes, lastThursday, weekBrief } from './coach-week.js';

const end = '2026-12-31';
const dec = (day) => `2026-12-${String(day).padStart(2, '0')}`;
const meal = (date, n, time, name, kcal, proteinG = 20) => ({ id: `${date}-${n}`, time, name, kcal, proteinG, carbsG: 10, fatG: 10 });
const published = (date, ...meals) => ({ today: { date, stepsGoal: 10000 }, targets: { kcal: 2800, proteinG: 140 }, meals });
const bench = (date, ...reps) => ({ id: date, date, title: 'Chest', durationMin: 60, volumeKg: 1000,
  exercises: [{ name: 'Bench Press', sets: reps.map((n) => ({ weightKg: 50, reps: n })) }] });
const files = (rest = {}) => ({
  fitness: { ...published(end, meal(end, 1, '09:00', 'Eggs', 1500)), profile: { goal: 'Lean bulk' }, lastUpdated: end + 'T14:00:00+03:00',
    workouts: [bench(dec(29), 9, 8), bench(dec(22), 8, 8, 8)], prs: [], trends: {} },
  versions: [published(end, meal(end, 1, '09:00', 'Eggs', 1500)), published(dec(30), meal(dec(30), 1, '12:00', 'Rice', 1400))],
  logbook: { days: { [dec(30)]: [{ id: 'a', name: 'Shake', time: '20:00', kcal: 1200, proteinG: 90 }], [dec(28)]: [{ id: 'b', name: 'Date', time: '20:00', kcal: 90 }] } },
  health: { updated: end + 'T16:00:00+03:00', weights: [dec(28) + ' 07:00|69|kg'],
    days: [25, 26, 27, 28, 29, 30, 31].map((n) => ({ date: dec(n), steps: n === 31 ? 2000 : 9000, asleepMinutes: 380, core: 300, deep: 40, rem: 40 })) },
  sleep: [], bodycomp: [], notes: null, ...rest,
});
const note = (metric, goal, rest) => ({ title: 'Do ' + metric, why: 'Because of the numbers.', metric, goal, ...rest });
const food = [{ do: 'Add a banana', why: 'It has 27 g of carbs.' }, { do: 'Eat rice on Thursday', why: 'It was your lowest day.' }];
const week = (...notes) => ({ end, verdict: 'A good week.', notes, food });

test('the week ends on the last Thursday', () => {
  assert.deepEqual(['2027-01-01', '2027-01-02', '2026-12-31'].map(lastThursday), [end, end, dec(24)]);
});

test('meals from the chat and the site are added together, and half logged days are left out', () => {
  const { food: eaten, gaps, maybeLoggedTwice } = weekBrief(files(), end);
  assert.deepEqual(eaten.days.map((d) => d.kcal), [null, null, null, 90, null, 2600, 1500]);
  assert.deepEqual([eaten.daysCounted, eaten.average.kcal, eaten.average.proteinG], [2, 2050, 65]);
  assert.match(gaps[0], /not fully logged on 2026-12-25.*2026-12-29/);
  assert.deepEqual(maybeLoggedTwice, []);
  const twice = files({ logbook: { days: { [dec(30)]: [{ id: 'a', name: 'rice ', time: '19:00', kcal: 900 }] } } });
  assert.equal(weekBrief(twice, end).maybeLoggedTwice.length, 1);
});

test('the brief shows what is left to the goal, when the person eats and what they usually eat', () => {
  const { food: eaten } = weekBrief(files({ notes: { weeks: [{ ...week(), end: dec(24) }] } }), end);
  assert.deepEqual([eaten.leftToGoal.kcal, eaten.leftToGoal.proteinG, eaten.leftToGoal.carbsG], [750, 75, null]);
  assert.deepEqual(eaten.kcalByTime, { '04:00-11:00': 750, '11:00-16:00': 700, '16:00-21:00': 600, '21:00-04:00': 0 });
  assert.deepEqual(eaten.usualFoods.find((f) => f.name === 'Shake'),
    { name: 'Shake', daysInFourWeeks: 1, daysThisWeek: 1, kcal: 1200, proteinG: 90, carbsG: null, fatG: null });
  assert.deepEqual(eaten.hintsLastWeek, ['Add a banana', 'Eat rice on Thursday']);
});

test('steps of a day that was synced too early do not count', () => {
  const { steps, gaps, sleep, weight } = weekBrief(files(), end);
  assert.deepEqual([steps.average, steps.days.at(-1).steps, sleep.averageMin, weight.averageKg], [9000, null, 380, 69]);
  assert.ok(gaps.some((g) => /last health sync was on 2026-12-31 at 16:00/.test(g)));
});

test('a body scan shows how much of the change is fat', () => {
  const bodycomp = [{ date: dec(26), weightKg: 68.9, bodyFatMassKg: 12.9 }, { date: '2026-10-02', weightKg: 66.7, bodyFatMassKg: 10.6 }, { date: '2027-01-05', weightKg: 60, bodyFatMassKg: 5 }];
  const { lastBodyScan } = weekBrief(files({ bodycomp }), end);
  assert.deepEqual([lastBodyScan.date, lastBodyScan.since, lastBodyScan.withoutFatKg], [dec(26), '2026-10-02', 56]);
  assert.deepEqual(lastBodyScan.change, { weightKg: 2.2, fatKg: 2.3, withoutFatKg: -0.1 });
  assert.equal(weekBrief(files(), end).lastBodyScan, null);
});

test('finish fills in the numbers and judges the week before', () => {
  const before = { end: dec(24), verdict: 'Ok.', notes: [note('sets', 6, { muscle: 'chest', from: 3 }), note('sleepMin', 420, { from: 300 }), note('workouts', 1, { from: 0 })] };
  const { notes, problems } = finishNotes(files({ notes: { weeks: [week(note('sleepMin', 420, { from: 1, value: 9 })), before], next: { title: 'Chest' } } }), end);
  assert.equal(problems, undefined);
  assert.deepEqual(notes.weeks[0].notes, [{ title: 'Do sleepMin', why: 'Because of the numbers.', metric: 'sleepMin', from: 380, goal: 420 }]);
  assert.deepEqual(notes.weeks[0].food, food);
  assert.deepEqual(notes.weeks[1].notes.map((n) => [n.value, n.result]), [[2, 'worse'], [380, 'closer'], [1, 'met']]);
  assert.deepEqual(notes.next, { title: 'Chest', since: '2027-01-01' });
  assert.deepEqual(weekBrief(files({ notes }), end).lastWeeksNotes.map((n) => n.result), ['worse', 'closer', 'met']);
  assert.deepEqual(finishNotes(files({ notes }), end).notes, notes, 'a second run changes nothing');
});

test('finish explains what is wrong instead of saving it', () => {
  const problems = (notes) => (finishNotes(files({ notes }), end).problems || []).join('\n');
  assert.match(problems(null), /weeks\[0\]\.end must be 2026-12-31/);
  assert.match(problems({ weeks: [week()] }), /one to three/);
  assert.match(problems({ weeks: [week(note('mood', 5))] }), /metric must be one of/);
  assert.match(problems({ weeks: [week(note('kcal', 2950))] }), /between last week \(2050\) and the person's goal \(2800\)/);
  assert.match(problems({ weeks: [week(note('sets', 5))] }), /muscle must be one of/);
  assert.match(problems({ weeks: [week(note('steps', 9500, { title: 'x'.repeat(61) }))] }), /60 characters/);
  const good = { weeks: [week(note('steps', 9500))] };
  assert.equal(problems(good), '');
  assert.match(problems({ weeks: [{ ...good.weeks[0], food: undefined }] }), /two to four hints/);
  assert.match(problems({ weeks: [{ ...good.weeks[0], food: [{ do: 'Eat' }, food[1]] }] }), /food\[0\]\.why/);
  assert.match(problems({ weeks: [...good.weeks, ...good.weeks] }), /there twice/);
  assert.match(problems({ ...good, focus: ['Curl'] }), /"Curl" is not an exercise/);
  assert.match(problems({ ...good, next: { title: 'Yoga' } }), /"Yoga" is not a workout/);
  assert.match(problems({ ...good, careful: [{ muscle: 'calves', reason: 'x', until: '2027-03-01' }] }), /four weeks/);
  assert.match(problems({ ...good, facts: [{ text: 'No date' }] }), /since date/);
});

test('a note that failed twice has to change', () => {
  const failed = (day, title) => ({ end: day, verdict: 'Ok.', notes: [note('sleepMin', 420, { title, from: 380 })] });
  const run = (title) => finishNotes(files({ notes: { weeks: [week(note('sleepMin', 420, { title })), failed(dec(24), 'Sleep earlier'), failed(dec(17), 'Sleep earlier')] },
    health: { days: Array.from({ length: 14 }, (_, i) => ({ date: dec(18 + i), steps: 9000, asleepMinutes: 380 })) } }), end).problems;
  assert.match(run('Sleep earlier').join(), /did not work two weeks in a row/);
  assert.equal(run('Put the phone away at 11 PM'), undefined);
});
