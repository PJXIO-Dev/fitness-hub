import { isNum } from './fitness.js';
import { localDay } from './insights.js';
import { revision } from './plan.js';
import { stageNights } from './stages.js';
import { nutritionForDay } from './nutrition.js';
export { nutritionForDay };

const nutrients = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const positive = n => isNum(n) && n > 0;

function hasWorkoutLog(workout) {
  return positive(workout.durationMin) || positive(workout.volumeKg) ||
    workout.exercises?.some(e => e.sets?.some(s =>
      positive(s.reps) || positive(s.durationSeconds) || positive(s.distanceMeters)));
}

// Use local midnight even if the last published workout was on a previous day.
export function dailyState(previous, now = new Date()) {
  const date = localDay(now);
  const legacyDate = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
  if ((previous?.date === date || previous?.date === legacyDate) && Array.isArray(previous.checks) &&
      (!previous.unchecked || Array.isArray(previous.unchecked)) && typeof previous.resting === 'boolean') {
    return previous.date === date ? previous : { ...previous, date };
  }
  return { date, resting: false, checks: [] };
}

export function dayReadings(data, date, nights = stageNights(data)) {
  const current = (data.today?.date || data.lastUpdated?.slice(0, 10)) === date;
  const today = current ? data.today || {} : {};
  const reading = (key, valid) => data.trends?.[key]?.find(d => d.date === date && valid(d.value))?.value;
  const validSteps = n => isNum(n) && n >= 0;
  const validHours = n => isNum(n) && n > 0 && n <= 24;
  const hours = validHours(today.sleepHours) ? today.sleepHours : reading('sleep', validHours);
  const workouts = (data.workouts || []).filter(w => w.date === date && hasWorkoutLog(w));
  return {
    ...nutritionForDay(data, date), workouts, workout: workouts[0],
    steps: validSteps(today.steps) ? today.steps : reading('steps', validSteps),
    stepsGoal: data.today?.stepsGoal ?? data.targets?.steps,
    activeKcal: today.activeKcal,
    sleep: hours ? Math.round(hours * 60) : nights[date]?.asleep,
  };
}

export function trainingKey(data, plan) {
  return 'train-' + revision(data) + '-' + (plan?.id || 'logged');
}

// Automatic checks are derived on refresh. Only the user's overrides are persisted.
export function checkProgress(data, plan, daily, readings = dayReadings(data, daily.date)) {
  const { workout, meals, macros, sleep, steps, stepsGoal } = readings;
  const logged = !!workout || !!daily.finished;
  const training = (logged || (!daily.resting && plan)) && trainingKey(data, plan);
  const mealLogged = meals.length > 0 || nutrients.some(k => positive(macros[k]));
  const tasks = [
    training && { id: training, kind: 'training', auto: logged },
    (mealLogged || isNum(data.targets?.kcal) || isNum(data.targets?.proteinG)) &&
      { id: 'fuel', kind: 'fuel', auto: mealLogged },
    positive(stepsGoal) && { id: 'steps', kind: 'steps', auto: steps >= stepsGoal },
    { id: 'sleep', kind: 'sleep', auto: sleep > 0 },
  ].filter(Boolean).map(task => ({
    ...task,
    checked: daily.checks.includes(task.id) || (task.auto && !daily.unchecked?.includes(task.id)),
  }));
  return { training, tasks, total: tasks.length, done: tasks.filter(t => t.checked).length };
}

export function toggleTask(day, { id, checked, auto }) {
  const checks = day.checks.filter(key => key !== id);
  const unchecked = (day.unchecked || []).filter(key => key !== id);
  if (checked && auto) unchecked.push(id);
  if (!checked && !auto) checks.push(id);
  return { ...day, checks, unchecked };
}

export function dailySummary(data, plan, daily, nights) {
  const readings = dayReadings(data, daily.date, nights);
  const progress = checkProgress(data, plan, daily, readings);
  const completed = !!readings.workout || !!daily.finished || progress.tasks.some(t => t.kind === 'training' && t.checked);
  const inProgress = !!progress.training && !completed && daily.checks.includes(progress.training + ':active');
  return { readings, progress, completed, inProgress };
}
