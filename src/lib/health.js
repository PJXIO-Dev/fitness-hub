import { isNum } from './fitness.js';
import { validDate } from './stages.js';

const validSteps = (n) => isNum(n) && n >= 0 && n <= 200000;
const validMinutes = (n) => isNum(n) && n > 0 && n <= 1440;
const stageKeys = ['core', 'deep', 'rem', 'awake', 'unspecified'];

// A missing or malformed health.json becomes an empty map instead of breaking the dashboard.
export function healthDays(payload) {
  const list = Array.isArray(payload?.days) ? payload.days : Array.isArray(payload) ? payload : [];
  const days = {};
  for (const day of list) {
    if (!day || !validDate(day.date)) continue;
    const entry = {};
    if (validSteps(day.steps)) entry.steps = Math.round(day.steps);
    if (validMinutes(day.asleepMinutes)) entry.asleepMinutes = Math.round(day.asleepMinutes);
    for (const key of stageKeys) {
      if (isNum(day[key]) && day[key] >= 0 && day[key] <= 1440) entry[key] = Math.round(day[key]);
    }
    if (Object.keys(entry).length) days[day.date] = entry;
  }
  return days;
}

// Nights with stage detail, in the shape stageNights() already reads.
export function healthNights(days) {
  const nights = {};
  for (const [date, day] of Object.entries(days || {})) {
    if (day.core || day.deep || day.rem) nights[date] = day;
  }
  return nights;
}

// The automated feed wins over fitness.json and sleep.json for the dates it covers.
// Locally saved nights still take precedence; stageNights() applies them last.
// The feed's total only counts staged sleep. The shortcut's own intervals can hold more, and a night
// only grows as the watch syncs, so the longer of the two is the complete one.
export function withPublishedHealth(data, days, saved = {}) {
  if (!data) return data;
  const entries = Object.entries(days || {});
  if (!entries.length) return data;
  const steps = new Map((data.trends?.steps ?? []).map((day) => [day.date, day]));
  const sleep = new Map((data.trends?.sleep ?? []).map((day) => [day.date, day]));
  let today = data.today;
  for (const [date, day] of entries) {
    if (isNum(day.steps)) {
      steps.set(date, { ...steps.get(date), date, value: day.steps });
      if (today?.date === date) today = { ...today, steps: day.steps };
    }
    if (isNum(day.asleepMinutes)) {
      const synced = saved[date]?.shortcut && validMinutes(saved[date].asleep) ? saved[date].asleep : 0;
      const value = Math.max(day.asleepMinutes, synced) / 60;
      sleep.set(date, { ...sleep.get(date), date, value });
      if (today?.date === date) today = { ...today, sleepHours: value };
    }
  }
  const sorted = (map) => [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { ...data, today, trends: { ...data.trends, steps: sorted(steps), sleep: sorted(sleep) } };
}
