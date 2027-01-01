// Rules for nutrition.json, the last 7 days of meals that the iPhone shortcut adds to Apple Health.
import { intake } from '../src/lib/foodBook.js';
import { isNum } from '../src/lib/fitness.js';
import { mealDay, offsetDay } from '../src/lib/nutrition.js';
import { validDate } from '../src/lib/stages.js';

const nutrients = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const clock = (time) => {
  const [, h, m] = /^(\d{1,2}):(\d{2})/.exec(String(time || '').trim()) || [];
  return h <= 23 && m <= 59 ? h.padStart(2, '0') + ':' + m : '12:00';
};

// fitness.json keeps one day of meals, so earlier days come from its older versions.
// `versions` is newest first: the newest version that covers a day decides its meals.
export function publishedDays(versions) {
  const days = {};
  for (const data of versions) {
    const current = data?.today?.date || data?.lastUpdated?.slice(0, 10);
    const found = { [current]: [] };
    for (const meal of Array.isArray(data?.meals) ? data.meals : []) {
      if (meal) (found[mealDay(meal, current)] ||= []).push(meal);
    }
    for (const [date, meals] of Object.entries(found)) {
      if (validDate(date)) days[date] ||= meals;
    }
  }
  return days;
}

/** The same days as rows for `nutritionHistory` in fitness.json, with the totals and targets of their own day. */
export function mealHistory(versions, since) {
  return Object.entries(publishedDays(versions)).filter(([date, meals]) => date >= since && meals.length)
    .sort(([x], [y]) => x.localeCompare(y)).map(([date, meals]) => {
      const own = versions.find((data) => data?.today?.date === date);
      return { date, meals, ...(own?.targets && { targets: own.targets }) };
    });
}

// The shortcut remembers ids, so an id must stay the same when other meals change.
// List positions shift when a meal is removed; the time does not.
function withIds(date, meals) {
  const seen = {};
  return meals.map((meal) => {
    const time = clock(meal.time);
    seen[time] = (seen[time] || 0) + 1;
    return { ...meal, key: `${date} ${time} #${seen[time]}` };
  });
}

export function nutritionFeed(versions, logbook, { today, offset, now }) {
  const published = publishedDays(versions);
  const meals = [];
  for (let back = 6; back >= 0; back -= 1) {
    const date = offsetDay(today, -back);
    const added = (logbook?.days?.[date] || []).map((meal) => ({ ...meal, key: `${date} ${meal.id}` }));
    const day = intake({ meals: withIds(date, published[date] || []), macros: {} }, added, logbook?.hidden?.[date]);
    for (const meal of day.meals) {
      const amounts = Object.fromEntries(nutrients
        .filter((key) => isNum(meal[key]) && meal[key] > 0)
        .map((key) => [key, Math.round(meal[key] * 100) / 100]));
      if (!Object.keys(amounts).length) continue;
      meals.push({ id: meal.key, name: meal.name?.trim() || 'Meal', date: `${date}T${clock(meal.time)}:00${offset}`, ...amounts });
    }
  }
  return { updated: now, meals };
}
