import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mealHistory, nutritionFeed } from './nutrition-feed.js';

const options = { today: '2026-12-23', offset: '+03:00', now: '2026-12-23T20:00:00.000Z' };
const meal = (id, time, name, kcal = 100, rest = {}) => ({ id, time, name, kcal, proteinG: 10, carbsG: 20, fatG: 5, ...rest });
const day = (date, ...meals) => ({ today: { date }, meals });
const feed = (versions, logbook) => nutritionFeed(versions, logbook, options).meals;

test('earlier days come from older versions, oldest meal first, 7 days in total', () => {
  const meals = feed([
    day('2026-12-23', meal('2026-12-23-0', '18:45', 'Chicken', 514)),
    day('2026-12-22', meal('2026-12-22-0', '22:19', 'Bread')),
    day('2026-12-17', meal('2026-12-17-0', '09:51', 'Oldest')),
    day('2026-12-16', meal('2026-12-16-0', '09:44', 'Too old')),
  ]);
  assert.deepEqual(meals.map((m) => m.name), ['Oldest', 'Bread', 'Chicken']);
  assert.deepEqual(meals.at(-1), {
    id: '2026-12-23 18:45 #1', name: 'Chicken', date: '2026-12-23T18:45:00+03:00', kcal: 514, proteinG: 10, carbsG: 20, fatG: 5,
  });
});

test('the newest version of a day wins, also when its meals were removed', () => {
  assert.deepEqual(feed([
    day('2026-12-23', meal('2026-12-23-0', '18:45', 'Corrected', 400)),
    day('2026-12-23', meal('2026-12-23-0', '18:45', 'First try', 900), meal('2026-12-23-1', '19:00', 'Removed')),
  ]).map((m) => [m.name, m.kcal]), [['Corrected', 400]]);
  assert.deepEqual(feed([day('2026-12-23'), day('2026-12-23', meal('2026-12-23-0', '18:45', 'Removed'))]), []);
});

test('meals left over from yesterday stay on their own day', () => {
  assert.equal(feed([day('2026-12-23', meal('2026-12-22-0', '22:19', 'Bread'))])[0].date, '2026-12-22T22:19:00+03:00');
});

test('the meal history keeps each day’s own targets and leaves out days without meals', () => {
  const rice = meal('2026-12-22-0', '12:00', 'Rice');
  const history = mealHistory([
    day('2026-12-23'), { ...day('2026-12-22', rice), targets: { kcal: 2450 } }, day('2026-12-01', meal('2026-12-01-0', '12:00', 'Old')),
  ], '2026-12-10');
  assert.deepEqual(history, [{ date: '2026-12-22', meals: [rice], targets: { kcal: 2450 } }]);
});

test('removing an earlier meal does not change the id of a later one', () => {
  const lunch = (id) => meal(id, '10:55', 'Chicken');
  const [, before] = feed([day('2026-12-23', meal('2026-12-23-0', '10:02', 'Wrap'), lunch('2026-12-23-1'))]);
  const [after] = feed([day('2026-12-23', lunch('2026-12-23-0'))]);
  assert.equal(after.id, before.id);
});

test('meals at the same minute get different ids', () => {
  const ids = feed([day('2026-12-23', meal('a', '10:08', 'Beef'), meal('b', '10:08', 'Beef'), meal('c', '9:30', 'Egg'))]).map((m) => m.id);
  assert.equal(new Set(ids).size, 3);
  assert.ok(ids.includes('2026-12-23 09:30 #1'));
});

test('logbook meals are included and hidden meals are left out', () => {
  const hiddenMeal = meal('2026-12-23-0', '10:00', 'Hidden');
  const meals = feed([day('2026-12-23', hiddenMeal, meal('2026-12-23-1', '10:00', 'Kept'))], {
    days: { '2026-12-23': [{ id: 'f3a', name: 'Snack', time: '16:00', kcal: 95.004 }] },
    hidden: { '2026-12-23': [JSON.stringify(['Hidden', '10:00', 100, 10, 20, 5])] },
  });
  assert.deepEqual(meals.map((m) => m.id), ['2026-12-23 10:00 #2', '2026-12-23 f3a']);
  assert.deepEqual(meals[1], { id: '2026-12-23 f3a', name: 'Snack', date: '2026-12-23T16:00:00+03:00', kcal: 95 });
});

test('zero and missing amounts are left out, and a missing time becomes noon', () => {
  const meals = feed([day('2026-12-23',
    { id: 'x', name: 'Soda', kcal: 300, proteinG: 0, carbsG: 75, fatG: null },
    { id: 'y', name: 'Water', time: '11:00', kcal: 0 })]);
  assert.deepEqual(meals, [{ id: '2026-12-23 12:00 #1', name: 'Soda', date: '2026-12-23T12:00:00+03:00', kcal: 300, carbsG: 75 }]);
});
