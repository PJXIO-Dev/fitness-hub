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

export function greeting(iso) {
  const m = /T(\d{2}):/.exec(iso || '');
  const h = m ? Number(m[1]) : new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const pct = (value, goal) => (isNum(value) && isNum(goal) && goal > 0 ? (value / goal) * 100 : 0);

export function avg(arr, n = 7) {
  const vals = (arr || []).slice(-n - 1, -1).map((x) => x.value).filter(isNum);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export const sessionVolume = (w) =>
  (w.exercises || []).reduce((t, e) => t + (e.sets || []).reduce((s, x) => s + x.reps * x.weightKg, 0), 0);
