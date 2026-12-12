import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from './Card.jsx';
import MuscleMap from './MuscleMap.jsx';
import MonthHighlights, { ShareReport } from './MonthHighlights.jsx';
import { fmtDay, isNum, nf, parseDay } from '../lib/fitness.js';
import { fmtDuration, trainingSummary, muscleSets } from '../lib/insights.js';

const metrics = [
  { key: 'sessions', label: 'Workouts', format: nf },
  { key: 'minutes', label: 'Duration', format: fmtDuration },
  { key: 'volumeKg', label: 'Volume', format: (value) => `${nf(value, 1)} kg` },
  { key: 'sets', label: 'Sets', format: nf },
];

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function summarize(rows) {
  if (!rows.length) return null;
  const summary = trainingSummary(rows);
  if (!rows.every((w) => isNum(w.durationMin))) summary.minutes = null;
  if (!rows.every((w) => isNum(w.volumeKg))) summary.volumeKg = null;
  if (!rows.every((w) => w.exercises?.length && w.exercises.every((e) => Array.isArray(e.sets)))) summary.sets = null;
  return summary;
}

function Summary({ current, previous }) {
  return (
    <dl className="report-stats">
      {metrics.map(({ key, label, format }) => {
        const value = current?.[key];
        const prior = previous?.[key];
        const delta = isNum(value) && isNum(prior) ? value - prior : null;
        const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;
        return (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{isNum(value) ? format(value) : '–'}</dd>
            {delta !== null && (
              <dd className="report-delta">
                <Icon size={15} aria-hidden="true" />
                {delta > 0 ? '+' : delta < 0 ? '−' : ''}{format(Math.abs(delta))}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

function summaryText(summary) {
  return metrics.filter((m) => isNum(summary?.[m.key]))
    .map((m) => `${m.label} · ${m.format(summary[m.key])}`).join('\n');
}

function MonthlyReport({ rows, end, prs }) {
  const [metric, setMetric] = useState(metrics[0]);
  const [selected, setSelected] = useState(null);
  const months = Array.from({ length: 13 }, (_, i) => {
    const start = new Date(end.getFullYear(), end.getMonth() + i - 12, 1);
    const date = dateKey(start);
    const month = date.slice(0, 7);
    const workouts = rows.filter((w) => w.date.startsWith(month));
    return {
      date, summary: summarize(workouts),
      title: fmtDay(date, { month: 'long', year: 'numeric' }),
      short: fmtDay(date, { month: 'narrow' }),
    };
  });
  const chart = months.slice(1);
  const index = chart.findIndex((m) => m.date === selected);
  const active = index < 0 ? chart.length - 1 : index;
  const month = chart[active];
  const previous = months[active];
  const value = month.summary?.[metric.key];
  const max = Math.max(1, ...chart.map((m) => m.summary?.[metric.key] || 0));

  return (
    <Card className="report">
      <div className="report-month">
        <button aria-label="Previous month" disabled={!active} onClick={() => setSelected(chart[active - 1].date)}>
          <ChevronLeft size={20} />
        </button>
        <h2 aria-live="polite">{month.title}</h2>
        <button aria-label="Next month" disabled={active === chart.length - 1} onClick={() => setSelected(chart[active + 1].date)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="report-total" aria-live="polite">
        {isNum(value) ? metric.format(value) : '–'} <small>{metric.label}</small>
      </div>
      <div className="month-bars" role="group" aria-label="Select report month">
        {chart.map((m, i) => {
          const amount = m.summary?.[metric.key];
          return (
            <button key={m.date} onClick={() => setSelected(m.date)} aria-pressed={active === i}
              aria-label={`${m.title}, ${isNum(amount) ? metric.format(amount) : 'no data'} ${metric.label}`}>
              <span>{isNum(amount) && <i style={{ height: `${amount / max * 100}%` }} />}</span>
              {m.short}
            </button>
          );
        })}
      </div>
      <div className="report-switch" role="group" aria-label="Chart metric">
        {metrics.map((item) => (
          <button key={item.key} aria-pressed={metric.key === item.key} onClick={() => setMetric(item)}>{item.label}</button>
        ))}
      </div>
      {month.summary ? (
        <>
          <h3>Monthly summary</h3>
          <p>{previous.summary ? `Change from ${previous.title} · logged totals` : 'No prior month logged'}</p>
          <Summary current={month.summary} previous={previous.summary} />
        </>
      ) : <p>No workouts logged in {month.title}.</p>}
      <MonthHighlights key={month.date} month={month} rows={rows} prs={prs} summaryText={summaryText(month.summary)} />
    </Card>
  );
}

const axes = [
  ['core', 'Core'], ['shoulders', 'Shoulders'], ['arms', 'Arms'],
  ['legs', 'Legs'], ['back', 'Back'], ['chest', 'Chest'],
];

function Radar({ current, previous }) {
  function values(sets) {
    return axes.map(([id]) => (sets[id] || 0) + (id === 'legs' ? sets.calves || 0 : 0));
  }
  const now = values(current);
  const before = values(previous || {});
  const max = Math.max(1, ...now, ...before);
  function point(index, radius) {
    const angle = index * Math.PI / 3;
    return [170 + radius * Math.cos(angle), 122 + radius * Math.sin(angle)];
  }
  const polygon = (series) => series.map((n, i) => point(i, 100 * n / max).join(',')).join(' ');
  return (
    <div>
      <svg className="report-radar" viewBox="0 0 340 246" role="img" aria-label="Working sets by muscle group">
        {[1, 2, 3, 4, 5].map((n) => (
          <polygon key={n} fill="none" stroke="var(--line-strong)" points={polygon(axes.map(() => max * n / 5))} />
        ))}
        {axes.map(([id, label], i) => {
          const [x, y] = point(i, 100);
          const [tx, ty] = point(i, 124);
          return (
            <g key={id}>
              <line x1="170" y1="122" x2={x} y2={y} stroke="var(--line-strong)" />
              <text x={tx} y={ty + 4} textAnchor="middle" fill="var(--ink)">{label}</text>
            </g>
          );
        })}
        {[before, now].map((series, i) => (
          <polygon key={i} points={polygon(series)} fill="currentColor" fillOpacity=".18" stroke="currentColor"
            strokeWidth="2.5" strokeLinejoin="round" color={i ? 'var(--map-color)' : 'var(--muted)'} />
        ))}
        {now.map((n, i) => {
          const [cx, cy] = point(i, 100 * n / max);
          return <circle key={i} cx={cx} cy={cy} r="3.5" fill="var(--map-color)" />;
        })}
      </svg>
      <table className="set-comparison">
        <thead><tr><th>Working sets</th><th>Current</th><th>Previous</th></tr></thead>
        <tbody>
          {axes.map(([id, label], i) => (
            <tr key={id}><th>{label}</th><td>{nf(now[i])}</td><td>{previous ? nf(before[i]) : '–'}</td></tr>
          ))}
        </tbody>
      </table>
      <p>Legs include calves.</p>
    </div>
  );
}

function Distribution({ rows, end }) {
  const [days, setDays] = useState(7);
  const [view, setView] = useState('Comparison');
  const cutoff = (back) => dateKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - back));
  const start = cutoff(days - 1);
  const previousStart = cutoff(2 * days - 1);
  const current = rows.filter((w) => w.date >= start);
  const previous = rows.filter((w) => w.date >= previousStart && w.date < start);
  const sets = muscleSets(current);
  const priorSets = previous.length ? muscleSets(previous) : null;

  return (
    <Card className="report">
      <h2>Muscle distribution</h2>
      <select aria-label="Muscle distribution range" value={days} onChange={(e) => setDays(Number(e.target.value))}>
        {[7, 14, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}
      </select>
      <div className="report-switch" role="group" aria-label="Muscle view">
        {['Comparison', 'Body map'].map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>
        ))}
      </div>
      <p>{fmtDay(start)} – {fmtDay(dateKey(end))} · {previous.length
        ? `vs ${fmtDay(previousStart)} – ${fmtDay(cutoff(days))}`
        : 'No prior period logged'}</p>
      {view === 'Body map'
        ? <MuscleMap sets={sets} />
        : <Radar current={sets} previous={priorSets} />}
      <h3>Period summary</h3>
      <Summary current={summarize(current)} previous={summarize(previous)} />
      <ShareReport key={days} title="Muscle distribution"
        text={[`Fitness Hub · ${fmtDay(start)} – ${fmtDay(dateKey(end))}`, summaryText(summarize(current)),
          ...Object.entries(sets).map(([name, count]) => `${name} · ${count} sets`)].join('\n')} />
    </Card>
  );
}

export default function WorkoutReports({ report, workouts, date, prs }) {
  const end = date ? parseDay(date) : new Date();
  const last = dateKey(end);
  const rows = workouts.filter((w) => w.date && w.date <= last);
  if (!rows.length && !prs.length) return null;
  const first = rows.map((w) => w.date).sort()[0];
  return (
    <>
      {first && <p className="wide-card history-span">
        Workout history starts {fmtDay(first, { month: 'short', day: 'numeric', year: 'numeric' })}.
        {' '}Totals reflect recorded sessions through {fmtDay(last)}.
      </p>}
      <div className="wide-card report-content">
        {report === 'Monthly' ? (
          <MonthlyReport rows={rows} end={end} prs={prs} />
        ) : (
          <Distribution rows={rows} end={end} />
        )}
      </div>
    </>
  );
}
