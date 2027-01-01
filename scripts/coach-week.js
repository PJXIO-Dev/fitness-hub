// Rules behind `npm run coach:brief` and `npm run coach:finish`. What the agent does with them: COACH.md.
import { measure, sessionReview, weekReport, weightTrend } from '../src/lib/coach.js';
import { METRICS, outcome, readNotes } from '../src/lib/coachNotes.js';
import { dayReadings } from '../src/lib/daily.js';
import { isNum } from '../src/lib/fitness.js';
import { withBook } from '../src/lib/foodBook.js';
import { healthDays, healthNights, healthWeights, withPublishedHealth } from '../src/lib/health.js';
import { MUSCLES } from '../src/lib/insights.js';
import { loggedDay, nutritionEntries, offsetDay } from '../src/lib/nutrition.js';
import { sleepGoal, withPublishedSleep } from '../src/lib/sleep.js';
import { sleepFileNights, stageNights, validDate } from '../src/lib/stages.js';
import { mealHistory } from './nutrition-feed.js';

const KEEP_WEEKS = 12;
const nutrients = ['kcal', 'proteinG', 'carbsG', 'fatG'];
const round = (n, digits = 0) => (isNum(n) ? Number(n.toFixed(digits)) : null);
const mean = (values) => (values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null);
const range = (from, to) => { const all = []; for (let d = from; d <= to; d = offsetDay(d, 1)) all.push(d); return all; };
const newest = (rows = []) => rows.filter((r) => isNum(r.value)).map((r) => r.date).sort().at(-1);

/** The report comes on Friday, so its week ends on the last Thursday, also when it runs late. */
export function lastThursday(today) {
  let day = offsetDay(today, -1);
  while (new Date(day).getUTCDay() !== 4) day = offsetDay(day, -1);
  return day;
}

/** Everything the site knows, joined the way the site joins it. `versions` are older fitness.json files, newest first. */
export function joined({ fitness, health, sleep, logbook, versions }, end) {
  const published = sleepFileNights(sleep);
  const days = healthDays(health);
  // The last sync of a day may come hours before the day is over. Its steps would pull the average down.
  const cut = unfinished(health);
  if (days[cut?.date]) delete days[cut.date].steps;
  const data = withPublishedHealth(withPublishedSleep(fitness, published), days, {}, healthWeights(health));
  const chat = mealHistory([fitness, ...versions], offsetDay(end, -27));
  const entries = nutritionEntries({ ...data, nutritionHistory: chat });
  return {
    data, chat, entries: withBook(entries, logbook?.days || {}, logbook?.hidden),
    nights: stageNights(data, {}, { ...published, ...healthNights(days) }),
  };
}

const unfinished = (health) => {
  const [, date, time] = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(health?.updated || '') || [];
  return date && time < '21:00' ? { date, time } : null;
};

// A meal told to the agent and also logged on the site would count twice.
function loggedTwice(chat, logbook, dates) {
  const minute = ({ time }) => { const [h, m] = String(time || '').split(':').map(Number); return h * 60 + m; };
  return chat.filter((day) => dates.includes(day.date)).flatMap(({ date, meals }) => meals.flatMap((a) =>
    (logbook?.days?.[date] || []).filter((b) => a.name?.trim().toLowerCase() === b.name?.trim().toLowerCase() ||
      (Math.abs(a.kcal - b.kcal) <= a.kcal * 0.05 && Math.abs(minute(a) - minute(b)) <= 60))
      .map((b) => `${date}: "${a.name}" (chat) and "${b.name}" (site)`)));
}

/** Average calories by part of the day, and the foods eaten most in four weeks. Food hints build on these. */
function habits(entries, dates, end) {
  const parts = { '04:00-11:00': 0, '11:00-16:00': 0, '16:00-21:00': 0, '21:00-04:00': 0 };
  for (const meal of dates.flatMap((date) => entries[date]?.meals || [])) {
    const hour = parseInt(meal.time, 10);
    if (hour >= 0) parts[hour < 4 || hour >= 21 ? '21:00-04:00' : hour < 11 ? '04:00-11:00' : hour < 16 ? '11:00-16:00' : '16:00-21:00'] += meal.kcal || 0;
  }
  const foods = new Map();
  for (const date of range(offsetDay(end, -27), end)) {
    for (const meal of entries[date]?.meals || []) {
      const key = meal.name?.trim().toLowerCase();
      if (!key) continue;
      const food = foods.get(key) || { name: meal.name.trim(), serving: meal.portion || meal, days: new Set() };
      foods.set(key, { ...food, days: food.days.add(date) });
    }
  }
  return {
    kcalByTime: Object.fromEntries(Object.entries(parts).map(([part, kcal]) => [part, dates.length ? round(kcal / dates.length) : null])),
    usualFoods: [...foods.values()].sort((a, b) => b.days.size - a.days.size).slice(0, 25).map(({ name, serving, days }) => ({
      name, daysInFourWeeks: days.size, daysThisWeek: [...days].filter((day) => dates.includes(day)).length,
      ...Object.fromEntries(nutrients.map((key) => [key, round(serving[key])])),
    })),
  };
}

/** The latest body scan against the one before: how much of the change is fat, and how much is not. */
function bodyScan(rows, end) {
  const [last, before] = (Array.isArray(rows) ? rows : []).filter((r) => r?.date <= end && isNum(r.weightKg) && isNum(r.bodyFatMassKg))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!last) return null;
  const lean = (scan) => scan.weightKg - scan.bodyFatMassKg;
  return { ...last, withoutFatKg: round(lean(last), 1), ...(before && { since: before.date, change: {
    weightKg: round(last.weightKg - before.weightKg, 1), fatKg: round(last.bodyFatMassKg - before.bodyFatMassKg, 1), withoutFatKg: round(lean(last) - lean(before), 1) } }) };
}

/** All facts of the seven days up to `end`, next to the seven days before. */
export function weekBrief(files, end) {
  const source = joined(files, end);
  const { data, entries, nights, chat } = source;
  const start = offsetDay(end, -6);
  const dates = range(start, end);
  const week = (metric, muscle) => measure({ metric, muscle }, source, start, end);
  const before = (metric, muscle) => measure({ metric, muscle }, source, offsetDay(start, -7), offsetDay(start, -1));
  const targets = data.targets || {};
  const readings = dates.map((date) => ({ date, ...dayReadings(data, date, nights) }));

  const food = dates.map((date) => {
    const entry = entries[date];
    const row = { date };
    for (const key of nutrients) row[key] = loggedDay(entry) ? round(entry.macros[key]) : null;
    return { ...row, counted: row.kcal >= (targets.kcal || 0) / 2 && row.kcal > 0, meals: (entry?.meals || []).map((m) => `${m.time || '?'} ${m.name} (${round(m.kcal) ?? '?'} kcal)`) };
  });
  const counted = food.filter((day) => day.counted);
  const left = food.filter((day) => !day.counted).map((day) => day.date);
  const workouts = (data.workouts || []).filter((w) => dates.includes(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  const weights = (data.trends?.weight || []).filter((d) => isNum(d.value) && d.date <= end);
  const weighed = (from, to) => round(mean(weights.filter((d) => d.date >= from && d.date <= to).map((d) => d.value)), 2);
  const trend = weightTrend(data, end);
  const notes = readNotes(files.notes);
  const last = notes.weeks.find((w) => w.end === offsetDay(start, -1));
  const site = weekReport(data, entries, end, nights);
  const cut = unfinished(files.health);
  const gone = (key, label, ago) => {
    const date = newest(data.trends?.[key]);
    return !date || date < offsetDay(end, -ago) ? [`${label}: ${date ? 'nothing since ' + date : 'never'}`] : [];
  };
  const missing = (key, label) => {
    const empty = readings.filter((day) => !isNum(day[key]) && !(key === 'steps' && day.date === cut?.date)).map((day) => day.date);
    return empty.length ? [`${label} missing on ${empty.join(', ')}`] : [];
  };

  const average = Object.fromEntries(nutrients.map((key) => [key, round(mean(counted.map((day) => day[key]).filter(isNum)))]));

  return {
    week: { start, end, notesCover: `${offsetDay(end, 1)} to ${offsetDay(end, 7)}` },
    synced: { health: files.health?.updated ?? null, siteLogbook: files.logbook?.updated ?? null, fitness: data.lastUpdated ?? null },
    gaps: [
      ...(left.length ? [`Food not fully logged on ${left.join(', ')}; those days are left out of the averages`] : []),
      ...(cut?.date === end ? [`The last health sync was on ${end} at ${cut.time}, so the steps of that day are left out`] : []),
      ...missing('sleep', 'Sleep'), ...missing('steps', 'Steps'),
      ...gone('weight', 'Weight', 6), ...gone('restingHr', 'Resting heart rate', 6), ...gone('hrv', 'HRV', 6),
    ],
    maybeLoggedTwice: loggedTwice(chat, files.logbook, dates),
    goals: { goal: data.profile?.goal ?? null, ...targets, sleepMin: sleepGoal(data), steps: data.today?.stepsGoal ?? targets.steps ?? null,
      weightKgPerWeek: trend?.goal ? [trend.goal.low, trend.goal.high].map((n) => round(n, 2)) : null },
    food: {
      average, leftToGoal: Object.fromEntries(nutrients.map((key) => [key, isNum(targets[key]) && isNum(average[key]) ? targets[key] - average[key] : null])),
      daysCounted: counted.length, weekBefore: { kcal: round(before('kcal')), proteinG: round(before('proteinG')) }, days: food,
      ...habits(entries, counted.map((day) => day.date), end), hintsLastWeek: (last?.food || []).map((hint) => hint.do),
    },
    training: {
      workouts: workouts.length, workoutsWeekBefore: before('workouts'),
      volumeKg: workouts.reduce((sum, w) => sum + (w.volumeKg || 0), 0),
      sessions: workouts.map((w) => ({ date: w.date, title: w.title, minutes: w.durationMin, volumeKg: w.volumeKg,
        lifts: sessionReview(data, w).lifts.map((l) => `${l.name}: ${l.now}${l.before ? ` (${l.change}, was ${l.before} on ${l.date})` : ' (not done in the weeks before)'}`) })),
      records: (data.prs || []).filter((p) => dates.includes(p.date))
        .map((p) => `${p.date} ${p.exercise}: ${p.weightKg} kg × ${p.reps}${p.previous ? `, was ${p.previous.weightKg} kg × ${p.previous.reps}` : ''}`),
      setsPerMuscle: Object.fromEntries(MUSCLES.map((m) => [m.id, { week: week('sets', m.id), weekBefore: before('sets', m.id) }])),
      routinesLastDone: Object.fromEntries([...new Set((data.workouts || []).map((w) => w.title))]
        .map((title) => [title, data.workouts.filter((w) => w.title === title && w.date <= end).map((w) => w.date).sort().at(-1)])),
      plannedNext: data.coach?.nextWorkout?.title ?? null,
    },
    sleep: { averageMin: round(week('sleepMin')), weekBefore: round(before('sleepMin')), nights: readings.map((day) => ({ date: day.date, min: day.sleep ?? null })) },
    steps: { average: round(week('steps')), weekBefore: round(before('steps')), days: readings.map((day) => ({ date: day.date, steps: day.steps ?? null })) },
    weight: { averageKg: weighed(start, end), averageKgWeekBefore: weighed(offsetDay(start, -7), offsetDay(start, -1)),
      kgPerWeekOverFourWeeks: round(trend?.rate, 2), weighIns: weights.filter((d) => d.date >= offsetDay(end, -13)).map((d) => `${d.date} ${d.value} kg`) },
    lastBodyScan: bodyScan(files.bodycomp, end),
    siteCoachSays: { fixes: site.fixes.filter((f) => ['training', 'muscles'].includes(f.page)).map((f) => `${f.title}. ${f.text}`) },
    lastWeeksNotes: last ? judged(last, source).notes : [],
    earlierNotes: notes.weeks.filter((w) => w !== last && w.end < start)
      .flatMap((w) => w.notes.map((n) => `${w.end} ${n.title}: ${n.result || 'unknown'} (${n.from} → ${n.value ?? '?'}, goal ${n.goal})`)),
    remembered: { facts: notes.facts, learned: notes.learned, focus: notes.focus, careful: notes.careful },
  };
}

/** A past week's notes with what really happened in the seven days they covered. */
function judged(week, source) {
  return { ...week, notes: week.notes.map((note) => {
    const value = round(measure(note, source, offsetDay(week.end, 1), offsetDay(week.end, 7)));
    return { ...note, value, result: outcome(note, value) };
  }) };
}

const wording = (text, max) => typeof text === 'string' && text.trim().length > 0 && text.length <= max;

/** Checks the agent's coach.json and fills in every number itself. Returns { problems } or { notes }. */
export function finishNotes(files, end) {
  const raw = files.notes || {};
  const source = joined(files, end);
  const { data } = source;
  const problems = [];
  const expect = (ok, text) => { if (!ok) problems.push(text); };
  const clean = readNotes(raw);
  const [week, previous, beforeThat] = clean.weeks;
  const written = (Array.isArray(raw.weeks) ? raw.weeks : []).find((w) => w?.end === end);
  const exercises = new Set((data.workouts || []).flatMap((w) => (w.exercises || []).map((e) => e.name)));
  const titles = new Set((data.workouts || []).map((w) => w.title));
  const muscles = MUSCLES.map((m) => m.id);

  expect(week?.end === end, `weeks[0].end must be ${end}, the last day of the report.`);
  expect(previous?.end !== end, `weeks: ${end} is there twice. Keep one.`);
  expect(wording(written?.verdict, 240), 'verdict: one or two sentences, 240 characters at most.');
  const count = written?.notes?.length;
  expect(count >= 1 && count <= 3, 'notes: write one to three.');
  expect(new Set(week?.notes.map((n) => n.metric + n.muscle)).size === week?.notes.length, 'notes: one note per metric.');

  const hints = written?.food;
  expect(hints?.length >= 2 && hints.length <= 4, 'food: write two to four hints on what to eat in the coming week.');
  for (const [i, hint] of (Array.isArray(hints) ? hints : []).entries()) {
    expect(wording(hint?.do, 80), `food[${i}].do: what to eat or change, 80 characters at most.`);
    expect(wording(hint?.why, 160), `food[${i}].why: the reason with its numbers, 160 characters at most.`);
  }

  const goals = { kcal: data.targets?.kcal, proteinG: data.targets?.proteinG, sleepMin: sleepGoal(data), steps: data.today?.stepsGoal ?? data.targets?.steps };
  const most = { workouts: 7, weighIns: 7, sets: 30 };
  const notes = (written?.notes || []).map((note, i) => {
    const name = `notes[${i}]`;
    if (!Object.hasOwn(METRICS, note?.metric ?? '')) { expect(false, `${name}.metric must be one of ${Object.keys(METRICS).join(', ')}.`); return note; }
    expect(wording(note.title, 60), `${name}.title: what to do, 60 characters at most.`);
    expect(wording(note.why, 240), `${name}.why: the reason with its numbers, 240 characters at most.`);
    if (note.metric === 'sets') expect(muscles.includes(note.muscle), `${name}.muscle must be one of ${muscles.join(', ')}.`);
    const from = round(measure(note, source, offsetDay(end, -6), end));
    const goal = goals[note.metric];
    expect(isNum(note.goal) && note.goal > 0, `${name}.goal must be a number.`);
    if (most[note.metric]) expect(note.goal <= most[note.metric], `${name}.goal is more than ${most[note.metric]}.`);
    // A step toward the person's own goal is fine. Past it would be a new goal, and that needs their yes.
    else if (isNum(goal)) expect(note.goal >= Math.min(from ?? 0, goal) && note.goal <= Math.max(from ?? goal, goal),
      `${name}.goal must lie between last week (${from ?? 'no data'}) and the person's goal (${goal}).`);
    const failed = [previous, beforeThat].map((w) => w && judged(w, source).notes.find((n) => n.metric === note.metric && n.muscle === note.muscle));
    expect(!(failed.every((n) => ['same', 'worse'].includes(n?.result)) && failed.some((n) => n.title === note.title)),
      `${name}: this note did not work two weeks in a row. Try another way instead of repeating it.`);
    const { metric, muscle, title, why, goal: aim } = note;
    return { title, why, metric, ...(muscle && { muscle }), from, goal: aim };
  });

  expect(clean.focus.length <= 3, 'focus: three exercises at most.');
  for (const name of clean.focus) expect(exercises.has(name), `focus: "${name}" is not an exercise in the log.`);
  expect(clean.careful.length === (raw.careful?.length ?? 0), 'careful: each entry needs an exercise or a muscle, a reason and an until date.');
  for (const c of clean.careful) {
    expect(c.exercise ? exercises.has(c.exercise) : muscles.includes(c.muscle), `careful: "${c.exercise || c.muscle}" is not known.`);
    expect(c.until <= offsetDay(end, 29), `careful: ${c.until} is more than four weeks away.`);
  }
  if (raw.next) expect(titles.has(raw.next.title), `next: "${raw.next.title}" is not a workout in the log.`);
  for (const key of ['facts', 'learned']) {
    const rows = raw[key] || [];
    expect(rows.length <= 15, `${key}: keep the 15 most useful.`);
    expect(rows.every((r) => wording(r?.text, 200) && validDate(r.since)), `${key}: each entry needs a text of 200 characters at most and a since date.`);
  }
  if (problems.length) return { problems };
  return { notes: {
    weeks: [{ end, verdict: week.verdict, notes, food: hints.map((hint) => ({ do: hint.do, why: hint.why })) }, ...clean.weeks.slice(1, KEEP_WEEKS)
      .map((w, i) => (i ? w : judged(w, source)))],
    focus: clean.focus, careful: clean.careful.filter((c) => c.until > end),
    ...(raw.next && { next: { title: raw.next.title, since: offsetDay(end, 1) } }),
    facts: clean.facts, learned: clean.learned,
  } };
}
