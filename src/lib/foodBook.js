import { isNum } from './fitness.js';

const fields = ['kcal', 'proteinG', 'carbsG', 'fatG'];
export const foodKey = food => JSON.stringify([food.name.trim().toLowerCase(), ...fields.map(k => isNum(food[k]) ? Math.round(food[k] * 100) : null)]);
export const canSave = food => !!food?.name?.trim() && isNum(food.kcal) && food.kcal >= 0;

export function serving(food, count = 1) {
  if (!canSave(food) || !isNum(count) || count <= 0) throw new Error('Invalid serving');
  const result = { name: food.name.trim() };
  for (const k of fields) {
    if (isNum(food[k]) && food[k] >= 0) result[k] = Math.round(food[k] * count * 100) / 100;
  }
  return result;
}

// Store the actual serving independently so removing a favorite never changes a past meal.
export function updateBook(book, { food, save, date, count = 1, time, removeId, forget }) {
  const next = { ...book };
  if (save || forget) {
    const others = book.saved.filter(item => foodKey(item) !== foodKey(food));
    next.saved = save ? [serving(food), ...others] : others;
  }
  if (date) {
    const meals = book.days[date] || [];
    next.days = { ...book.days };
    if (removeId) {
      next.days[date] = meals.filter(m => m.id !== removeId);
      if (!next.days[date].length) delete next.days[date];
    } else {
      const meal = { ...serving(food, count), portion: serving(food), count, time, date, local: true, id: crypto.randomUUID() };
      next.days[date] = [...meals, meal];
    }
  }
  return next;
}

export function addMeals(entry, additions) {
  if (!additions?.length) return entry;
  const meals = [...(entry?.meals || []), ...additions].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const macros = {};
  const partial = [];
  for (const k of fields) {
    const values = additions.map(meal => meal[k]);
    if (entry?.meals.length || Object.keys(entry?.macros || {}).length) values.push(entry.macros[k]);
    const known = values.filter(isNum);
    if (!known.length) continue;
    if (known.length < values.length) partial.push(k);
    macros[k] = Math.round(known.reduce((sum, n) => sum + n, 0) * 100) / 100;
  }
  return { ...entry, meals, macros, partial };
}

export function withBook(entries, days) {
  const result = { ...entries };
  for (const [date, meals] of Object.entries(days)) result[date] = addMeals(entries[date], meals);
  return result;
}

export function recentFoods(entries) {
  const seen = new Map();
  for (const date of Object.keys(entries).sort().reverse()) {
    for (const meal of [...entries[date].meals].reverse()) {
      if (!canSave(meal)) continue;
      const food = serving(meal.portion || meal);
      if (!seen.has(foodKey(food))) seen.set(foodKey(food), food);
    }
  }
  return [...seen.values()];
}
