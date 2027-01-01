import { isNum } from './fitness.js';
import { validDate } from './stages.js';

const validSteps = (n) => isNum(n) && n >= 0 && n <= 200000;
const validMinutes = (n) => isNum(n) && n > 0 && n <= 1440;
const stageKeys = ['core', 'deep', 'rem', 'awake', 'unspecified'];

// Before the night's sleep is in Health, the shortcut writes values like "asleepMinutes":, which is not valid JSON.
export const withoutEmptyValues = (text) => text.replace(/,"\w+":(?=[,}])/g, '');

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

const kilogramsPer = { kg: 1, lb: 0.45359237, lbs: 0.45359237, st: 6.35029318 };

// The phone writes numbers its own way, so 67,9 and Arabic digits have to be read too.
function kilograms(value, unit) {
  const digits = value.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[,٫]/, '.').replace(/[^\d.]/g, '');
  const kg = Number(digits) * kilogramsPer[unit.trim().toLowerCase()];
  return kg >= 20 && kg <= 400 ? Math.round(kg * 100) / 100 : null;
}

// Weigh-ins arrive as '2026-12-27 07:12|67.9|kg'. The first one of a day counts, so days stay comparable.
export function healthWeights(payload) {
  const first = {};
  for (const line of Array.isArray(payload?.weights) ? payload.weights : []) {
    const [time = '', value = '', unit = ''] = String(line).split('|');
    const date = time.slice(0, 10);
    const kg = kilograms(value, unit);
    if (kg && validDate(date) && !(first[date]?.time <= time)) first[date] = { time, kg };
  }
  return Object.fromEntries(Object.keys(first).sort().map((date) => [date, first[date].kg]));
}

// Now and then the phone sends a sync without any weight. The last weigh-ins it sent still count, for 60 days.
// `older` are earlier versions of the file, newest first.
export function withLastWeights(payload, older, oldest) {
  if (!Array.isArray(payload?.days) || payload.weights?.length) return payload;
  const weights = older.find((file) => file?.weights?.length)?.weights.filter((line) => String(line).slice(0, 10) >= oldest);
  return weights?.length ? { ...payload, weights } : payload;
}

// Nights with stage detail, in the shape stageNights() already reads.
export function healthNights(days) {
  const nights = {};
  for (const [date, day] of Object.entries(days || {})) {
    if (day.core || day.deep || day.rem) nights[date] = day;
  }
  return nights;
}

// The automated feed wins over fitness.json and sleep.json for the dates it covers, weigh-ins included.
// Locally saved nights still take precedence; stageNights() applies them last.
// The feed's total only counts staged sleep. The shortcut's own intervals can hold more, and a night
// only grows as the watch syncs, so the longer of the two is the complete one.
export function withPublishedHealth(data, days, saved = {}, weights = {}) {
  if (!data) return data;
  const entries = Object.entries(days || {});
  const weighIns = Object.entries(weights);
  if (!entries.length && !weighIns.length) return data;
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
  const weight = new Map((data.trends?.weight ?? []).map((day) => [day.date, day]));
  for (const [date, value] of weighIns) weight.set(date, { ...weight.get(date), date, value });
  const sorted = (map) => [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  const trends = { ...data.trends, steps: sorted(steps), sleep: sorted(sleep) };
  if (weighIns.length) {
    trends.weight = sorted(weight);
    today = { ...today, weightKg: trends.weight.at(-1).value };
  }
  return { ...data, today, trends };
}
