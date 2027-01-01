import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { readNotes } from './coachNotes.js';
import { dailyState } from './daily.js';
import { resolvePlan } from './plan.js';

// Exercise the actual feed on every deployment, including data-only commits.
// Only report the tab name to avoid printing personal readings in build logs.
test('the published feed can render every dashboard tab', async t => {
  const data = JSON.parse(await readFile(new URL('../../public/fitness.json', import.meta.url), 'utf8'));
  assert.ok(data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length);
  // The site leaves unreadable notes out, so they must not stop a deployment either.
  data.coachNotes = readNotes(await readFile(new URL('../../public/coach.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => null));
  const server = await createServer({
    configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const screens = ['Today', 'Training', 'WorkoutHistory', 'Nutrition', 'Sleep', 'Profile', 'Coach', 'Trends:Activity',
      'Trends:Monthly', 'Trends:Muscles', 'Trends:Body'];
    for (const screen of screens) {
      const [name, section] = screen.split(':');
      await t.test(screen, async () => {
        const { default: Page } = await server.ssrLoadModule('/src/pages/' + name + 'Page.jsx');
        const content = renderToStaticMarkup(React.createElement(Page, {
          data, plan: resolvePlan(data, null), daily: dailyState(), section, savedStages: {},
        }));
        assert.ok(content.includes('<h1'), 'Page should render a heading');
      });
    }
    await t.test('Coach shows the notes of the week and a readable report', async () => {
      const daily = dailyState(null, new Date(2026, 2, 13));
      const sample = {
        coach: { weeklyReview: '**Weekly Review**\n\n**Verdict:** All good.\n\n**Fix**\n\n1. Sleep: go to bed earlier. It helps.\n\n[Fitness Hub](https://example.com)' },
        coachNotes: readNotes({
          weeks: [{ end: '2026-03-12', verdict: 'Good week.', notes: [{ title: 'Walk more', why: 'You sit a lot.', metric: 'steps', from: 7000, goal: 9000 }], food: [{ do: 'Add a banana', why: '27 g of carbs.' }] },
            { end: '2026-03-05', notes: [{ title: 'Train', why: 'x', metric: 'workouts', goal: 3, result: 'met' }] }],
          facts: [{ text: 'Trains at night.', since: '2026-03-01' }],
        }),
      };
      const { default: Coach } = await server.ssrLoadModule('/src/pages/CoachPage.jsx');
      const html = renderToStaticMarkup(React.createElement(Coach, { data: sample, daily }));
      for (const text of ['Good week.', 'Walk more', 'Last week 7,000 a day · goal 9,000', 'you reached 1 of 1 goal', 'Mar 13 to Mar 19',
        'What to eat this week', 'Add a banana', 'Trains at night.', '<h3>Verdict</h3><p>All good.</p>', '<h3>Fix</h3>', '<h3>1. Sleep</h3><p>Go to bed earlier. It helps.</p>']) assert.ok(html.replaceAll('<!-- -->', '').includes(text), text);
      assert.doesNotMatch(html, /\*\*|example\.com/);
    });
    await t.test('Today starts the workout and Profile opens the history report', async () => {
      const daily = dailyState(null, new Date(2026, 2, 12));
      const sample = {
        today: { date: daily.date },
        workouts: [{ id: '1', title: 'Old session', date: '2026-03-11', volumeKg: 400, durationMin: 45 }],
        coach: { nextWorkout: { title: 'Pull', exercises: ['Row: 3 sets of 5-9 reps at 20 kg'] } },
      };
      async function render(name, day = daily) {
        const { default: Page } = await server.ssrLoadModule('/src/pages/' + name + 'Page.jsx');
        return renderToStaticMarkup(React.createElement(Page, { data: sample, daily: day, plan: resolvePlan(sample, null) }));
      }
      const training = await render('Training');
      assert.doesNotMatch(training, /Start workout|Reopen workout/);
      assert.match(training, />Rest day<\/button>/);
      const finishedTraining = await render('Training', { ...daily, finished: { sets: 1, groups: {}, title: 'Done' } });
      assert.match(finishedTraining, />Rest day<\/button>/);
      assert.doesNotMatch(finishedTraining, /Undo rest|Pause/);
      assert.match(await render('Training', { ...daily, resting: true, finished: { sets: 1, groups: {}, title: 'Done' } }), /Undo rest/);
      assert.match(await render('Today'), /Start workout/);
      assert.match(training, /3 sets · 5–9 reps/);
      assert.doesNotMatch(training, /Volume lifted|Time under the bar|Recent workouts|Weekly volume|Personal records/);
      assert.match(await render('Profile'), /Workout history/);
      const history = await render('WorkoutHistory');
      for (const label of ['Sessions', 'Volume lifted', 'Time under the bar', 'Working sets', 'Recent workouts']) {
        assert.ok(history.includes(label), label);
      }
    });
    await t.test('Today combines completed sessions and excludes older records and warm-ups', async () => {
      const daily = dailyState(null, new Date(2026, 2, 12));
      const { default: Today } = await server.ssrLoadModule('/src/pages/TodayPage.jsx');
      const workouts = ['Row', 'Squat'].map((title, id) => ({
        id, title, date: daily.date, durationMin: 35, volumeKg: 450,
        exercises: [{ name: title, sets: [{ type: 'warmup' }, { reps: 10 }] }],
      }));
      const data = { workouts: [...workouts, { date: '2026-03-11', volumeKg: 600, durationMin: 45 }],
        prs: [{ exercise: 'New lift', date: daily.date, weightKg: 45, reps: 10 },
          { exercise: 'Heavier lift', date: daily.date, weightKg: 6.25, reps: 6, previous: { weightKg: 5.5, reps: 12 } },
          { exercise: 'Longer lift', date: daily.date, weightKg: 45, reps: 11, previous: { weightKg: 45, reps: 10 } },
          { exercise: 'First lift', date: daily.date, weightKg: 45, reps: 10, previous: null },
          { exercise: 'Older lift', date: '2026-03-11', weightKg: 50, reps: 10 }] };
      const html = renderToStaticMarkup(React.createElement(Today, { data, daily }));
      for (const label of ['Row · Squat', '900', '1h 10m', 'Muscle focus', 'New lift']) {
        assert.ok(html.includes(label), label);
      }
      const gains = [...html.matchAll(/pr-gain">([^<]*)/g)].map((m) => m[1]).sort();
      assert.deepEqual(gains, ['0.75 kg more than before', '1 more rep than before', 'First record']);
      assert.doesNotMatch(html, /Start workout|Rest day|Undo rest|Older lift|2 sets/);
      assert.match(html, /daily-readings.*daily-nutrition.*day-workout/s);
    });
    await t.test('Nutrition shows a dated lunch and omits unavailable macro estimates', async () => {
      const daily = dailyState(null, new Date(2026, 2, 12));
      const sample = { today: { date: daily.date }, meals: [{ name: 'Lunch', time: '12:30', kcal: 400 }] };
      const { default: Nutrition } = await server.ssrLoadModule('/src/pages/NutritionPage.jsx');
      const html = renderToStaticMarkup(React.createElement(Nutrition, { data: sample, daily }));
      assert.match(html, /Lunch/);
      assert.match(html, /Previous week/);
      assert.match(html, /Logged days \(1\)/);
      assert.doesNotMatch(html, /Calories by macro/);
      const withBook = renderToStaticMarkup(React.createElement(Nutrition, {
        data: sample, daily, nutrition: { book: { saved: [], days: {}, change() {} } },
      }));
      assert.match(withBook, /aria-label="Log meal"/);
    });
    await t.test('Today keeps only current readings and the session', async () => {
      const { default: Today } = await server.ssrLoadModule('/src/pages/TodayPage.jsx');
      const { default: Dock } = await server.ssrLoadModule('/src/components/BottomDock.jsx');
      const daily = dailyState(null, new Date(2026, 2, 12));
      const sample = {
        today: { date: daily.date, steps: 3251 },
        trends: { steps: [{ date: '2026-03-11', value: 15260 }] },
        workouts: [{ title: 'Old session', date: '2026-03-11' }],
        coach: { nextWorkout: { title: 'Upper body' } },
      };
      const show = resting => renderToStaticMarkup(React.createElement(Today, {
        data: sample, plan: resolvePlan(sample, null), daily: { ...daily, resting },
      }));
      assert.match(show(false), /3,251/);
      assert.match(show(false), /Upper body/);
      assert.match(show(true), /rest-day/);
      assert.match(show(true), /Undo rest/);
      assert.match(show(false), />Rest day<\/button>/);
      const done = renderToStaticMarkup(React.createElement(Today, {
        data: sample, daily: { ...daily, finished: { sets: 1, groups: {}, title: 'Done' } },
      }));
      assert.doesNotMatch(done, /Rest day|Undo rest|Start workout/);
      assert.doesNotMatch(show(false), /15,260|Daily goals|Body &amp; recovery|Old session|Weekly volume|Recent workouts/);
      const nav = renderToStaticMarkup(React.createElement(Dock, { activeTab: 'today' }));
      assert.equal(nav.match(/<button/g).length, 4);
      assert.doesNotMatch(nav, />Coach<|>Trends</);
    });
  } finally {
    await server.close();
  }
});
