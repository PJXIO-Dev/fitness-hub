// Turns Hevy workouts into the workout parts of public/fitness.json.
// Rules: SYNC.md. The command that calls Hevy and writes the file is sync-hevy.js.
import { isDeepStrictEqual } from 'node:util';
import { isNum } from '../src/lib/fitness.js';

export const API = 'https://api.hevyapp.com/v1/workouts';
const MAX_DAYS = 84; // the training page charts at most 12 weeks
const MAX_WEEKS = 12;
const MAX_REMOVED = 2; // more than this missing from Hevy looks like a bad response

const round = (n, digits = 0) => Number(n.toFixed(digits));
const isWorking = (set) => set.type !== 'warmup';
const addDays = (iso, days) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
const monday = (iso) => addDays(iso, -((new Date(iso).getUTCDay() + 6) % 7));

/** Calendar date of an instant in the athlete's time zone, not the server's. */
export const dayIn = (instant, timeZone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(instant));

function stampIn(now, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const offset = parts.timeZoneName.replace('GMT', '') || '+00:00';
  return `${dayIn(now, timeZone)}T${parts.hour}:${parts.minute}:${parts.second}${offset}`;
}

export async function fetchWorkouts(apiKey, fetcher = fetch) {
  const all = new Map();
  for (let page = 1, pages = 1; page <= pages; page++) {
    const res = await fetcher(`${API}?page=${page}&pageSize=10`, {
      headers: { 'api-key': apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const hint = res.status === 401 || res.status === 403 ? ' Check the HEVY_API_KEY secret.' : '';
      throw new Error(`Hevy answered HTTP ${res.status} on page ${page}.${hint}`);
    }
    const body = await res.json();
    if (!Array.isArray(body.workouts) || !isNum(body.page_count)) {
      throw new Error(`Hevy sent an unexpected response on page ${page}.`);
    }
    pages = body.page_count;
    for (const w of body.workouts) all.set(w.id, w);
  }
  return [...all.values()];
}

export function toWorkout(w, timeZone) {
  const exercises = (w.exercises || []).map((e) => ({
    name: e.title,
    sets: (e.sets || []).map((s) => ({
      ...(s.type && s.type !== 'normal' && { type: s.type }),
      ...(isNum(s.reps) && { reps: s.reps }),
      ...(isNum(s.weight_kg) && { weightKg: round(s.weight_kg, 2) }),
      ...(isNum(s.duration_seconds) && { durationSeconds: s.duration_seconds }),
      ...(isNum(s.distance_meters) && { distanceMeters: s.distance_meters }),
    })),
  }));
  const volume = exercises.flatMap((e) => e.sets).filter(isWorking)
    .reduce((sum, s) => sum + (s.reps || 0) * (s.weightKg || 0), 0);
  return {
    id: w.id,
    date: dayIn(w.start_time, timeZone),
    title: w.title,
    durationMin: round((Date.parse(w.end_time) - Date.parse(w.start_time)) / 60_000, 1),
    exercises,
    volumeKg: round(volume),
  };
}

/**
 * Best working set per exercise: heaviest weight, then most reps. A tie keeps the first date.
 * `previous` is the best it beat, or null when it dates from the exercise's first session.
 */
export function bestSets(oldestFirst) {
  const best = new Map();
  for (const w of oldestFirst) {
    const session = new Map();
    for (const e of w.exercises) {
      for (const s of e.sets.filter(isWorking)) {
        if (!(s.weightKg > 0 && s.reps > 0)) continue;
        const top = session.get(e.name);
        if (!top || s.weightKg > top.weightKg || (s.weightKg === top.weightKg && s.reps > top.reps)) {
          session.set(e.name, { weightKg: s.weightKg, reps: s.reps });
        }
      }
    }
    for (const [exercise, top] of session) {
      const old = best.get(exercise);
      if (!old || top.weightKg > old.weightKg || (top.weightKg === old.weightKg && top.reps > old.reps)) {
        const previous = old ? { weightKg: old.weightKg, reps: old.reps } : null;
        best.set(exercise, { exercise, ...top, date: w.date, previous });
      }
    }
  }
  return best;
}

/** Listed records are refreshed; an exercise joins the list when a published workout beats its old best. */
export function mergePrs(listed = [], best, since) {
  const names = new Set(listed.map((p) => p.exercise));
  return [
    ...listed.map((p) => best.get(p.exercise) ?? p),
    ...[...best.values()].filter((p) => !names.has(p.exercise) && p.previous && p.date >= since),
  ];
}

function planLine({ name, sets }) {
  const working = sets.filter(isWorking);
  const kg = Math.max(0, ...working.map((s) => s.weightKg || 0));
  const reps = working.filter((s) => (s.weightKg || 0) === kg && isNum(s.reps)).map((s) => s.reps);
  const [low, high] = [Math.min(...reps), Math.max(...reps)];
  return `${name}: ${working.length} working sets` +
    (reps.length ? ` of ${low === high ? low : `${low}-${high}`} reps` : '') +
    (kg ? ` at ${kg} kg` : '');
}

/** The coach's pick from coach.json, until it is logged or two weeks old. */
function picked(workouts, pick, today) {
  if (!pick?.title || !/^\d{4}-\d{2}-\d{2}$/.test(pick.since) || today > addDays(pick.since, 14)) return undefined;
  if (workouts.some((w) => w.title === pick.title && w.date >= pick.since)) return undefined;
  return workouts.find((w) => w.title === pick.title);
}

/** The coach's pick, or else the routine that has waited longest, excluding the one just logged. Expects newest first. */
export function nextWorkout(workouts, pick, today) {
  const routines = new Map();
  for (const w of workouts) {
    const seen = routines.get(w.title);
    if (seen) seen.count++;
    else routines.set(w.title, { last: w, count: 1 });
  }
  routines.delete(workouts[0]?.title);
  const [longest] = [...routines.values()].sort((a, b) =>
    a.last.date.localeCompare(b.last.date) || a.count - b.count || a.last.title.localeCompare(b.last.title));
  const next = picked(workouts, pick, today) ?? longest?.last;
  return next && {
    title: next.title,
    exercises: next.exercises.filter((e) => e.sets.some(isWorking)).map(planLine),
  };
}

function weeklyVolume(listed = [], workouts, today) {
  const first = listed[0]?.week ?? monday(addDays(today, -7 * (MAX_WEEKS - 1)));
  const weeks = new Map();
  for (const w of workouts) {
    const week = monday(w.date);
    if (week >= first) weeks.set(week, (weeks.get(week) || 0) + w.volumeKg);
  }
  return [...weeks].sort(([a], [b]) => a.localeCompare(b)).slice(-MAX_WEEKS)
    .map(([week, volumeKg]) => ({ week, volumeKg }));
}

function sessionNote(w, prs, targets) {
  const records = prs.filter((p) => p.date === w.date && w.exercises.some((e) => e.name === p.exercise))
    .map((p) => `${p.exercise} (${p.weightKg} kg x ${p.reps})`);
  const n = (value) => value.toLocaleString('en-US');
  return `Last session: ${w.title} on ${w.date}, ${n(w.durationMin)} min, ${n(w.volumeKg)} kg volume` +
    `${records.length ? `, with PRs on ${records.join(', ')}` : ''}.` +
    (isNum(targets?.kcal) && isNum(targets?.proteinG)
      ? ` Daily targets: ${n(targets.kcal)} kcal and ${n(targets.proteinG)} g protein.` : '');
}

/** Returns the updated document, or the same object when Hevy has nothing new. */
export function applyHevy(data, raw, { timeZone, now = new Date(), pick }) {
  if (!raw.length) throw new Error('Hevy returned no workouts. Nothing was changed.');
  const all = [...raw].sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time))
    .map((w) => toWorkout(w, timeZone));
  const today = dayIn(now, timeZone);
  const old = data.workouts || [];
  const floor = addDays(today, -MAX_DAYS);
  const oldest = old.map((w) => w.date).sort()[0] ?? floor;
  const since = oldest > floor ? oldest : floor;
  const workouts = all.filter((w) => w.date >= since);

  const ids = new Set(workouts.map((w) => w.id));
  const removed = old.filter((w) => w.date >= since && !ids.has(w.id));
  if (removed.length > MAX_REMOVED) {
    throw new Error(`${removed.length} published workouts are missing from Hevy. Nothing was changed.`);
  }

  const prs = mergePrs(data.prs, bestSets([...all].reverse()), since);
  const next = {
    ...data, workouts, prs,
    trends: { ...data.trends, weeklyVolume: weeklyVolume(data.trends?.weeklyVolume, all, today) },
  };
  const newest = workouts[0];
  if (newest && newest.id !== old[0]?.id) {
    next.coach = {
      ...data.coach,
      todayNote: sessionNote(newest, prs, data.targets),
      nextWorkout: nextWorkout(workouts, pick, today) ?? data.coach?.nextWorkout,
    };
  } else if (picked(workouts, pick, today) && pick.title !== data.coach?.nextWorkout?.title) {
    next.coach = { ...data.coach, nextWorkout: nextWorkout(workouts, pick, today) };
  }
  if (isDeepStrictEqual(next, data)) return data;
  return { ...next, lastUpdated: stampIn(now, timeZone) };
}
