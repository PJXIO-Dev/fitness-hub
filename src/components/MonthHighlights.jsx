import React, { useState } from 'react';
import { ChevronDown, Flame, Share2, Trophy } from 'lucide-react';
import { fmtDay, isNum, nf, parseDay } from '../lib/fitness.js';

const labels = ['Weight', 'Estimated 1RM', 'Set volume'];

// Keep each exercise's best set for each metric. Older recorded PRs can predate
// the detailed workout log, so they also count toward the comparison.
export function monthRecords(rows, prs, month) {
  const byExercise = new Map();
  function consider(name, date, set, recorded = false) {
    if (!name || !date || date.slice(0, 7) > month) return;
    const { weightKg, reps } = set;
    if (!isNum(weightKg) || weightKg <= 0) return;
    if (!byExercise.has(name)) byExercise.set(name, { before: [], during: [] });
    const history = byExercise.get(name);
    const target = date.startsWith(month) ? history.during : history.before;
    const hasReps = isNum(reps) && reps > 0;
    const estimate = reps === 1 ? weightKg : weightKg * (1 + reps / 30);
    const values = [weightKg, hasReps ? estimate : null, hasReps ? weightKg * reps : null];
    values.forEach((value, i) => {
      if (value == null) return;
      const previous = target[i];
      if (!previous || value > previous.value || (value === previous.value && recorded)) {
        target[i] = { value, date, weightKg, reps, recorded: recorded && i === 0 };
      }
    });
  }
  for (const pr of prs) consider(pr.exercise, pr.date, pr, true);
  for (const w of rows) {
    for (const exercise of w.exercises || []) {
      for (const set of exercise.sets || []) consider(exercise.name, w.date, set);
    }
  }
  const records = [];
  for (const [name, { before, during }] of byExercise) {
    const bests = during.map((best, index) => best && ({
      ...best,
      label: labels[index],
      improved: before[index] ? best.value > before[index].value : best.recorded,
    })).filter(Boolean);
    if (bests.length) records.push({ name, bests, count: bests.filter((b) => b.improved).length });
  }
  return records.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function WorkoutDays({ month, workouts }) {
  const first = parseDay(month.date);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = new Set(workouts.map((w) => Number(w.date.slice(-2))));
  const [day, setDay] = useState(null);
  return (
    <>
      <h3><Flame size={19} /> Workout days · {days.size}</h3>
      <div className="workout-calendar">
        {['M','T','W','T','F','S','S'].map((letter, i) => <b key={i}>{letter}</b>)}
        {Array.from({ length }, (_, i) => {
          const n = i + 1;
          const style = n === 1 ? { gridColumnStart: offset + 1 } : undefined;
          return days.has(n) ? (
            <button key={n} style={style} aria-pressed={day === n}
              aria-label={`Workouts on ${fmtDay(month.date.slice(0, 8) + String(n).padStart(2, '0'))}`}
              onClick={() => setDay(day === n ? null : n)}>{n}</button>
          ) : <span style={style} key={n}>{n}</span>;
        })}
      </div>
      {workouts.filter((w) => Number(w.date.slice(-2)) === day).map((w) => (
        <p key={w.id}>{fmtDay(w.date)} · {w.title}</p>
      ))}
    </>
  );
}

export function ShareReport({ title, text }) {
  const [status, setStatus] = useState('');
  async function share() {
    setStatus('');
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus('Copied');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Select and copy');
    }
  }
  return (
    <>
      <button className="share-report" type="button" onClick={share}><Share2 size={17} /> Share report</button>
      {status === 'Copied' && <p role="status">Report copied.</p>}
      {status === 'Select and copy' && <textarea aria-label="Copy this report" readOnly value={text} onFocus={(e) => e.target.select()} />}
    </>
  );
}

export default function MonthHighlights({ rows, prs, month, summaryText }) {
  const [expanded, setExpanded] = useState(false);
  const prefix = month.date.slice(0, 7);
  const workouts = rows.filter((w) => w.date.startsWith(prefix));
  const results = monthRecords(rows, prs, prefix);
  const total = results.reduce((sum, record) => sum + record.count, 0);
  const visible = expanded ? results : results.slice(0, 3);
  if (!results.length && !workouts.length) return null;
  return (
    <div className="highlights">
      {results.length > 0 && (
        <>
          <h3><Trophy size={19} /> Personal records</h3>
          <p>{total} records · {results.length} exercises. Gold marks a saved weight record or a new best over earlier logs.</p>
          {visible.map(({ name, bests, count }) => (
            <details key={name} className="exercise-bests">
              <summary>
                <b>{name}</b>
                {count > 0 && <span><Trophy size={14} /> {count}</span>}
                <ChevronDown size={16} />
              </summary>
              {bests.map((b) => (
                <div className="best-line" key={b.label}>
                  <div>{b.improved && <Trophy size={13} />}{b.label}</div>
                  <b>{nf(b.value, 2)} kg</b>
                  <small>{fmtDay(b.date)} · {nf(b.weightKg, 2)} kg {isNum(b.reps) && `× ${nf(b.reps)}`}</small>
                </div>
              ))}
            </details>
          ))}
          {results.length > 3 && (
            <button className="show-records" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show less' : `See ${results.length - 3} more exercises`}
            </button>
          )}
          <p>Estimated 1RM uses the Epley formula. Set volume is weight × reps.</p>
        </>
      )}
      {workouts.length > 0 && <WorkoutDays month={month} workouts={workouts} />}
      <ShareReport title={month.title} text={`Fitness Hub · ${month.title}\n${summaryText}\n${total} personal records`} />
    </div>
  );
}
