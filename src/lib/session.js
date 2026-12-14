import { parsePlanLine, parsePrescription } from './insights.js';
import { trainingKey } from './daily.js';

// Keep progress on the original exercise, even when the display order changes.
// Only session keys go to browser storage. Targets and logged lifts stay in the feed.
export function workoutSession(data, plan, daily) {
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
  const finished = checked.has(key);
  return {
    key, activeKey, exercises, finished,
    active: !daily.resting && !finished && checked.has(activeKey),
    totalSets: exercises.every(e => e.count) ? steps.length : null,
    checkedSets: steps.filter(s => s.checked).length,
    checkedExercises: exercises.filter(e => e.done).length,
  };
}
