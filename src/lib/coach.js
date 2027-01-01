// Advice worked out in the browser from logged sets, meals, sleep and weigh-ins.
// Every line rests on numbers the person recorded; with too few readings it says so or stays quiet.
import { METRICS, activeWeek, careFor, progressText, reached } from './coachNotes.js';
import { dailySummary, dayReadings } from './daily.js';
import { fmtDay, isNum, nf, parseDay } from './fitness.js';
import { recentFoods } from './foodBook.js';
import { MUSCLES, muscleOf, parsePlanLine, workoutGroups } from './insights.js';
import { loggedDay, nutritionEntries, offsetDay } from './nutrition.js';
import { duration, sleepGoal } from './sleep.js';

const REP_CEILING = 12; // once the sets get here, the weight goes up
const EVERY_SET = 10; // the reps every set should reach first
const STUCK_AFTER = 3; // sessions without beating an earlier best
const WEEKLY_SETS = 10; // working sets a muscle should get each week
const OFF_TARGET = 0.08; // how far average calories may sit from the goal

const daysBetween = (from, to) => Math.round((parseDay(to) - parseDay(from)) / 864e5);
const daysBefore = (date, count) => Array.from({ length: count }, (_, i) => offsetDay(date, -1 - i));
const mean = values => values.reduce((sum, n) => sum + n, 0) / values.length;
const roundTo = (n, step) => Math.round(n / step) * step;
const kgText = kg => nf(kg, 2) + ' kg';
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const newestFirst = (data, until) => (data.workouts || []).filter(w => w.date && w.date <= until)
  .sort((a, b) => b.date.localeCompare(a.date));
const workingSets = sets => (sets || []).filter(s => s.type !== 'warmup');
const withoutWarmups = w => ({ ...w, exercises: (w.exercises || []).map(e => ({ ...e, sets: workingSets(e.sets) })) });
// On assisted machines less weight is harder, so loads can't be compared.
const assisted = name => /assist/i.test(name);

// Estimated one-rep max (Epley), so 50 kg × 7 can be compared with 45 kg × 10.
// It overrates long sets, so reps past 12 count for a quarter.
const estimate = ({ weightKg, reps }) => weightKg > 0 && reps > 0
  ? weightKg * (1 + (Math.min(reps, 12) + Math.max(0, reps - 12) / 4) / 30) : 0;

/** Working sets of one exercise, newest session first, with its heaviest and strongest sets. */
export function liftLog(data, name, until) {
  return newestFirst(data, until).map(w => {
    const sets = (w.exercises || []).filter(e => e.name === name).flatMap(e => workingSets(e.sets));
    const kg = Math.max(0, ...sets.map(s => s.weightKg || 0));
    const reps = sets.filter(s => (s.weightKg || 0) === kg && s.reps > 0).map(s => s.reps);
    const top = sets.reduce((best, s) => (!best || estimate(s) > estimate(best) ? s : best), null);
    return { date: w.date, sets, kg, reps, best: Math.max(0, ...reps), top, strength: top ? estimate(top) : 0 };
  }).filter(session => session.sets.length);
}

function setText({ weightKg, reps, durationSeconds, distanceMeters }) {
  const amount = reps > 0 ? (weightKg ? nf(reps) : nf(reps) + ' reps')
    : durationSeconds ? nf(durationSeconds) + ' s' : distanceMeters ? nf(distanceMeters) + ' m' : '';
  return [weightKg > 0 && kgText(weightKg), amount].filter(Boolean).join(' × ');
}
const heaviestText = ({ kg, reps, sets }) => reps.length
  ? setText({ weightKg: kg, reps: reps[0] }).replace(/ reps$/, '') + reps.slice(1).map(n => ', ' + n).join('') + (kg ? '' : ' reps')
  : setText(sets[0]);

/** The best session of the last four weeks, and how many sessions have passed without beating it. */
function bestRun(log, date) {
  const recent = log.filter(s => daysBetween(s.date, date) < 28);
  if (!recent[0]?.strength) return { since: 0 };
  // On a tie the earlier session counts: matching it again was not progress.
  const since = recent.reduce((top, s, i) => (s.strength >= recent[top].strength ? i : top), 0);
  return { since, best: recent[since] };
}

const lighter = kg => roundTo(kg * 0.9, kg < 20 ? 0.5 : 2.5);
// Small weights go up by whatever the dumbbells or cable allow, so no number is made up for them.
const heavier = kg => (kg < 20 ? null : kg + Math.max(2.5, roundTo(kg * 0.05, 2.5)));

/** What to aim for on one exercise. `hold` repeats the last session on a tired day. */
export function liftTarget(data, name, date, hold = false) {
  const log = liftLog(data, name, date);
  if (!log.length) return { name, kind: 'new', aim: '8 to 12 reps', note: 'Not in your recent log. Pick a weight that fits.' };
  const [last] = log;
  const { kg, best, reps } = last;
  const target = { name, last: heaviestText(last), date: last.date, note: '' };
  if (!reps.length || hold) return { ...target, kind: 'hold', aim: setText(reps.length ? { weightKg: kg, reps: best } : last.sets[0]) };
  const push = { ...target, kind: 'reps', aim: setText({ weightKg: kg, reps: best + 1 }) };
  if (!kg || assisted(name)) return push;

  const run = bestRun(log, date);
  if (run.since >= STUCK_AFTER) return { ...target, kind: 'reset', aim: setText({ weightKg: lighter(kg), reps: EVERY_SET }),
    note: 'Stuck since ' + fmtDay(run.best.date) + '. Go lighter, get ' + EVERY_SET + ' on every set, then build back up.' };
  const record = data.prs?.find(pr => pr.exercise === name);
  if (best >= REP_CEILING) {
    if (mean(reps) < EVERY_SET) return { ...target, kind: 'sets', aim: setText({ weightKg: kg, reps: EVERY_SET }),
      note: 'One set reached ' + best + '. Get every set to ' + EVERY_SET + ' before adding weight.' };
    const next = heavier(kg);
    return { ...target, kind: 'weight', aim: next ? setText({ weightKg: next, reps: 8 }) : 'Next weight up × 8',
      record: !!record && next > record.weightKg, note: 'You reached ' + best + ' reps, so add weight.' };
  }
  const slipped = run.since && run.best.kg === kg && run.best.best > best + 1;
  const faded = reps.length > 1 && best >= 5 && reps.at(-1) <= best * 0.6;
  return { ...push, record: !!record && record.weightKg === kg && best + 1 > record.reps,
    note: slipped ? 'You did ' + run.best.best + ' on ' + fmtDay(run.best.date) + '. Work back up to it.'
      : faded ? 'Reps fell from ' + best + ' to ' + reps.at(-1) + '. Rest 2 to 3 minutes between sets.' : '' };
}

export const planTargets = (data, plan, date, hold) => (plan?.exercises || []).map(line => {
  const { name } = parsePlanLine(line);
  const care = careFor(data.coachNotes, name, muscleOf(name), date);
  const target = liftTarget(data, name, date, hold || !!care);
  return { ...target, ...(care && { kind: 'careful', note: care.reason }), focus: !!data.coachNotes?.focus.includes(name) };
});

/** Each exercise of a workout against the last time it was done. A change under one rep is no change. */
export function sessionReview(data, workout) {
  const lifts = [...new Set((workout?.exercises || []).map(e => e.name))].flatMap(name => {
    const [now, before] = liftLog(data, name, workout.date);
    if (now?.date !== workout.date) return [];
    const row = { name, now: setText(now.top), before: before && setText(before.top), date: before?.date };
    if (!before) return [{ ...row, change: 'new' }];
    if (assisted(name) || !before.strength) return [{ ...row, change: 'same' }];
    const gain = now.strength / before.strength - 1;
    return [{ ...row, change: Math.abs(gain) < 0.02 ? 'same' : gain > 0 ? 'up' : 'down' }];
  });
  const count = change => lifts.filter(l => l.change === change).length;
  return { lifts, up: count('up'), down: count('down'), same: count('same'), first: count('new') };
}

function vital(data, key, date) {
  const rows = (data.trends?.[key] || []).filter(d => isNum(d.value) && d.date <= date && daysBetween(d.date, date) <= 30);
  const now = rows.findLast(d => daysBetween(d.date, date) <= 1);
  const usual = rows.filter(d => d !== now).map(d => d.value);
  return now && usual.length >= 7 ? { value: now.value, usual: mean(usual) } : null;
}

const levels = {
  go: { title: 'Push today', text: 'Go for every target below.' },
  steady: { title: 'Train, but stay in control', text: 'Try the targets, and stop each set with one rep left in you.' },
  easy: { title: 'Take it easy today', text: 'Repeat last time’s weights and do one set less per exercise. A rest day is fine too.' },
};

/** How hard to train today, with the reasons. Heart readings only count while they are fresh. */
export function readiness(data, plan, date, nights) {
  const reasons = [];
  let strain = 0;
  const add = (points, text, ok = !points) => { strain += points; reasons.push({ text, ok }); };

  const { sleep } = dayReadings(data, date, nights);
  if (sleep) add(sleep < 300 ? 2 : sleep < 360 ? 1 : 0, 'Slept ' + duration(sleep), sleep >= sleepGoal(data) - 60);

  const days = new Set(newestFirst(data, date).map(w => w.date));
  let streak = 0;
  while (days.has(offsetDay(date, -1 - streak))) streak++;
  if (streak >= 3) add(streak >= 5 ? 2 : 1, 'Trained ' + streak + ' days in a row');

  const lines = (plan?.exercises || []).map(line => ({ name: parsePlanLine(line).name, sets: [{}] }));
  const [group] = workoutGroups({ title: plan?.title, exercises: lines });
  const before = group && newestFirst(data, offsetDay(date, -1))
    .find(w => workoutGroups(withoutWarmups(w))[0]?.id === group.id);
  if (before) {
    const ago = daysBetween(before.date, date);
    add(ago < 2 ? 1 : 0, group.label + (ago < 2 ? ' trained yesterday' : ' rested ' + ago + ' days'));
  }

  const heart = vital(data, 'restingHr', date);
  if (heart?.value >= heart?.usual + 7) add(1, 'Resting heart rate ' + nf(heart.value) + ', usually ' + nf(heart.usual));
  const hrv = vital(data, 'hrv', date);
  if (hrv?.value <= hrv?.usual * 0.8) add(1, 'HRV ' + nf(hrv.value) + ', usually ' + nf(hrv.usual));

  const level = strain >= 2 ? 'easy' : strain ? 'steady' : 'go';
  return { level, reasons, ...levels[level] };
}

/** Weekly change the goal calls for: the published range, or a usual one for a bulk or a cut. Holding allows for normal ups and downs. */
function goalRate(data, kg) {
  if (/hold|maintain/i.test(data.profile?.goal)) return { low: -0.2, high: 0.2, tile: '±0.2 kg', text: 'stay within 0.2 kg a week' };
  const direction = /bulk|gain/i.test(data.profile?.goal) ? 1 : /cut|lose|loss/i.test(data.profile?.goal) ? -1 : 0;
  if (!direction) return null;
  const notes = [...(data.coach?.flags || []), data.coach?.weeklyReview || ''].join(' ');
  const written = /(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?) kg (?:gain |loss )?per week/i.exec(notes);
  const [small, large] = written ? [+written[1], +written[2]] : direction > 0 ? [kg * 0.0025, kg * 0.005] : [kg * 0.005, kg * 0.01];
  return { low: direction > 0 ? small : -large, high: direction > 0 ? large : -small,
    tile: (direction > 0 ? '+' : '−') + nf(small, 2) + ' to ' + nf(large, 2),
    text: (direction > 0 ? 'gain ' : 'lose ') + nf(small, 2) + ' to ' + kgText(large) };
}

/** Least-squares change per week over the four weeks up to the latest weigh-in. */
export function weightTrend(data, date) {
  const rows = (data.trends?.weight || []).filter(d => isNum(d.value) && d.date <= date);
  const latest = rows.at(-1);
  if (!latest) return null;
  const trend = { latest, age: daysBetween(latest.date, date), goal: goalRate(data, latest.value) };
  const recent = rows.filter(d => daysBetween(d.date, latest.date) < 28);
  if (recent.length < 6 || daysBetween(recent[0].date, latest.date) < 14) return trend;
  const x = recent.map(d => daysBetween(recent[0].date, d.date));
  const [mx, my] = [mean(x), mean(recent.map(d => d.value))];
  const slope = x.reduce((sum, v, i) => sum + (v - mx) * (recent[i].value - my), 0) /
    x.reduce((sum, v) => sum + (v - mx) ** 2, 0);
  return { ...trend, rate: slope * 7 };
}

/** Averages of the last seven finished days. A day under half the calorie goal was probably not fully logged. */
export function foodWeek(entries, targets, date, dates = daysBefore(date, 7)) {
  const days = dates.map(day => entries?.[day]).filter(loggedDay);
  const known = key => d => isNum(d.macros[key]) && !d.partial?.includes(key);
  const full = days.filter(d => known('kcal')(d) && d.macros.kcal >= (targets?.kcal || 0) / 2);
  const average = key => {
    const values = full.filter(known(key)).map(d => d.macros[key]);
    return values.length ? mean(values) : null;
  };
  return { days: full.length, partial: days.length - full.length, kcal: average('kcal'), proteinG: average('proteinG') };
}

/** The number behind a note between two dates. Food and steps leave today out, because they are still growing. */
export function measure({ metric, muscle }, { data, entries, nights }, from, to, today) {
  const dates = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => offsetDay(from, i));
  const finished = dates.filter(day => day !== today);
  const average = values => (values.length ? mean(values) : null);
  const workouts = (data.workouts || []).filter(w => dates.includes(w.date));
  switch (metric) {
    case 'kcal': case 'proteinG': return foodWeek(entries, data.targets, to, finished)[metric];
    case 'sleepMin': return average(dates.map(day => dayReadings(data, day, nights).sleep).filter(n => n > 0));
    case 'steps': return average(finished.map(day => dayReadings(data, day, nights).steps).filter(isNum));
    case 'workouts': return workouts.length;
    case 'weighIns': return (data.trends?.weight || []).filter(d => isNum(d.value) && dates.includes(d.date)).length;
    case 'sets': return workouts.flatMap(w => workoutGroups(withoutWarmups(w))).filter(g => g.id === muscle)
      .reduce((sum, g) => sum + g.sets, 0);
  }
}

/** This week's notes from the coach agent, each with where the person stands now. */
export function weekNotes(data, entries, nights, date) {
  const week = activeWeek(data.coachNotes, date);
  if (!week?.notes.length) return null;
  const from = [offsetDay(week.end, 1), offsetDay(date, -6)].sort().at(-1);
  return { ...week, from: offsetDay(week.end, 1), to: offsetDay(week.end, 7), notes: week.notes.map(note => {
    const value = measure(note, { data, entries, nights }, from, date, date);
    return { ...note, page: METRICS[note.metric].page, met: reached(note, value), progress: progressText(note, value) };
  }) };
}

/** What is left to eat today, and the foods from the person's own logbook that fill it best. */
export function mealIdeas(book, entries, macros, targets, count = 3) {
  if (!isNum(targets?.kcal)) return null;
  const kcal = targets.kcal - (macros?.kcal || 0);
  const proteinG = Math.max(0, (targets.proteinG || 0) - (macros?.proteinG || 0));
  if (kcal < 100) return { kcal, proteinG, foods: [] };
  // The same meal can be saved under two names, or twice with other numbers. Show it once.
  const seen = new Set();
  const foods = [...(book?.saved || []), ...recentFoods(entries || {})].filter(food => {
    const keys = [food.name.trim().toLowerCase(), [food.kcal, food.proteinG, food.carbsG, food.fatG].join()];
    if (!(food.kcal > 0) || food.kcal > kcal * 1.1 || keys.some(key => seen.has(key))) return false;
    keys.forEach(key => seen.add(key));
    return true;
  });
  const share = (amount, left, goal) => (left > 0 ? Math.min((amount || 0) / left, 1) * (left / goal) : 0);
  const score = food => share(food.kcal, kcal, targets.kcal) + share(food.proteinG, proteinG, targets.proteinG);
  return { kcal, proteinG, foods: foods.sort((a, b) => score(b) - score(a)).slice(0, count) };
}

const rateText = rate => (Math.abs(rate) < 0.05 ? 'staying the same' : (rate > 0 ? 'gaining ' : 'losing ') + kgText(Math.abs(rate)) + ' a week');

// Each part of the week returns a status tile, at most one or two fixes, and what is going well.
// Lower ranks come first.
function foodAdvice(food, weight, targets) {
  if (!targets.kcal) return {};
  const enough = food.days >= 3;
  const status = { metric: 'kcal', amount: food.kcal, label: 'Calories', value: enough ? nf(food.kcal) : '–', goal: 'Goal ' + nf(targets.kcal) };
  if (!enough) return { status, fixes: [{ rank: 5, page: 'nutrition', title: 'Log full days of eating',
    text: (food.days || 'None') + ' of the last 7 days ' + (food.days === 1 ? 'has' : 'have') +
      ' complete meals in this browser. With 3, I can judge your calories.' }] };
  const fixes = [];
  const wins = [];
  const gap = targets.kcal - food.kcal;
  const average = 'You average ' + nf(food.kcal) + ' of ' + nf(targets.kcal) + ' kcal over ' + food.days + ' days.';
  const skipped = food.partial ? ' I left out ' + food.partial + (food.partial === 1 ? ' day that looks' : ' days that look') + ' half logged.' : '';
  status.ok = Math.abs(gap) <= targets.kcal * OFF_TARGET;
  if (status.ok) wins.push('Calories on target: ' + nf(food.kcal) + ' a day');
  else fixes.push({ rank: 1, metric: 'kcal', page: 'nutrition',
    title: 'Eat about ' + nf(roundTo(Math.abs(gap), 50)) + ' kcal ' + (gap > 0 ? 'more' : 'less') + ' a day',
    text: average + (gap > 0 && weight?.goal?.low > 0 && weight.rate < weight.goal.low ? ' That fits your slow weight gain.' : '') + skipped });
  if (targets.proteinG && food.proteinG != null) {
    // Far above the goal needs no fix, but it is not "on target" either.
    if (food.proteinG >= targets.proteinG * 0.9) {
      if (food.proteinG <= targets.proteinG * 1.25) wins.push('Protein on target: ' + nf(food.proteinG) + ' g a day');
    }
    else fixes.push({ rank: 2, metric: 'proteinG', page: 'nutrition', title: 'Add ' + nf(targets.proteinG - food.proteinG) + ' g of protein a day',
      text: 'You average ' + nf(food.proteinG) + ' of ' + nf(targets.proteinG) + ' g.' });
  }
  return { status, fixes, wins };
}

function weightAdvice(weight, foodMet) {
  if (!weight) return {};
  const { latest, age, goal, rate } = weight;
  const known = isNum(rate);
  const off = known && goal ? (rate < goal.low ? 'raise' : rate > goal.high ? 'lower' : null) : null;
  const stale = age > 4;
  const status = { label: 'Weight a week', value: known ? (rate < 0 ? '−' : '+') + kgText(Math.abs(rate)) : '–',
    goal: goal ? 'Goal ' + goal.tile : 'Last ' + kgText(latest.value), ok: known && !!goal && !off && !stale };
  const aim = goal ? ', and your goal is to ' + goal.text + '.' : '.';
  // Weigh-ins may exist that never reached the site, so say what is missing here.
  if (stale) return { status, fixes: [{ rank: 4, page: 'weight', title: 'No weigh-in here since ' + fmtDay(latest.date),
    text: (known ? 'Until then you were ' + rateText(rate) + aim + ' ' : '') + 'A newer weight shows whether you eat enough.' }] };
  // Moving the calorie goal only makes sense once it is known to be met.
  if (off && foodMet) return { status, fixes: [{ rank: 2, page: 'weight',
    title: (off === 'raise' ? 'Raise' : 'Lower') + ' your calorie goal by 150', text: 'You are ' + rateText(rate) + aim }] };
  return { status, wins: status.ok ? ['Weight on track: ' + rateText(rate)] : [] };
}

function sleepAdvice(nights, goal) {
  if (!nights.length) return {};
  const average = Math.round(mean(nights));
  const gap = goal - average;
  const status = { metric: 'sleepMin', amount: average, label: 'Sleep', value: duration(average), goal: 'Goal ' + duration(goal), ok: gap <= 30 };
  if (nights.length < 3) return { status };
  if (gap <= 30) return { status, wins: ['Sleep on target: ' + duration(average) + ' a night'] };
  return { status, fixes: [{ rank: gap >= 60 ? 1.5 : 3, metric: 'sleepMin', page: 'sleep', title: 'Sleep ' + duration(gap) + ' more a night',
    text: 'You average ' + duration(average) + ' and reached ' + duration(goal) + ' on ' + nights.filter(n => n >= goal).length +
      ' of ' + nights.length + ' nights. Short sleep slows your recovery between workouts.' }] };
}

function liftAdvice(data, month, date) {
  const names = [...new Set(month.flatMap(w => w.exercises.filter(e => e.sets.length).map(e => e.name)))].filter(name => !assisted(name));
  const stuck = [];
  const slipped = [];
  for (const name of names) {
    const log = liftLog(data, name, date);
    const { since, best } = bestRun(log, date);
    if (since >= STUCK_AFTER) stuck.push(name);
    else if (since && log[0].strength < best.strength * 0.96) slipped.push(name);
  }
  if (stuck.length) return { fixes: [{ rank: 3, page: 'training',
    title: stuck.length === 1 ? stuck[0] + ' is stuck' : stuck.length + ' lifts are stuck',
    text: (stuck.length > 1 ? list(stuck) + ' have made no' : 'No') + ' progress in ' + STUCK_AFTER + ' sessions. The next target is lighter, so you can build past it.' +
      (slipped.length ? ' ' + slipped.length + (slipped.length === 1 ? ' other is' : ' others are') + ' below this month’s best.' : '') }] };
  const some = slipped.length > 3 ? [...slipped.slice(0, 3), slipped.length - 3 + ' more'] : slipped;
  if (slipped.length >= 3) return { fixes: [{ rank: 3, page: 'training', title: slipped.length + ' lifts are below their best this month',
    text: list(some) + '. Too little food or sleep often shows up here first.' }] };
  return {};
}

function muscleAdvice(month, date) {
  // Judge the balance only once there are two weeks to average.
  const span = month.length ? daysBetween(month.at(-1).date, date) + 1 : 0;
  if (span < 14) return {};
  const totals = {};
  for (const w of month) for (const g of workoutGroups(w)) totals[g.id] = (totals[g.id] || 0) + g.sets;
  const weak = MUSCLES.filter(m => !['core', 'calves'].includes(m.id))
    .map(m => ({ label: m.label, sets: Math.round((totals[m.id] || 0) * 7 / span) }))
    .filter(m => m.sets < WEEKLY_SETS - 2).sort((a, b) => a.sets - b.sets).slice(0, 2);
  if (!weak.length) return { wins: ['Every main muscle gets enough weekly sets'] };
  return { fixes: [{ rank: 6, metric: 'sets', page: 'muscles', title: 'Train ' + list(weak.map(m => m.label.toLowerCase())) + ' more',
    text: list(weak.map((m, i) => (i ? m.label.toLowerCase() : m.label) + (i ? '' : ' get') + ' about ' + m.sets + (i ? '' : ' working sets a week'))) +
      '. Aim for ' + WEEKLY_SETS + ' or more.' }] };
}

function stepsAdvice(steps, goal) {
  if (steps.length < 3 || !(goal > 0)) return {};
  const average = Math.round(mean(steps));
  if (average >= goal * 0.95) return { wins: ['Steps on target: ' + nf(average) + ' a day'] };
  if (average >= goal * 0.75) return {};
  return { fixes: [{ rank: 7, metric: 'steps', page: 'steps', title: 'Walk ' + nf(roundTo(goal - average, 100)) + ' more steps a day',
    text: 'You average ' + nf(average) + ', and your goal is ' + nf(goal) + '.' }] };
}

/**
 * The last seven days against the goals: status tiles, what holds progress back first, and what goes well.
 * The coach agent's `notes` set the goal for this week, and replace the advice here on the same subject.
 */
export function weekReport(data, entries, date, nights, notes = []) {
  const targets = data.targets || {};
  const food = foodWeek(entries, targets, date);
  const weight = weightTrend(data, date);
  const month = newestFirst(data, date).filter(w => daysBetween(w.date, date) < 28).map(withoutWarmups);
  const readings = [date, ...daysBefore(date, 7)].map(day => dayReadings(data, day, nights));
  const sessions = month.filter(w => daysBetween(w.date, date) < 7).length;
  const records = (data.prs || []).filter(pr => pr.date <= date && daysBetween(pr.date, date) < 14).length;

  const foodPart = foodAdvice(food, weight, targets);
  const parts = [
    foodPart,
    sleepAdvice(readings.slice(0, 7).map(d => d.sleep).filter(n => n > 0), sleepGoal(data)),
    weightAdvice(weight, foodPart.status?.ok === true),
    month.length ? { status: { metric: 'workouts', amount: sessions, label: 'Workouts', value: nf(sessions), goal: 'Last 7 days', ok: sessions >= 3 } } : {},
    liftAdvice(data, month, date),
    muscleAdvice(month, date),
    // Today's count is still growing.
    stepsAdvice(readings.slice(1).map(d => d.steps).filter(isNum), readings[0].stepsGoal),
    records ? { wins: [records + (records === 1 ? ' record' : ' records') + ' in the last 14 days'] } : {},
  ];
  const noted = metric => notes.find(n => n.metric === metric);
  return {
    status: parts.map(p => p.status).filter(Boolean).map(status => {
      const note = noted(status.metric);
      return note ? { ...status, goal: 'This week ' + METRICS[note.metric].text(note.goal), ok: reached(note, status.amount) } : status;
    }),
    fixes: parts.flatMap(p => p.fixes || []).filter(f => !f.metric || !noted(f.metric)).sort((a, b) => a.rank - b.rank),
    wins: parts.flatMap(p => p.wins || []),
  };
}

const amountLeft = eat => eat.kcal < 100 ? 'You’ve reached your calories for today.'
  : nf(eat.kcal) + ' kcal' + (eat.proteinG >= 1 ? ' and ' + nf(eat.proteinG) + ' g of protein' : '') + ' left today.';

function reviewText({ up, down, same, first }) {
  const parts = [up && up + ' up', down && down + ' down', same && same + ' the same', first && first + ' new'].filter(Boolean);
  return 'Against last time: ' + parts.join(', ') + '.';
}

/** Everything the coach has to say about one day. */
export function coachDay({ data, plan, daily, nights, nutrition }) {
  const { completed, readings } = dailySummary(data, plan, daily, nights);
  const entries = nutrition?.entries ?? nutritionEntries(data);
  const week = weekNotes(data, entries, nights, daily.date);
  const report = weekReport(data, entries, daily.date, nights, week?.notes);
  const eat = mealIdeas(nutrition?.book, entries, readings.macros, data.targets);
  const latest = newestFirst(data, daily.date).find(w => w.exercises?.some(e => workingSets(e.sets).length));
  const review = latest && { ...sessionReview(data, latest), title: latest.title, date: latest.date };
  const open = week?.notes.find(n => !n.met);
  const fix = open ? { ...open, text: open.why } : report.fixes[0];
  const result = { week, report, eat, review, targets: [], reasons: [] };

  if (completed) {
    const synced = review?.date === daily.date;
    const better = synced && review.up > review.down;
    return { ...result, mode: 'done', label: synced ? review.title : 'Training done', page: 'nutrition',
      title: better ? 'Good session' : 'Workout done',
      text: [synced ? reviewText(review) : 'Your review appears here once Hevy syncs.', eat && amountLeft(eat)].filter(Boolean).join(' '),
      caption: eat ? amountLeft(eat) : fix?.title };
  }
  if (daily.resting) return { ...result, mode: 'rest', label: 'Rest day', title: fix?.title || 'Recover today', page: fix?.page || 'sleep',
    text: fix?.text || 'Nothing needs fixing this week. Eat well and sleep on time.', caption: fix ? 'Best use of a rest day' : 'Rest day' };
  if (!plan?.exercises?.length) return { ...result, mode: 'none', label: 'Training', title: plan?.title || 'Pick your next workout', page: 'training',
    text: latest ? 'Choose a workout and I’ll set a target for every exercise.' : 'Log a workout in Hevy and I’ll set targets from it.',
    caption: fix?.title };

  const ready = readiness(data, plan, daily.date, nights);
  const targets = planTargets(data, plan, daily.date, ready.level === 'easy');
  const first = targets.find(t => t.last);
  return { ...result, ...ready, mode: 'train', label: plan.title || 'Today’s workout', page: 'training', targets,
    caption: first ? first.name + ': aim for ' + first.aim : plan.title };
}
