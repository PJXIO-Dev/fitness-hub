import { isNum, parseDay } from './fitness.js';

const valid = n => isNum(n) && n > 0 && n <= 24;
export const sleepGoal = data => Math.round((valid(data.targets?.sleepHours) ? data.targets.sleepHours : 8) * 60);

// Match on wake date so a delayed sleep export can't overwrite another day's total.
// Keep the exact Health total even if that night has no detailed stage readings.
export function withPublishedSleep(data, published, saved = {}) {
  if (!data) return data;
  const totals = Object.values(published).filter(n =>
    isNum(n.asleepMinutes) && n.asleepMinutes > 0 && n.asleepMinutes <= 1440);
  for (const [date, n] of Object.entries(saved)) {
    if (n?.shortcut && valid(n.asleep / 60)) totals.push({ date, asleepMinutes: n.asleep });
  }
  if (!totals.length) return data;
  const sleep = new Map((data.trends?.sleep ?? []).map(day => [day.date, day]));
  let today = data.today;
  for (const { date, asleepMinutes } of totals) {
    const value = asleepMinutes / 60;
    sleep.set(date, { ...sleep.get(date), date, value });
    if (today?.date === date) today = { ...today, sleepHours: value };
  }
  return { ...data, today, trends: { ...data.trends,
    sleep: [...sleep.values()].sort((a, b) => a.date.localeCompare(b.date)),
  } };
}

export function duration(minutes) {
  if (minutes == null) return '–';
  return [minutes >= 60 && Math.floor(minutes / 60) + 'h', (minutes % 60 || !minutes) && minutes % 60 + 'm']
    .filter(Boolean).join(' ');
}

export function sleepReport(data, count, nights = {}) {
  const entries = new Map();
  for (const { date, value } of data.trends?.sleep || []) {
    if (date && valid(value)) entries.set(date, value);
  }
  if (data.today?.date && valid(data.today.sleepHours)) entries.set(data.today.date, data.today.sleepHours);
  // Published totals may also include periods without stage records.
  for (const [date, night] of Object.entries(nights)) {
    if (!entries.has(date)) entries.set(date, night.asleep / 60);
  }
  const date = [...entries.keys(), data.today?.date].filter(Boolean).sort().at(-1);
  if (!date) return null;
  const goal = sleepGoal(data);
  const end = parseDay(date);
  const days = Array.from({ length: count }, (_, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() + i + 1 - count);
    const iso = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-');
    const hours = entries.get(iso);
    return { date: iso, minutes: hours ? Math.round(hours * 60) : null };
  });
  const logged = days.filter(d => d.minutes != null);
  const average = logged.length ? Math.round(logged.reduce((s, d) => s + d.minutes, 0) / logged.length) : null;
  const met = logged.filter(d => d.minutes >= goal).length;
  return { days, logged, average, met, goal, latest: days.at(-1) };
}
