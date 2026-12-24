import { intake } from './foodBook.js';
import { isNum, parseDay } from './fitness.js';
import { localDay } from './insights.js';
import { validDate } from './stages.js';

const nutrients = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const amounts = obj => Object.fromEntries(nutrients.filter(k => isNum(obj?.[k]) && obj[k] >= 0).map(k => [k, obj[k]]));
const feedDay = data => data.today?.date || data.lastUpdated?.slice(0, 10);
const historyRows = data => Array.isArray(data.nutritionHistory) ? data.nutritionHistory.filter(d => validDate(d?.date)) : [];
export const mealDay = (meal, fallback) => meal.date || String(meal.id || '').match(/^\d{4}-\d{2}-\d{2}(?=-|$)/)?.[0] || fallback;

export function offsetDay(date, offset) {
  const d = parseDay(date);
  d.setDate(d.getDate() + offset);
  return localDay(d);
}

function minuteOfDay(time) {
  const match = /^(\d{1,2}):(\d{2})\b/.exec(String(time || '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : null;
}

// Show the day from the newest intake at the top to the oldest; untimed meals stay last.
export function mealsNewestFirst(meals = []) {
  return meals
    .map((meal, index) => ({ meal, index, minute: minuteOfDay(meal?.time) }))
    .sort((a, b) => {
      if (a.minute != null && b.minute != null) return b.minute - a.minute || a.index - b.index;
      if (a.minute != null) return -1;
      if (b.minute != null) return 1;
      return a.index - b.index;
    })
    .map(({ meal }) => meal);
}

// Published totals win. Reconstruct a nutrient only if all the day's meals include it.
export function nutritionForDay(data, date) {
  const current = feedDay(data);
  const entry = historyRows(data).find(d => d.date === date);
  const meals = (Array.isArray(entry?.meals) ? entry.meals : data.meals || []).filter(meal =>
    meal && mealDay(meal, entry?.meals ? date : current) === date &&
    (meal.name?.trim() || nutrients.some(k => isNum(meal[k]) && meal[k] > 0)));
  const macros = { ...amounts(entry?.macros ?? entry), ...amounts(current === date && data.macrosToday) };
  for (const key of nutrients) {
    if (!isNum(macros[key]) && meals.length && meals.every(m => isNum(m[key]) && m[key] >= 0)) {
      macros[key] = meals.reduce((total, m) => total + m[key], 0);
    }
  }
  return intake({ meals, macros }, data.localMeals?.[date], data.hiddenMeals?.[date]);
}

// Older feeds sometimes retain a dated daily total only in the weekly review.
// Accept just the complete "Dec 13: 2,560 kcal, P192, C307, F62" format, never targets or averages.
function reviewTotals(data) {
  const current = feedDay(data);
  const review = data.coach?.weeklyReview;
  if (!validDate(current) || typeof review !== 'string') return {};
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const pattern = /\b([a-z]{3}) (\d{1,2}):\s*(\d{1,3}(?:,\d{3})+|\d+) kcal,\s*P(\d+),?\s*C(\d+),?\s*F(\d+)\b/gi;
  const entries = {};
  for (const [, month, day, kcal, protein, carbs, fat] of review.matchAll(pattern)) {
    const m = months.indexOf(month.toLowerCase()) + 1;
    if (!m) continue;
    const suffix = '-' + String(m).padStart(2, '0') + '-' + day.padStart(2, '0');
    const year = Number(current.slice(0, 4));
    const date = (year + suffix > current ? year - 1 : year) + suffix;
    if (!validDate(date) || date >= current || date < offsetDay(current, -14)) continue;
    entries[date] = {
      source: 'review', meals: [], updated: data.lastUpdated,
      macros: { kcal: Number(kcal.replaceAll(',', '')), proteinG: +protein, carbsG: +carbs, fatG: +fat },
    };
  }
  return entries;
}

export function nutritionEntries(data) {
  const entries = reviewTotals(data);
  const current = feedDay(data);
  const history = new Map(historyRows(data).map(row => [row.date, row]));
  const dates = new Set([current, ...history.keys()]);
  for (const meal of data.meals || []) if (meal) dates.add(mealDay(meal, current));
  for (const date of dates) {
    if (!validDate(date)) continue;
    const { macros, meals } = nutritionForDay(data, date);
    if (!meals.length && !Object.keys(macros).length) continue;
    // An empty running total before the first meal is not a logged day.
    if (!meals.length && !history.has(date) && !Object.values(macros).some(value => value > 0)) continue;
    const targets = history.get(date)?.targets ?? (date === current ? data.targets : undefined);
    entries[date] = { macros, meals, source: 'feed', targets: amounts(targets), updated: data.lastUpdated };
  }
  return entries;
}

// A refresh replaces a day, never appends the same meals again.
// A subsequent review can supply end-of-day totals without erasing saved meal details.
export function mergeNutrition(saved, incoming) {
  const result = { ...saved };
  for (const [date, entry] of Object.entries(incoming)) {
    const previous = saved[date];
    if (Date.parse(entry.updated) < Date.parse(previous?.updated)) continue;
    result[date] = previous && entry.source === 'review'
      ? { ...previous, macros: entry.macros, source: 'review', updated: entry.updated ?? previous.updated }
      : entry;
  }
  return result;
}

export function loggedDay(entry) {
  return !!entry && (!entry.removed?.length || entry.meals.length > 0 || Object.values(entry.macros).some(n => n > 0));
}

export function nutritionWeek(entries, today, selected) {
  // Local calendar arithmetic keeps the strip stable across DST and year boundaries.
  const daysAgo = Math.round((parseDay(today) - parseDay(selected)) / 86400000);
  const end = offsetDay(today, -7 * Math.floor(Math.max(0, daysAgo) / 7));
  const dates = Array.from({ length: 7 }, (_, i) => offsetDay(end, i - 6));
  const recorded = dates.map(date => entries[date]).filter(loggedDay);
  const average = key => {
    const values = recorded.filter(day => !day.partial?.includes(key)).map(day => day.macros[key]).filter(isNum);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  return { dates, count: recorded.length, calories: average('kcal'), protein: average('proteinG') };
}
