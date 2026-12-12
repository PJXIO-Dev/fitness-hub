import { fmtDay, isNum, nf } from './fitness.js';
import { parsePlanLine, parsePrescription } from './insights.js';
import { revision } from './plan.js';
import { duration, sleepGoal, sleepReport } from './sleep.js';

// Use local midnight even if the last published workout was on a previous day.
export function dailyState(previous, now = new Date()) {
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
  if (previous?.date === date && Array.isArray(previous.checks) && typeof previous.resting === 'boolean') {
    return previous;
  }
  return { date, resting: false, checks: [] };
}

export function checkProgress(data, plan, daily) {
  const training = daily.resting ? 'rest' : plan && 'train-' + revision(data) + '-' + plan.id;
  const fuel = isNum(data.targets?.kcal) || isNum(data.targets?.proteinG);
  const ids = [training, fuel && 'fuel', 'sleep'].filter(Boolean);
  return { training, total: ids.length, done: ids.filter(id => daily.checks.includes(id)).length };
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

export function briefing(data, plan, resting) {
  const goal = duration(sleepGoal(data));
  if (resting) {
    const report = sleepReport(data, 7);
    const average = report?.average;
    const trend = average ? 'Your recent sleep average is ' + duration(average) + '. ' : '';
    return {
      title: 'Take the day off',
      detail: trend + 'Plan for ' + goal + ' of sleep tonight.',
      caption: plan?.title ? 'Up next · ' + plan.title : 'Recovery day',
    };
  }
  const lift = focusExercise(data, plan);
  if (!lift) return {
    title: plan?.title || 'Plan your next session',
    caption: 'Training',
    detail: 'Review your recent training before picking your next workout.',
  };
  const { sets, reps, kg } = parsePrescription(lift.prescription);
  const target = [sets && sets + ' sets', reps && reps + ' reps', isNum(kg) && nf(kg, 1) + ' kg'].filter(Boolean);
  if (plan.date) return {
    title: lift.name,
    caption: 'Repeat · ' + fmtDay(plan.date),
    detail: 'Use your logged sets as a reference and record any changes in Hevy.',
  };
  const previous = [...(data.workouts || [])].sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(w => w.exercises || []).find(e => e.name === lift.name);
  const history = previous?.sets?.filter(s => isNum(kg) && s.weightKg === kg && isNum(s.reps)) || [];
  let detail = 'Record each working set in Hevy so you can compare it with your next session.';
  if (history.length && reps) {
    const best = Math.max(...history.map(s => s.reps));
    const [minimum, ceiling = minimum] = reps.split('–').map(Number);
    detail = 'Last time your best set at ' + nf(kg, 1) + ' kg was ' + best + ' reps. ' +
      (best >= minimum && best < ceiling
        ? 'Aim for ' + (best + 1) + ' reps on one set today.'
        : 'Keep your sets within the planned rep range.');
  }
  return { title: lift.name, caption: target.join(' · ') || lift.prescription || plan.title, detail };
}
