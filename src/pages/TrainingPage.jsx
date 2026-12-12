import React, { useState } from 'react';
import {
  BarChart3,
  BicepsFlexed,
  CalendarDays,
  ChevronDown,
  Clock,
  Dumbbell,
  Layers,
  Timer,
  Trophy,
  Weight,
} from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import ChartCard from '../components/ChartCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import MuscleMap from '../components/MuscleMap.jsx';
import Tile from '../components/Tile.jsx';
import { fmtDay, hasItems, isNum, nf, parseDay } from '../lib/fitness.js';
import { fmtDuration, muscleSets, setsOf, trainingSummary, weeklySessions, workoutGroups } from '../lib/insights.js';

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
        <span className="date-badge" aria-hidden="true">
          <small>{d.toLocaleDateString('en-US', { month: 'short' })}</small>
          <b>{d.getDate()}</b>
        </span>
        <span className="min-w-0">
          <span className="workout-title block font-display">{w.title}</span>
          <span className="workout-meta">
            {isNum(w.durationMin) && (
              <span>
                <Clock size={13} /> {fmtDuration(w.durationMin)}
              </span>
            )}
            {isNum(w.volumeKg) && (
              <span>
                <Weight size={13} /> {nf(w.volumeKg)} kg
              </span>
            )}
            {sets > 0 && (
              <span>
                <Layers size={13} /> {sets} sets
              </span>
            )}
          </span>
          {!!groups.length && (
            <span className="workout-chips">
              {groups.map((g) => (
                <span key={g.id} className="chip">
                  {g.label} · {g.sets}
                </span>
              ))}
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
                      {marker && <small className="set-marker">{marker}</small>}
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
      <div className="consistency">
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
      <p className="mt-3 text-xs text-muted">One square per logged session. Weeks with three or more are highlighted.</p>
    </Card>
  );
}

export default function TrainingPage({ data, workoutId }) {
  const { workouts = [], prs = [], trends } = data;
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));
  const summary = trainingSummary(workouts);
  const weeks = weeklySessions(workouts, data.today?.date);
  const sets = muscleSets(workouts);
  const maxVolume = Math.max(1, ...sorted.map((w) => (isNum(w.volumeKg) ? w.volumeKg : 0)));
  const weekly = trends?.weeklyVolume;
  const topPr = Math.max(1, ...prs.map((p) => (isNum(p.weightKg) ? p.weightKg : 0)));

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <div className="heading-title">
          <span className="heading-icon" aria-hidden="true">
            <Dumbbell size={26} strokeWidth={2.2} />
          </span>
          <div>
            <h1>Training</h1>
            <p>Session history, muscle groups and personal records.</p>
          </div>
        </div>
      </header>

      {hasItems(workouts) && (
        <Card className="wide-card training-totals">
          <div className="tiles">
            <Tile icon={Dumbbell} tone="move" label="Sessions" value={nf(summary.sessions)} sub="logged in total" />
            <Tile
              icon={Weight}
              tone="fuel"
              label="Volume lifted"
              value={nf(summary.volumeKg)}
              unit="kg"
              sub={`avg ${nf(summary.avgVolumeKg)} kg per session`}
            />
            <Tile
              icon={Timer}
              tone="sleep"
              label="Time under the bar"
              value={fmtDuration(summary.minutes) || '–'}
              sub={`avg ${fmtDuration(summary.avgMinutes)} per session`}
            />
            <Tile icon={Layers} tone="protein" label="Working sets" value={nf(summary.sets)} sub="across all exercises" />
          </div>
        </Card>
      )}

      {hasItems(workouts) ? (
        <div className="workout-log space-y-3">
          <SectionTitle icon={Dumbbell} tone="move" aside="tap a session to expand">
            Recent workouts
          </SectionTitle>
          {sorted.some((w) => (w.exercises || []).some((e) => (e.sets || []).some((st) => st.type === 'warmup'))) && (
            <p className="set-legend">
              <span className="set-marker">W</span> = warm-up set (dashed)
            </p>
          )}
          {sorted.map((w) => (
            <WorkoutCard selected={!!workoutId && workoutId === w.id} key={w.id} w={w} maxVolume={maxVolume} />
          ))}
        </div>
      ) : (
        <Card className="wide-card">
          <EmptyState icon={Dumbbell} title="No sessions logged yet">
            Workouts appear here as soon as they are added to your data file.
          </EmptyState>
        </Card>
      )}

      <div className="side-stack">
        <Consistency weeks={weeks} />

        {hasItems(workouts) && (
          <Card>
            <SectionTitle icon={BicepsFlexed} tone="accent" aside="working sets">
              Muscle focus
            </SectionTitle>
            <MuscleMap sets={sets} />
          </Card>
        )}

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
            latestLabel="this week so far"
            height={180}
          />
        )}

        {hasItems(prs) && (
          <Card>
            <SectionTitle icon={Trophy} tone="gold" aside="heaviest lifts">
              Personal records
            </SectionTitle>
            <div className="pr-grid">
              {[...prs]
                .sort((a, b) => b.weightKg - a.weightKg)
                .map((p) => (
                  <div key={p.exercise} className="pr-card">
                    <span className="pr-trophy" aria-hidden="true">
                      <Trophy size={16} strokeWidth={2.3} />
                    </span>
                    <div className="pr-name">{p.exercise}</div>
                    <div className="pr-value font-display">
                      {nf(p.weightKg, 1)}
                      <small>kg × {p.reps}</small>
                    </div>
                    <div className="volume-bar" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, (p.weightKg / topPr) * 100)}%`, background: 'var(--carbs)' }} />
                    </div>
                    <div className="pr-date">{fmtDay(p.date, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                  </div>
                ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
