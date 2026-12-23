import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Clock,
  Dumbbell,
  Layers,
  Timer,
  ChevronLeft,
  ChevronRight,
  Weight,
} from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import ChartCard from '../components/ChartCard.jsx';
import HevyStatus from '../components/HevyStatus.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { MuscleFocus, PersonalRecords } from '../components/WorkoutHighlights.jsx';
import Tile from '../components/Tile.jsx';
import { fmtDay, hasItems, isNum, nf, parseDay } from '../lib/fitness.js';
import { dailySummary } from '../lib/daily.js';
import { fmtDuration, setsOf, trainingSummary, weeklySessions, workoutGroups } from '../lib/insights.js';

function loadLabel(s) {
  return s.weightKg > 0 ? `${nf(s.weightKg, 1)} kg` : 'BW';
}

function setMeasure(s) {
  if (s.reps != null) return String(s.reps);
  if (s.distanceMeters != null) {
    return s.distanceMeters >= 1000 ? `${nf(s.distanceMeters / 1000, 2)} km` : `${nf(s.distanceMeters)} m`;
  }
  if (s.durationSeconds != null) {
    const m = Math.floor(s.durationSeconds / 60);
    const sec = Math.round(s.durationSeconds % 60);
    return `${m ? `${m}m ` : ''}${sec}s`;
  }
  return null;
}

function setMarker(s) {
  if (s.type === 'warmup') return 'W';
  if (s.type === 'dropset') return 'D';
  if (s.type === 'failure') return 'F';
  return null;
}

function WorkoutCard({ w, maxVolume, selected }) {
  const [open, setOpen] = useState(selected);
  const button = React.useRef(null);
  React.useEffect(() => {
    if (selected) button.current?.scrollIntoView({ block: 'center' });
  }, [selected]);
  const groups = workoutGroups(w);
  const sets = (w.exercises || []).reduce((t, e) => t + setsOf(e), 0);
  const d = parseDay(w.date);
  return (
    <Card className="workout-card is-interactive">
      <button type="button" ref={button} className="workout-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="date-badge">
          <small>{d.toLocaleDateString('en-US', { month: 'short' })}</small>
          <b>{d.getDate()}</b>
        </span>
        <span className="min-w-0">
          <span className="workout-title block font-display">{w.title}</span>
          {(isNum(w.durationMin) || isNum(w.volumeKg) || sets > 0) && (
            <span className="workout-meta">
              {isNum(w.durationMin) && <span><Clock size={13} aria-hidden="true" /> {fmtDuration(w.durationMin)}</span>}
              {isNum(w.volumeKg) && <span><Weight size={13} aria-hidden="true" /> {nf(w.volumeKg)} kg</span>}
              {sets > 0 && <span><Layers size={13} aria-hidden="true" /> {sets} sets</span>}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="workout-body">
          {!!groups.length && (
            <div className="workout-chips">
              {groups.map(g => <span key={g.id} className="chip">{g.label} · {g.sets}</span>)}
            </div>
          )}
          {(w.exercises || []).map((ex, i) => (
            <div key={`${ex.name}-${i}`}>
              <div className="exercise-name">
                {ex.name}
                <span>{setsOf(ex)} sets</span>
              </div>
              <div className="set-row">
                {(ex.sets || []).map((s, j) => {
                  const marker = setMarker(s);
                  const measure = setMeasure(s);
                  const warmup = s.type === 'warmup';
                  return (
                    <span
                      key={j}
                      className={`set-pill${warmup ? ' is-warmup' : ''}`}
                      title={warmup ? 'Warm-up set' : s.type && s.type !== 'normal' ? s.type : undefined}
                    >
                      {marker && <small className="set-marker" aria-label={warmup ? 'Warm-up' : s.type}>{marker}</small>}
                      {loadLabel(s)}
                      {measure != null && (
                        <>
                          <small>×</small> {measure}
                        </>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
          {isNum(w.volumeKg) && (
            <div>
              <div className="exercise-name">
                Session volume
                <span>{nf(w.volumeKg)} kg</span>
              </div>
              <div className="volume-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, (w.volumeKg / maxVolume) * 100)}%` }} />
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Consistency({ weeks }) {
  if (!weeks.length) return null;
  const max = Math.max(4, ...weeks.map((w) => w.count));
  const total = weeks.reduce((t, w) => t + w.count, 0);
  return (
    <Card>
      <SectionTitle icon={CalendarDays} tone="move" aside={`${total} sessions · ${weeks.length} weeks`}>
        Consistency
      </SectionTitle>
      <div className={'consistency' + (weeks.length <= 6 ? ' has-room' : '')}>
        {weeks.map((w) => (
          <div
            key={w.week}
            className={`consistency-week${w.isCurrent ? ' is-current' : ''}`}
            title={`Week of ${fmtDay(w.week)}: ${w.count} session${w.count === 1 ? '' : 's'}`}
          >
            <div className="consistency-dots" role="img" aria-label={`Week of ${fmtDay(w.week)}: ${w.count} sessions`}>
              {Array.from({ length: max }, (_, j) => {
                const filled = j >= max - w.count;
                return <i key={j} className={filled ? (w.count >= 3 ? 'on strong' : 'on') : ''} />;
              })}
            </div>
            <small>
              <span className="long">{fmtDay(w.week, { month: 'short', day: 'numeric' })}</span>
              <span className="short">{parseDay(w.week).getDate()}</span>
            </small>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function WorkoutHistoryPage({ data, plan, daily, nights, workoutId, hevy }) {
  const { workouts = [], prs = [], trends } = data;
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  const pageSize = 5;
  const months = [...new Set(sorted.map(w => w.date.slice(0, 7)))];
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(() => Math.floor(Math.max(0, sorted.findIndex(w => workoutId && w.id === workoutId)) / pageSize));
  const list = React.useRef(null);
  const filtered = months.includes(month) ? sorted.filter(w => w.date.startsWith(month)) : sorted;
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page, last);
  const start = current * pageSize;
  function turn(next) {
    setPage(next);
    list.current?.scrollIntoView({ block: 'start' });
  }
  const summary = trainingSummary(filtered);
  const weeks = weeklySessions(workouts, data.today?.date);

  const maxVolume = Math.max(1, ...sorted.map((w) => (isNum(w.volumeKg) ? w.volumeKg : 0)));
  const weekly = trends?.weeklyVolume;
  const { readings, completed } = dailySummary(data, plan, daily, nights);


  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <div className="heading-title">
          <span className="heading-icon tone-fuel" aria-hidden="true">
            <Dumbbell size={26} strokeWidth={2.2} />
          </span>
          <h1>Workout history</h1>
        </div>
      </header>

      {hevy && <div className="wide-card">
        <HevyStatus hevy={hevy} daily={daily} workouts={readings.workouts} completed={completed} />
      </div>}

      {hasItems(workouts) && (
        <Card className="wide-card training-totals">
          <div className="history-filter">
            <label htmlFor="history-month">Workout totals</label>
            <select id="history-month" aria-label="Workout month" value={months.includes(month) ? month : ''}
              onChange={e => { setMonth(e.target.value); setPage(0); }}>
              <option value="">All months</option>
              {months.map(key => <option key={key} value={key}>{fmtDay(key + '-01', { month: 'long', year: 'numeric' })}</option>)}
            </select>
          </div>
          <div className="tiles">
            <Tile icon={Dumbbell} tone="move" label="Sessions" value={nf(summary.sessions)} />
            <Tile
              icon={Weight}
              tone="fuel"
              label="Volume lifted"
              value={nf(summary.volumeKg)}
              unit="kg"
            />
            <Tile
              icon={Timer}
              tone="sleep"
              label="Time under the bar"
              value={fmtDuration(summary.minutes) || '–'}
            />
            <Tile icon={Layers} tone="protein" label="Working sets" value={nf(summary.sets)} />
          </div>
        </Card>
      )}

      {hasItems(workouts) ? (
        <div ref={list} className="workout-log space-y-3">
          <div className="history-pages">
            <SectionTitle icon={Dumbbell} tone="move">
              {months.includes(month) ? 'Workouts this month' : 'Recent workouts'}
            </SectionTitle>
            <span aria-live="polite">{start + 1}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}</span>
            <button aria-label="Newer workouts" disabled={!current} onClick={() => turn(current - 1)}><ChevronLeft size={19} /></button>
            <button aria-label="Older workouts" disabled={current === last} onClick={() => turn(current + 1)}><ChevronRight size={19} /></button>
          </div>
          {filtered.slice(start, start + pageSize).map((w) => (
            <WorkoutCard selected={!!workoutId && workoutId === w.id} key={w.id} w={w} maxVolume={maxVolume} />
          ))}
        </div>
      ) : (
        <Card className="wide-card">
          <EmptyState icon={Dumbbell} title="No sessions logged yet" />
        </Card>
      )}

      <div className="side-stack">
        {months.includes(month) && <h2 className="font-display font-semibold">All months</h2>}
        <Consistency weeks={weeks} />

        <MuscleFocus workouts={workouts} />

        {hasItems(weekly) && (
          <ChartCard
            title="Weekly volume"
            icon={BarChart3}
            tone="move"
            data={weekly}
            xKey="week"
            yKey="volumeKg"
            kind="bar"
            color="var(--move)"
            unit="kg"
            showDelta={false}
            height={180}
          />
        )}

        <PersonalRecords prs={prs} />
      </div>
    </div>
  );
}
