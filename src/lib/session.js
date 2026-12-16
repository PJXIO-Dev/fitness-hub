import { muscleOf, parsePlanLine, parsePrescription } from './insights.js';
import { trainingKey, dayReadings } from './daily.js';

// Keep progress on the original exercise, even when the display order changes.
// Workout prescriptions and actual loads stay in the feed.
export function workoutSession(data, plan, daily, logged = dayReadings(data, daily.date).workout) {
  const key = trainingKey(data, plan);
  const activeKey = key + ':active';
  const checked = new Set(daily.checks);
  const exercises = (plan?.exercises || []).map((line, index) => {
    const { name, prescription } = parsePlanLine(line);
    const rx = parsePrescription(prescription);
    const original = plan.order?.[index] ?? index;
    const id = key + ':' + original;
    const count = Number.isInteger(rx.sets) && rx.sets > 0 && rx.sets <= 100 ? rx.sets : null;
    // Unstructured exercises have a single completion control, with no invented set target.
    const steps = Array.from({ length: count ?? 1 }, (_, n) => {
      const stepId = id + ':' + n;
      return { id: stepId, checked: checked.has(stepId) };
    });
    return { id, name, rx, prescription, count, steps, done: steps.every(s => s.checked) };
  });
  const steps = exercises.flatMap(e => e.steps);
  const finished = !!daily.finished || checked.has(key) || !!logged;
  return {
    key, activeKey, exercises, finished,
    active: !daily.resting && !finished && checked.has(activeKey),
    totalSets: exercises.every(e => e.count) ? steps.length : null,
    checkedSets: steps.filter(s => s.checked).length,
    checkedExercises: exercises.filter(e => e.done).length,
  };
}

// Pick the session card photo from the workout name.
export function sessionPhoto(title = '') {
  const name = String(title).toLowerCase();
  if (/push|chest/.test(name)) return 'chest';
  if (/pull|back/.test(name)) return 'back';
  if (/leg|quad|calv|glute|hamstring/.test(name)) return 'legs';
  if (/shoulder|delt/.test(name)) return 'shoulders';
  return 'back';
}

// Measure only active time. Never calculate a lifted load from a prescription.
export function sessionTimer(timer, key, running, now = Date.now()) {
  const previous = timer?.key === key ? timer : null;
  const elapsed = (previous?.elapsed || 0) + (previous?.since ? Math.max(0, now - previous.since) : 0);
  return { key, elapsed, since: running ? now : null };
}

export function finishedSession(day, session, plan, now = Date.now()) {
  const timer = sessionTimer(day.timer, session.activeKey, false, now);
  const groups = {};
  let sets = 0;
  for (const ex of session.exercises) {
    const count = ex.steps.filter(step => step.checked).length;
    if (!ex.count || !count) continue;
    sets += count;
    const group = muscleOf(ex.name);
    if (group) groups[group] = (groups[group] || 0) + count;
  }
  return { ...day, timer, finished: { title: plan.title, groups, sets, durationMin: timer.elapsed / 60000 },
    checks: [...day.checks.filter(k => k !== session.activeKey), session.key] };
}
