import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyHevy, bestSets, dayIn, fetchWorkouts, mergePrs, nextWorkout, toWorkout } from './hevy-sync.js';
import { parsePlanLine, parsePrescription } from '../src/lib/insights.js';

const timeZone = 'Asia/Riyadh';
const now = new Date('2026-12-22T18:00:00Z');
const set = (weight_kg, reps, type = 'normal') => ({ type, weight_kg, reps, duration_seconds: null, distance_meters: null });
const hevy = (id, date, title, exercises) => ({
  id, title, start_time: `${date}T15:00:00+00:00`, end_time: `${date}T16:15:24+00:00`,
  exercises: Object.entries(exercises).map(([name, sets]) => ({ title: name, sets })),
});
const log = [
  hevy('d', '2026-12-21', 'Push', { Bench: [set(20, 12, 'warmup'), set(50, 8), set(55, 5)] }),
  hevy('c', '2026-12-20', 'Pull', { Row: [set(40, 10), set(40, 8)] }),
  hevy('b', '2026-12-18', 'Legs', { Squat: [set(80, 6)] }),
  hevy('a', '2026-12-01', 'Push', { Bench: [set(50, 7)], Dip: [set(null, 12)] }),
];
const published = () => {
  const data = {
    lastUpdated: 'old', meals: [{ name: 'Rice' }], targets: { kcal: 2800, proteinG: 140 }, workouts: [],
    prs: [{ exercise: 'Bench', weightKg: 50, reps: 7, date: '2026-12-01' }],
    trends: { steps: [1], weeklyVolume: [{ week: '2026-11-30', volumeKg: 350 }] },
    coach: { todayNote: 'old', weeklyReview: 'keep', nextWorkout: { title: 'Push', exercises: [] } },
  };
  data.workouts = log.slice(1).map((w) => toWorkout(w, timeZone));
  return data;
};

test('A new workout updates workouts, PRs, weekly volume and the coach plan, and nothing else', () => {
  const data = published();
  const next = applyHevy(data, log, { timeZone, now });
  assert.deepEqual(next.workouts.map((w) => w.id), ['d', 'c', 'b', 'a']);
  assert.equal(next.workouts[0].volumeKg, 50 * 8 + 55 * 5, 'warm-ups do not count');
  assert.equal(next.workouts[0].durationMin, 75.4);
  assert.deepEqual(next.workouts[0].exercises[0].sets[0], { type: 'warmup', reps: 12, weightKg: 20 });
  assert.deepEqual(next.prs, [{ exercise: 'Bench', weightKg: 55, reps: 5, date: '2026-12-21', previous: { weightKg: 50, reps: 7 } }]);
  assert.deepEqual(next.trends.weeklyVolume.at(-1), { week: '2026-12-21', volumeKg: 675 });
  assert.equal(next.coach.nextWorkout.title, 'Legs');
  assert.match(next.coach.todayNote, /Push on 2026-12-21, 75\.4 min, 675 kg volume, with PRs on Bench \(55 kg x 5\)/);
  assert.equal(next.coach.weeklyReview, 'keep');
  assert.equal(next.lastUpdated, '2026-12-22T21:00:00+03:00');
  assert.deepEqual([next.meals, next.trends.steps], [data.meals, data.trends.steps]);
  assert.equal(applyHevy(next, log, { timeZone, now }), next, 'a second run changes nothing');
});

test('A workout logged late still syncs, and edits and deletions in Hevy are followed', () => {
  const synced = applyHevy(published(), log, { timeZone, now });
  const late = hevy('late', '2026-12-19', 'Pull', { Row: [set(45, 5)] });
  const plan = synced.coach;
  const next = applyHevy(synced, [...log.filter((w) => w.id !== 'c'), late], { timeZone, now });
  assert.deepEqual(next.workouts.map((w) => w.id), ['d', 'late', 'b', 'a']);
  assert.equal(next.coach, plan, 'the plan only moves on when there is a newer session');
});

test('Dates use the athlete time zone', () => {
  assert.equal(dayIn('2026-12-21T21:30:00Z', timeZone), '2026-12-22');
  assert.equal(dayIn('2026-12-21T20:59:00Z', timeZone), '2026-12-21');
});

test('Records need a beaten best, ignore warm-ups and bodyweight sets, and keep the first date on a tie', () => {
  const w = (date, name, ...sets) => ({ date, exercises: [{ name, sets }] });
  const best = bestSets([
    w('2026-12-01', 'Curl', { weightKg: 10, reps: 8 }),
    w('2026-12-05', 'Curl', { weightKg: 10, reps: 8 }, { type: 'warmup', weightKg: 30, reps: 1 }),
    w('2026-12-06', 'First', { weightKg: 90, reps: 5 }),
    w('2026-12-07', 'Plank', { durationSeconds: 60 }),
    w('2026-12-08', 'Fly', { weightKg: 10, reps: 5 }),
    w('2026-12-09', 'Fly', { weightKg: 10, reps: 6 }),
  ]);
  assert.equal(best.get('Curl').date, '2026-12-01');
  assert.equal(best.get('Curl').previous, null, 'a first session beats nothing');
  assert.deepEqual(best.get('Fly').previous, { weightKg: 10, reps: 5 });
  assert.equal(best.has('Plank'), false);
  const manual = { exercise: 'Old lift', weightKg: 1, reps: 1, date: '2025-01-01' };
  assert.deepEqual(mergePrs([manual], best, '2026-12-01').map((p) => p.exercise), ['Old lift', 'Fly']);
});

test('Every next-workout line can be read by the Training card', () => {
  const day = (date, title, exercises) => ({ date, title, exercises });
  const next = nextWorkout([
    day('2026-12-21', 'Push', []),
    day('2026-12-20', 'Legs', [
      { name: 'Press', sets: [{ type: 'warmup', weightKg: 200, reps: 1 }, { weightKg: 61, reps: 12 }, { weightKg: 61, reps: 7 }, { weightKg: 50, reps: 20 }] },
      { name: 'Lunge', sets: [{ weightKg: 20 }, { weightKg: 20 }] },
      { name: 'Pull Up', sets: [{ reps: 8 }] },
    ]),
  ]);
  assert.deepEqual(next.exercises, [
    'Press: 3 working sets of 7-12 reps at 61 kg', 'Lunge: 2 working sets at 20 kg', 'Pull Up: 1 working sets of 8 reps',
  ]);
  for (const line of next.exercises) assert.ok(parsePrescription(parsePlanLine(line).prescription).parsed);
});

test('The coach can choose the next workout until it is logged or two weeks old', () => {
  const synced = applyHevy(published(), log, { timeZone, now });
  const run = (pick, data = synced, raw = log) => applyHevy(data, raw, { timeZone, now, pick });
  const next = run({ title: 'Pull', since: '2026-12-21' });
  assert.deepEqual(next.coach.nextWorkout, { title: 'Pull', exercises: ['Row: 2 working sets of 8-10 reps at 40 kg'] });
  assert.equal(run({ title: 'Pull', since: '2026-12-21' }, next), next, 'a second run changes nothing');
  const done = run({ title: 'Pull', since: '2026-12-21' }, next, [hevy('e', '2026-12-22', 'Pull', { Row: [set(42, 8)] }), ...log]);
  assert.equal(done.coach.nextWorkout.title, 'Legs', 'the rotation goes on after it');
  for (const pick of [null, {}, { title: 'Pull' }, { title: 'Yoga', since: '2026-12-21' }, { title: 'Pull', since: '2026-12-01' }]) {
    assert.equal(run(pick), synced, JSON.stringify(pick));
  }
});

test('Bad Hevy responses change nothing', async () => {
  assert.throws(() => applyHevy(published(), [], { timeZone, now }), /no workouts/);
  assert.throws(() => applyHevy(published(), [log[0]], { timeZone, now }), /3 published workouts are missing/);
  await assert.rejects(fetchWorkouts('k', async () => new Response('', { status: 401 })), /HEVY_API_KEY/);
  await assert.rejects(fetchWorkouts('k', async () => Response.json({ error: 'x' })), /unexpected/);
});

test('Every page is read with the api-key header', async () => {
  const urls = [];
  const all = await fetchWorkouts('secret', async (url, { headers }) => {
    assert.equal(headers['api-key'], 'secret');
    urls.push(url);
    return Response.json({ page: urls.length, page_count: 2, workouts: [log[urls.length - 1]] });
  });
  assert.deepEqual(all.map((w) => w.id), ['d', 'c']);
  assert.match(urls[1], /page=2&pageSize=10$/);
});
