import { isNum, parseDay } from './fitness.js';

const key = 'fitness-hub-next-v1';

export function readChoice() {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function saveChoice(choice) {
  try {
    if (choice) localStorage.setItem(key, JSON.stringify(choice));
    else localStorage.removeItem(key);
  } catch {
    // State in App still works for this session when storage is disabled.
  }
}

function recent(data) {
  return [...(data.workouts || [])].sort((a, b) => b.date.localeCompare(a.date));
}

// Only persist IDs, a revision and a permutation. Keep health data in the feed.
export function revision(data) {
  const latest = recent(data)[0];
  const source = JSON.stringify([latest?.date, latest?.id, data.coach?.nextWorkout]);
  let hash = 0;
  for (const c of source) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0;
  return hash;
}

export function options(data) {
  const plans = [];
  const published = data.coach?.nextWorkout;
  if (published?.title || published?.exercises?.length) {
    plans.push({ ...published, exercises: published.exercises || [], id: 'coach' });
  }
  const seen = new Set();
  for (const w of recent(data)) {
    if (!w.id || !w.exercises?.length || seen.has(w.title)) continue;
    seen.add(w.title);
    const exercises = w.exercises.map(({ name, sets }) => {
      if (!sets?.length) return name;
      const detail = sets.map(({ reps, weightKg }) => [
        isNum(reps) && reps + ' reps', isNum(weightKg) && weightKg + ' kg',
      ].filter(Boolean).join(' × ')).filter(Boolean).join(' · ');
      return name + ': ' + sets.length + ' sets ' + detail;
    });
    plans.push({ title: w.title, id: w.id, date: w.date, exercises });
  }
  return plans;
}

export function canRepeat(data) {
  return data.workouts?.some(w => w.id && w.exercises?.length);
}

// If there is no published plan, offer an unmodified log from a recurring routine.
// Make no assumption about training frequency or missed sessions.
function suggestedRepeat(data, date) {
  if (!date || !data.workouts?.length) return;
  const start = parseDay(date);
  start.setDate(start.getDate() - 28);
  const occurrences = new Map();
  for (const w of data.workouts) {
    if (!w.title || !w.date || w.date > date || parseDay(w.date) < start ||
        !w.exercises?.some(e => e.sets?.length)) continue;
    if (!occurrences.has(w.title)) occurrences.set(w.title, new Set());
    occurrences.get(w.title).add(w.date);
  }
  const repeat = options(data).filter(p => p.date < date && occurrences.get(p.title)?.size >= 2).at(-1);
  if (repeat) return { ...repeat, suggested: true };
}

export function resolvePlan(data, choice, date = data.today?.date) {
  const published = data.coach?.nextWorkout;
  const fallback = published?.title || published?.exercises?.length
    ? { ...published, id: 'coach' } : suggestedRepeat(data, date);
  if (!choice || choice.revision !== revision(data)) return fallback;
  const source = options(data).find(p => p.id === choice.id);
  const order = choice.order;
  if (!source || !Array.isArray(order) || order.length !== source.exercises.length ||
      new Set(order).size !== order.length ||
      !order.every(i => Number.isInteger(i) && i >= 0 && i < order.length)) return fallback;
  return { ...source, order, exercises: order.map(i => source.exercises[i]) };
}
