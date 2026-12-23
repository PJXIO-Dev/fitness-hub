export async function loadFitness(signal) {
  const res = await fetch(`${import.meta.env.BASE_URL}fitness.json`, {
    cache: 'no-store',
    signal,
  });
  if (!res.ok) throw new Error(`Failed to load fitness.json (${res.status})`);
  return res.json();
}

export const hasItems = (a) => Array.isArray(a) && a.length > 0;
export const hasObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length > 0;
export const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export const nf = (n, digits = 0) =>
  isNum(n) ? n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 }) : '–';

// 'YYYY-MM-DD' -> local Date (avoids UTC shift)
export const parseDay = (iso) => new Date(`${iso}T00:00:00`);

export const fmtDay = (iso, opts = { month: 'short', day: 'numeric' }) =>
  iso ? parseDay(iso).toLocaleDateString('en-US', opts) : '';

export const fmtLongDay = (iso) =>
  fmtDay(iso, { weekday: 'long', month: 'long', day: 'numeric' });

export function fmtUpdated(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// One clock everywhere: '10:19 PM'
export const fmtClock = (time) =>
  new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/, ' ');

// Meal times are stored as 'HH:MM'; anything else is shown as written.
export function fmtTime(time) {
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time ?? '')) return time ?? '';
  const [hour, minute] = time.split(':').map(Number);
  return fmtClock(new Date(2000, 0, 1, hour, minute));
}

export const pct = (value, goal) => (isNum(value) && isNum(goal) && goal > 0 ? (value / goal) * 100 : 0);

export function avg(arr, n = 7) {
  const vals = (arr || []).slice(-n - 1, -1).map((x) => x.value).filter(isNum);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export const sessionVolume = (w) =>
  (w.exercises || []).reduce((t, e) => t + (e.sets || []).reduce((s, x) => s + x.reps * x.weightKg, 0), 0);
