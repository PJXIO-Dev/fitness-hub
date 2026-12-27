import { isNum, parseDay } from './fitness.js';

/** Muscle groups used by the body map, in display order. */
export const MUSCLES = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'core', label: 'Core' },
  { id: 'legs', label: 'Legs' },
  { id: 'calves', label: 'Calves' },
];

// Order matters: the first rule that matches an exercise name wins.
const RULES = [
  ['calves', /calf|calves|calvs/i],
  ['legs', /leg press|leg extension|leg curl|squat|lunge|quad|hamstring|hip (?:thrust|abduct|adduct)|glute|deadlift|\bleg\b/i],
  ['shoulders', /shoulder|lateral raise|upright row|overhead press|face pull|rear delt|shrug|arnold/i],
  ['chest', /bench|chest|fly|pec|push[- ]?up|\bdip\b|incline|decline/i],
  ['arms', /\bcurl|skull ?crusher/i], // before back: "Behind the Back Curl"
  ['back', /row|pulldown|pull[- ]?up|pullover|\blat\b|\bback\b/i],
  ['arms', /curl|tricep|bicep|extension|kickback|pushdown/i],
  ['core', /\babs?\b|plank|crunch|core|sit[- ]?up|leg raise/i],
];

export function muscleOf(name = '') {
  for (const [group, re] of RULES) if (re.test(name)) return group;
  return null;
}

export const setsOf = (exercise) => (exercise?.sets || []).length;

/** Muscle groups trained in one workout, most worked first. */
export function workoutGroups(workout) {
  const counts = {};
  for (const ex of workout.exercises || []) {
    const group = muscleOf(ex.name) || muscleOf(workout.title);
    if (group) counts[group] = (counts[group] || 0) + setsOf(ex);
  }
  if (!Object.keys(counts).length) {
    const group = muscleOf(workout.title);
    if (group) counts[group] = 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, sets]) => ({ id, sets, label: MUSCLES.find((m) => m.id === id)?.label ?? id }));
}

/** Working sets per muscle group across a list of workouts. */
export function muscleSets(workouts = []) {
  const totals = {};
  for (const w of workouts) {
    for (const g of workoutGroups(w)) totals[g.id] = (totals[g.id] || 0) + g.sets;
  }
  return totals;
}

export const localDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function mondayOf(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/**
 * Sessions per week from the first logged session to the current week.
 * Returns [{ week: 'YYYY-MM-DD', count, isCurrent }], at most `maxWeeks` columns.
 */
export function weeklySessions(workouts = [], todayIso, maxWeeks = 12) {
  const dates = workouts.map((w) => w.date).filter(Boolean).sort();
  if (!dates.length) return [];
  const end = mondayOf(todayIso ? parseDay(todayIso) : new Date());
  const start = mondayOf(parseDay(dates[0]));
  const counts = {};
  for (const w of workouts) {
    if (!w.date) continue;
    const key = localDay(mondayOf(parseDay(w.date)));
    counts[key] = (counts[key] || 0) + 1;
  }
  const weeks = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 7)) {
    const key = localDay(d);
    weeks.push({ week: key, count: counts[key] || 0, isCurrent: key === localDay(end) });
  }
  return weeks.slice(-maxWeeks);
}

export function trainingSummary(workouts = []) {
  const total = workouts.length;
  const volumeKg = workouts.reduce((t, w) => t + (isNum(w.volumeKg) ? w.volumeKg : 0), 0);
  const minutes = workouts.reduce((t, w) => t + (isNum(w.durationMin) ? w.durationMin : 0), 0);
  const sets = workouts.reduce((t, w) => t + (w.exercises || []).reduce((s, e) => s + setsOf(e), 0), 0);
  return {
    sessions: total,
    volumeKg,
    minutes,
    sets,
    avgMinutes: total ? Math.round(minutes / total) : 0,
    avgVolumeKg: total ? Math.round(volumeKg / total) : 0,
  };
}

export const fmtDuration = (min) => {
  if (!isNum(min)) return '';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m ? `${m}m` : ''}`.trim() : `${m} min`;
};

const PRESCRIPTION = /^(\d+)\s+(?:working\s+)?sets?(?:\s+of\s+(\d+(?:\s*[-\u2013]\s*\d+)?)\s+reps?)?(?:\s+(?:at|@)\s+([\d.]+)\s*kg)?\s*(.*)$/i;

/**
 * "3 working sets of 5-9 reps at 61 kg" -> { sets: 3, reps: '5\u20139', kg: 61, rest: '', parsed: true }
 * Anything that does not match is returned as { rest: text, parsed: false }.
 */
export function parsePrescription(text = '') {
  const m = PRESCRIPTION.exec(text.trim());
  if (!m) return { sets: null, reps: null, kg: null, rest: text.trim(), parsed: false };
  return {
    sets: Number(m[1]),
    reps: m[2] ? m[2].replace(/\s*[-\u2013]\s*/, '\u2013') : null,
    kg: m[3] ? Number(m[3]) : null,
    rest: m[4] || '',
    parsed: true,
  };
}

/** "Lat Pulldown (Cable): 3 working sets of 5-9 reps at 61 kg" -> { name, prescription } */
export function parsePlanLine(line = '') {
  const idx = line.indexOf(':');
  if (idx === -1) return { name: line.trim(), prescription: '' };
  return { name: line.slice(0, idx).trim(), prescription: line.slice(idx + 1).trim() };
}
