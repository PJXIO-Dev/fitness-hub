import { fmtDay, isNum, nf, parseDay } from './fitness.js';
import { localDay, mondayOf, parsePlanLine, parsePrescription } from './insights.js';
import { canRepeat, revision } from './plan.js';
import { duration, sleepGoal } from './sleep.js';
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
  const focus = briefing(data, plan, daily.resting && !completed, readings, completed);
  return { readings, progress, completed, focus, inProgress };
}

// Fall back to recorded facts for the previous complete Monday–Sunday week.
export function weeklyRecap(data, date, nights = stageNights(data)) {
  const monday = mondayOf(parseDay(date));
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() - 7 + i);
    return localDay(d);
  });
  const days = dates.map(day => dayReadings(data, day, nights));
  const sessions = (data.workouts || []).filter(w => dates.includes(w.date) && hasWorkoutLog(w));
  const facts = [];
  if (sessions.length) {
    const volume = sessions.every(w => isNum(w.volumeKg))
      ? ' · ' + nf(sessions.reduce((sum, w) => sum + w.volumeKg, 0)) + ' kg lifted' : '';
    facts.push(sessions.length + (sessions.length === 1 ? ' workout' : ' workouts') + volume);
  }
  for (const key of ['steps', 'sleep']) {
    const values = days.map(day => day[key]).filter(isNum);
    if (!values.length) continue;
    const mean = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
    const label = key === 'steps' ? nf(mean) + ' steps per day' : duration(mean) + ' of sleep per night';
    facts.push(label + ' (' + values.length + ' of 7 recorded)');
  }
  if (!facts.length) return '';
  return fmtDay(dates[0]) + ' – ' + fmtDay(dates[6]) + '\n' + facts.join('\n');
}

function focusExercise(data, plan) {
  const lifts = (plan?.exercises || []).map(parsePlanLine);
  if (plan?.date) return lifts[0];
  const focus = data.coach?.todayNote?.match(/(?:priority|focus)[^.]*\b/i)?.[0] || '';
  const words = focus.toLowerCase().match(/[a-z]+/g) || [];
  const matches = words.map(word => word.replace(/s$/, '')).filter(word =>
    word.length >= 3 && !['the', 'and', 'for', 'your', 'with', 'over', 'priority', 'focus'].includes(word));
  return lifts.find(lift => lift.name.toLowerCase().split(/\W+/).some(w => matches.includes(w))) || lifts[0];
}

export function briefing(data, plan, resting, readings = {}, completed = false) {
  const goal = duration(sleepGoal(data));
  if (resting || completed || !plan) {
    const { sleep, macros, steps, stepsGoal } = readings;
    const protein = data.targets?.proteinG - macros?.proteinG;
    const gap = sleepGoal(data) - sleep;
    if (resting && gap > 0) return {
      title: 'Make time for sleep',
      caption: plan?.title ? 'Up next · ' + plan.title : 'Rest day',
      detail: 'You slept ' + duration(sleep) + '. Your goal tonight is ' + goal + '.',
      page: 'sleep',
    };
    if (protein > 0 && isNum(macros?.proteinG) && !readings.partial?.includes('proteinG')) return {
      title: nf(protein, 1) + ' g of protein left',
      caption: resting && plan?.title ? 'Up next · ' + plan.title : 'Nutrition',
      tip: 'You’ve logged ' + nf(macros.proteinG, 1) + ' g of your ' + nf(data.targets.proteinG) + ' g target.',
      detail: 'You’ve logged ' + nf(macros.proteinG, 1) + ' g of your ' + nf(data.targets.proteinG) + ' g target. Check your remaining macros before your next meal.',
      page: 'nutrition',
    };
    if (isNum(steps) && stepsGoal > steps) return {
      title: nf(stepsGoal - steps) + ' steps to go',
      caption: resting && plan?.title ? 'Up next · ' + plan.title : 'Movement',
      detail: 'You’ve walked ' + nf(steps) + ' steps today. A short walk would bring you closer to ' + nf(stepsGoal) + '.',
      page: 'steps',
    };
    if (resting || completed) return {
      title: resting ? 'Rest day' : 'Training complete',
      detail: 'Plan for ' + goal + ' of sleep tonight.',
      caption: resting && plan?.title ? 'Up next · ' + plan.title : 'Recovery',
      page: 'sleep',
    };
  }
  const lift = focusExercise(data, plan);
  if (!lift) {
    return {
      title: plan?.title || 'Plan your next session',
      caption: 'Training',
      detail: plan ? 'Review your plan before training.' : canRepeat(data)
        ? 'Choose a session from your training log to repeat.' : 'Log a workout in Hevy to start getting exercise suggestions.',
      page: plan ? 'next' : canRepeat(data) ? 'choose' : 'training',
    };
  }
  const { sets, reps, kg } = parsePrescription(lift.prescription);
  const target = [sets && sets + ' sets', reps && reps + ' reps', isNum(kg) && nf(kg, 1) + ' kg'].filter(Boolean);
  if (plan.date) return {
    title: lift.name,
    caption: 'Repeat · ' + fmtDay(plan.date),
    tip: plan.suggested ? 'Try a familiar routine using your logged sets as a guide.' : undefined,
    detail: plan.suggested
      ? 'No new plan yet. This routine appears at least twice in your last four weeks of training.'
      : 'Use your logged sets as a reference and record any changes in Hevy.',
  };
  const previous = [...(data.workouts || [])].sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(w => w.exercises || []).find(e => e.name === lift.name);
  const history = previous?.sets?.filter(s => isNum(kg) && s.weightKg === kg && isNum(s.reps)) || [];
  let tip = 'Record each working set in Hevy.';
  let context = '';
  if (history.length && reps) {
    const best = Math.max(...history.map(s => s.reps));
    const [minimum, ceiling = minimum] = reps.split('–').map(Number);
    context = 'Last time your best set at ' + nf(kg, 1) + ' kg was ' + best + ' reps. ';
    tip = best >= minimum && best < ceiling
      ? 'Aim for ' + (best + 1) + ' reps at ' + nf(kg, 1) + ' kg on one set today.'
      : 'Keep your sets within the planned rep range.';
  }
  return { title: lift.name, caption: target.join(' · ') || lift.prescription || plan.title, tip, detail: context + tip };
}
