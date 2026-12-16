import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateBook, withBook, recentFoods, serving } from './foodBook.js';
import { nutritionForDay, nutritionEntries, nutritionWeek } from './nutrition.js';
import { dayReadings } from './daily.js';

const day = '2026-01-12';
const previous = '2026-01-11';
const empty = { saved: [], days: {} };
const food = { name: 'Oats', kcal: 200, proteinG: 6, carbsG: 35, fatG: 4 };
const feed = { today: { date: day }, meals: [{ ...food, time: '08:15' }], macrosToday: { ...food, kcal: 300 } };

test('Bookmarks do not log food. Removing a bookmark preserves earlier servings.', () => {
  const saved = updateBook(empty, { food, save: true });
  assert.deepEqual(updateBook(saved, { food, save: true }), saved);
  assert.deepEqual(saved.days, {});
  const logged = updateBook(saved, { food, date: previous, count: 0.5, time: '16:00' });
  const forgotten = updateBook(logged, { food, forget: true });
  assert.deepEqual(forgotten.saved, []);
  assert.equal(forgotten.days[previous][0].kcal, 100);
  const entries = withBook(nutritionEntries(feed), forgotten.days);
  assert.deepEqual(recentFoods(entries), [food]);
  assert.equal(nutritionWeek(entries, day, day).calories, 200);
  assert.equal(entries[day].macros.kcal, 300);
});

test('Manual entries and feed totals agree across Today, refresh, and removal', () => {
  const logged = updateBook(empty, { food, date: day, count: 1.5, time: '11:00', save: true });
  const fromFeed = nutritionEntries(feed);
  const original = structuredClone(fromFeed);
  const entries = withBook(fromFeed, logged.days);
  assert.deepEqual(fromFeed, original);
  assert.deepEqual(withBook(nutritionEntries(feed), logged.days), entries);
  assert.equal(entries[day].meals.length, 2);
  assert.equal(entries[day].macros.kcal, 600);
  assert.equal(entries[day].macros.proteinG, 15);
  const data = { ...feed, localMeals: logged.days };
  assert.deepEqual(dayReadings(data, day).macros, entries[day].macros);
  assert.equal(nutritionForDay(data, previous).meals.length, 0);
  const removed = updateBook(logged, { date: day, removeId: logged.days[day][0].id });
  assert.deepEqual(removed.saved, [food]);
  assert.deepEqual(withBook(fromFeed, removed.days), original);
});

test('Partial foods do not fabricate macros or change another day', () => {
  const meal = { name: 'Fruit', kcal: 80 };
  const logged = updateBook(empty, { food: meal, date: day });
  const entry = withBook(nutritionEntries(feed), logged.days)[day];
  assert.equal(entry.macros.kcal, 380);
  assert.equal(entry.macros.proteinG, 6);
  assert.deepEqual(entry.partial, ['proteinG', 'carbsG', 'fatG']);
  assert.deepEqual(nutritionForDay({ localMeals: logged.days }, day).macros, { kcal: 80 });
  for (const count of [0, -2, NaN, Infinity]) assert.throws(() => serving(food, count));
});

test('Removing a synced meal updates Today and weekly totals without affecting favorites or other days', () => {
  const meal = { ...food, id: day + '-0', time: '08:15' };
  const second = { ...food, id: day + '-1', time: '12:00' };
  const source = { today: { date: day }, meals: [meal, second], nutritionHistory: [{ date: previous, meals: [food] }] };
  const original = nutritionEntries(source);
  const book = updateBook(empty, { date: day, hide: meal, save: true, food });
  const view = withBook(original, book.days, book.hidden);
  assert.deepEqual(view[day].meals, [second]);
  assert.deepEqual(view[day].removed, [meal]);
  assert.deepEqual(view[previous], original[previous]);
  assert.deepEqual(view[day].macros, { kcal: 200, proteinG: 6, carbsG: 35, fatG: 4 });
  assert.deepEqual(dayReadings({ ...source, hiddenMeals: book.hidden }, day).macros, view[day].macros);
  assert.deepEqual(book.saved, [food]);
  assert.equal(nutritionWeek(view, day, day).calories, 200);
  const cleared = updateBook(book, { date: day, hide: second });
  assert.equal(nutritionWeek(withBook(original, {}, cleared.hidden), day, day).count, 1);
  const restored = updateBook(book, { date: day, restore: meal });
  assert.deepEqual(withBook(original, {}, restored.hidden), original);
});

test('A refresh can renumber meals and an identical serving is removed only once', () => {
  const meal = feed.meals[0];
  const hidden = updateBook(empty, { date: day, hide: meal });
  const mixed = updateBook(hidden, { date: day, food, count: 0.5 });
  const refreshed = { today: feed.today, meals: [meal, { ...meal, id: 'new' }] };
  const entry = withBook(nutritionEntries(refreshed), mixed.days, mixed.hidden)[day];
  assert.equal(entry.meals.length, 2);
  assert.equal(entry.macros.kcal, 300);
  assert.equal(entry.macros.proteinG, 9);
  assert.equal(withBook(nutritionEntries(feed), {}, hidden.hidden)[day].macros.kcal, 100);
  const changed = nutritionEntries({ today: feed.today, meals: [{ ...meal, name: 'Another food' }] });
  assert.deepEqual(withBook(changed, {}, hidden.hidden), changed);
});
