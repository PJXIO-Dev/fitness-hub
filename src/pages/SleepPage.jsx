import React, { useState } from 'react';
import { BedDouble, ChartNoAxesColumn, Clock, MoonStar, Sparkles } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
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

function SleepNotes({ report, note }) {
  const { latest, goal, average, logged, met } = report;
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

export default function SleepPage({ data }) {
  const [count, setCount] = useState(7);
  const report = sleepReport(data, count);
  const note = data.coach?.sleepNote;
  if (!report || !sleepReport(data, 30).logged.length) return (
    <Card>
      <h1 className="font-display text-2xl font-bold">Sleep</h1>
      <EmptyState icon={BedDouble} title="No sleep logged in the past 30 days">
        Sleep trends will appear when the next reading arrives.
      </EmptyState>
      {note && <Note text={note} />}
    </Card>
  );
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
      <div className="wide-card night-range" role="group" aria-label="Sleep history range">
        {[7,14,30].map(n => <button key={n} aria-pressed={n === count} onClick={() => setCount(n)}>{n} days</button>)}
      </div>
      <History report={report} />
      <SleepNotes report={report} note={note} />
      <Card className="wide-card">
        <SectionTitle icon={Clock} tone="sleep">Nightly log</SectionTitle>
        <ul className="night-log">
          {days.slice().reverse().map(({ date, minutes }) => (
            <li key={date}>
              <time dateTime={date}>{fmtDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}</time>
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
