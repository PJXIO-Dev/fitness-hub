import { isNum, parseDay } from './fitness.js';

export const stages = [
  { id: 'awake', label: 'Awake', color: '#ff7868' },
  { id: 'rem', label: 'REM', color: '#35c8db' },
  { id: 'core', label: 'Core', color: '#3585f9' },
  { id: 'deep', label: 'Deep', color: '#6461db' },
  { id: 'unspecified', label: 'Unspecified', color: '#9da7b4' },
];

export const stageCards = ['core', 'deep', 'rem', 'awake', 'unspecified'].map(id => stages.find(s => s.id === id));

export const validDate = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = parseDay(date);
  return d.getDate() === Number(date.slice(-2));
};

export function summary(input) {
  if (!input || typeof input !== 'object') return null;
  const values = {};
  for (const { id } of stages) {
    const key = id === 'rem' ? 'REM' : id[0].toUpperCase() + id.slice(1);
    const n = input[id] ?? input[id + 'Min'] ?? input[id + 'Minutes'] ??
      input['sleep' + key + 'Minutes'] ?? input['sleep' + key + 'Min'] ??
      (id === 'rem' ? input.sleepRemMin ?? input.sleepRemMinutes : null);
    if (n == null || n === '') continue;
    if (!isNum(n) || n < 0 || n > 1440) return null;
    values[id] = Math.round(n);
  }
  const asleep = (values.rem || 0) + (values.core || 0) + (values.deep || 0) + (values.unspecified || 0);
  if (!asleep || asleep + (values.awake || 0) > 1440 || !(values.rem || values.core || values.deep)) return null;
  return { ...values, asleep };
}

// Published sleep.json nights. Invalid or missing files become an empty map.
export function sleepFileNights(payload) {
  const list = Array.isArray(payload?.nights) ? payload.nights : Array.isArray(payload) ? payload : [];
  const nights = {};
  for (const night of list) {
    if (night && validDate(night.date)) nights[night.date] = night;
  }
  return nights;
}

// A total-only feed stays intact. Never generate stages from a sleep duration.
// Published nights are the primary source. Saved browser entries override them
// and fill dates the file does not cover.
export function stageNights(data, saved = {}, published = {}) {
  const nights = {};
  function add(date, input, local = false) {
    const values = summary(input);
    if (!validDate(date) || !values) return;
    // Individual stages are rounded independently in the Health export.
    if (isNum(input.asleepMinutes) && input.asleepMinutes > 0 &&
        input.asleepMinutes <= 1440 && Math.abs(input.asleepMinutes - values.asleep) <= 1) {
      values.asleep = Math.round(input.asleepMinutes);
    }
    const timeline = Array.isArray(input.timeline) ? input.timeline.filter(t => Array.isArray(t) &&
      stages.some(s => s.id === t[0]) && isNum(t[1]) && isNum(t[2]) && t[2] > t[1]) : [];
    nights[date] = { ...values, local, timeline };
  }
  for (const day of data.trends?.sleep || []) add(day.date, day.stages ?? day.sleepStages ?? day);
  const history = data.trends?.sleepStages;
  if (Array.isArray(history)) {
    for (const day of history) if (day) add(day.date, day.stages ?? day);
  } else if (history && typeof history === 'object') {
    for (const [date, values] of Object.entries(history)) add(date, values);
  }
  add(data.today?.date, data.today?.sleepStages ?? data.today);
  for (const [date, value] of Object.entries(published)) add(date, value, false);
  for (const [date, value] of Object.entries(saved)) add(date, value, true);
  return nights;
}

export function parseMinutes(value) {
  const s = value.trim();
  if (/^\d{1,4}$/.test(s)) return Number(s);
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

const key = 'fitness-hub-apple-sleep-v1';
export function readStages() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  } catch {
    // Storage may be disabled.
  }
  return {};
}

export function saveStages(nights) {
  if (Object.keys(nights).length) localStorage.setItem(key, JSON.stringify(nights));
  else localStorage.removeItem(key);
}
