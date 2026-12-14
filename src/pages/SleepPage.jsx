import React, { useEffect, useState } from 'react';
import { BedDouble, ChartNoAxesColumn, Clock, MoonStar, Sparkles } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import SleepStages from '../components/SleepStages.jsx';
import { sleepFileNights, stageNights, stages } from '../lib/stages.js';
import Note from '../components/Note.jsx';
import { fmtDay, fmtLongDay } from '../lib/fitness.js';
import { duration, sleepReport } from '../lib/sleep.js';
import './sleep.css';

function NightSky() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 190" className="night-sky" preserveAspectRatio="xMaxYMax meet">
      <g fill="#ebf6ff">
        <path d="M227 27a34 34 0 1 0 35 49 37 37 0 0 1-35-49Z" />
        {[[142,67,4],[191,25,3],[268,40,5],[242,105,3],[119,108,3]].map(([x,y,r]) =>
          <path key={x} transform={`translate(${x} ${y}) scale(${r})`} d="M0 -1Q0 0 1 0Q0 0 0 1Q0 0 -1 0Q0 0 0 -1" />)}
        {Array.from({length:22}, (_,i) =>
          <circle key={i} cx={107 + (i*47)%190} cy={12 + (i*i*23)%114} r={i%2 ? 1 : .65} opacity=".65" />)}
      </g>
      <path fill="#98baff" opacity=".34" d="M0 190 Q95 176 149 128 T300 117 V190Z" />
      <path fill="#283f78" d="M0 190 Q75 132 165 151 T300 103 V190Z" />
      <path fill="#15274e" d="M0 190 Q91 162 164 175 T300 139 V190Z" />
    </svg>
  );
}

function SleepNotes({ report, note, nights }) {
  const { latest, goal, average, logged, met } = report;
  const tracked = report.days.map(d => nights[d.date]).filter(d => d?.rem != null && d?.deep != null && d?.core != null);
  const stageAvg = id => duration(Math.round(tracked.reduce((sum, d) => sum + d[id], 0) / tracked.length));
  const gap = goal - latest.minutes;
  const difference = goal - average;
  return (
    <Card className="sleep-coach">
      <SectionTitle icon={Sparkles} tone="sleep">Coach notes</SectionTitle>
      {note && <Note text={note} />}
      {latest.minutes != null && (
        <p><b>Latest night</b>
          {gap === 0 ? 'You hit your goal exactly.' :
            `You slept ${duration(Math.abs(gap))} ${gap > 0 ? 'less' : 'more'} than your ${duration(goal)} goal.`}
        </p>
      )}
      {logged.length > 0 && (
        <p><b>Over {report.days.length} days</b>
          You reached your goal on {met} of {logged.length} recorded nights. {difference === 0
            ? 'Your average matched your goal.'
            : `Your average was ${duration(Math.abs(difference))} ${difference > 0 ? 'below' : 'above'} it.`}
        </p>
      )}
      {tracked.length > 0 && (
        <p><b>Stage averages · {tracked.length} {tracked.length === 1 ? 'night' : 'nights'}</b>
          REM {stageAvg('rem')} · Core {stageAvg('core')} · Deep {stageAvg('deep')}
        </p>
      )}
      {logged.length > 0 && (
        <p><b>Tonight</b>
          {difference > 0
            ? `If your wake-up time stays the same, try moving your wind-down routine ${Math.min(30, difference)} minute${difference === 1 ? '' : 's'} earlier.`
            : 'Keep the same sleep window tonight and compare your next few nights.'}
        </p>
      )}
      {!logged.length && !note && <p>No sleep readings in this period. Try a longer range.</p>}
    </Card>
  );
}

function usePublishedSleep() {
  const [nights, setNights] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}sleep.json`, { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => setNights(sleepFileNights(payload)))
      .catch((err) => {
        if (err.name !== 'AbortError') setNights({});
      });
    return () => controller.abort();
  }, []);
  return nights;
}

const stageOrder = ['awake', 'rem', 'core', 'deep'];

function StageTrend({ days, nights }) {
  const rows = days.map((day) => ({ date: day.date, night: nights[day.date] })).filter((row) => row.night);
  if (!rows.length) return null;
  const totalOf = (night) => stageOrder.reduce((sum, id) => sum + (night[id] || 0), 0);
  const max = Math.max(...rows.map((row) => totalOf(row.night)));
  return (
    <Card>
      <SectionTitle icon={ChartNoAxesColumn} tone="sleep" aside={`${rows.length} nights`}>
        Stage trend
      </SectionTitle>
      <div className="stage-trend" aria-hidden="true">
        {days.map(({ date }) => {
          const night = nights[date];
          const total = night ? totalOf(night) : 0;
          return (
            <div key={date} title={night ? `${fmtDay(date)} · asleep ${duration(night.asleep)}` : fmtDay(date)}>
              {night && <b style={{ flex: Math.max(0, max - total) }} />}
              {night && stageOrder.map((id) => night[id] > 0 && (
                <i key={id} style={{ flex: night[id], background: stages.find((s) => s.id === id).color }} />
              ))}
            </div>
          );
        })}
      </div>
      <div className="night-axis" aria-hidden="true">
        {days.map(({ date }, i) => (
          <span key={date}>{days.length === 7 ? fmtDay(date, { weekday: 'short' }) :
            i % (days.length === 14 ? 2 : 5) === 0 ? Number(date.slice(-2)) : ''}</span>
        ))}
      </div>
      <p className="stage-trend-key">
        {['deep', 'core', 'rem', 'awake'].map((id) => {
          const stage = stages.find((s) => s.id === id);
          return <span key={id}><i style={{ background: stage.color }} />{stage.label}</span>;
        })}
      </p>
    </Card>
  );
}

function History({ report }) {
  const { days, logged, average, goal, met } = report;
  const max = Math.max(goal, ...logged.map(d => d.minutes)) * 1.12;
  return (
    <Card>
      <SectionTitle icon={ChartNoAxesColumn} tone="sleep" aside={fmtDay(days[0].date) + ' – ' + fmtDay(days.at(-1).date)}>
        Sleep trend
      </SectionTitle>
      {logged.length ? <>
        <div className="night-stats">
          <div>Nightly average<strong>{duration(average)}</strong></div>
          <div>Goal reached<strong>{met} / {logged.length} <small>nights</small></strong></div>
        </div>
        <div className="night-plot" aria-hidden="true">
          <div className="sleep-target" style={{ bottom: 100 * goal / max + '%' }} />
          {days.map(({ date, minutes }) => (
            <div key={date} title={fmtDay(date) + ' · ' + duration(minutes)}>
              <span className={minutes >= goal ? 'reached' : ''} style={{ height: 100 * minutes / max + '%' }} />
            </div>
          ))}
        </div>
        <div className="night-axis" aria-hidden="true">
          {days.map(({date}, i) => (
            <span key={date}>{days.length === 7 ? fmtDay(date, { weekday: 'short' }) :
              i % (days.length === 14 ? 2 : 5) === 0 ? Number(date.slice(-2)) : ''}</span>
          ))}
        </div>
        <p className="night-key">{duration(goal)} goal · {logged.length} nights logged</p>
      </> : <p>No readings in this period.</p>}
    </Card>
  );
}

export default function SleepPage({ data, savedStages, updateStages }) {
  const [count, setCount] = useState(7);
  const [selected, select] = useState(null);
  const published = usePublishedSleep();
  const nights = stageNights(data, savedStages, published);
  const source = sleepReport(data, 30, nights) ? data : {
    ...data, today: { ...data.today, date: new Date().toLocaleDateString('sv-SE') },
  };
  const history = sleepReport(source, 30, nights);
  const report = count === 30 ? history : sleepReport(source, count, nights);
  const dates = [...new Set([...history.days.map(d => d.date), ...Object.keys(nights)])].sort();
  const date = dates.includes(selected) ? selected : Object.keys(nights).sort().at(-1) || dates.at(-1);
  const total = history.days.find(day => day.date === date)?.minutes;
  const note = data.coach?.sleepNote;
  const { latest, goal, days } = report;
  return (
    <div className="dashboard-grid sleep-page">
      <section className="wide-card night-banner">
        <NightSky />
        <div>
          <h1><MoonStar size={18} /> Sleep</h1>
          <p>{fmtLongDay(latest.date)}</p>
          <strong>{latest.minutes ? duration(latest.minutes) : 'No reading'}</strong>
          <p>Sleep goal · {duration(goal)}</p>
        </div>
      </section>
      <SleepStages date={date} dates={dates} select={select} total={total}
        nights={nights} saved={savedStages} update={updateStages} />
      <div className="wide-card night-range" role="group" aria-label="Sleep history range">
        {[7,14,30].map(n => <button key={n} aria-pressed={n === count} onClick={() => setCount(n)}>{n} days</button>)}
      </div>
      <StageTrend days={report.days} nights={nights} />
      <History report={report} />
      <SleepNotes report={report} note={note} nights={nights} />
      <Card className="wide-card">
        <SectionTitle icon={Clock} tone="sleep">Nightly log</SectionTitle>
        <ul className="night-log">
          {days.slice().reverse().map(({ date, minutes }) => (
            <li key={date}>
              <time dateTime={date}>
                {fmtDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}
                {nights[date] && <small className="stage-marker">Stages</small>}
              </time>
              {minutes != null ? <>
                <b>{duration(minutes)}</b>
                <span className={minutes >= goal ? 'reached' : ''}>
                  {minutes === goal ? 'On goal' : (minutes > goal ? '+' : '−') + duration(Math.abs(minutes - goal))}
                </span>
              </> : <small>Not logged</small>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
