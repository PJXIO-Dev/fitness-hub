import React, { useState } from 'react';
import { BarChart3, ChevronDown, Clock, Dumbbell, Trophy, Weight } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import ChartCard from '../components/ChartCard.jsx';
import { fmtDay, hasItems, nf, parseDay } from '../lib/fitness.js';

function setLabel(s) {
  const load = s.weightKg > 0 ? `${nf(s.weightKg, 1)} kg` : 'BW';
  if (s.reps != null) return `${load} × ${s.reps}`;
  if (s.distanceMeters != null) {
    return s.distanceMeters >= 1000
      ? `${load} × ${nf(s.distanceMeters / 1000, 2)} km`
      : `${load} × ${nf(s.distanceMeters)} m`;
  }
  if (s.durationSeconds != null) {
    const m = Math.floor(s.durationSeconds / 60);
    const sec = Math.round(s.durationSeconds % 60);
    return `${load} × ${m ? `${m}m ` : ''}${sec}s`;
  }
  return load;
}

function WorkoutCard({ w }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="!p-0 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-5 text-start"
      >
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-tint text-accent">
          <span className="text-[10px] font-semibold uppercase leading-none tracking-wider opacity-70">
            {parseDay(w.date).toLocaleDateString('en-US', { month: 'short' })}
          </span>
          <span className="font-display text-lg font-extrabold leading-tight">{parseDay(w.date).getDate()}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[16px] font-bold tracking-tight">{w.title}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {w.durationMin} min
            </span>
            <span className="inline-flex items-center gap-1">
              <Weight className="h-3 w-3" /> {nf(w.volumeKg)} kg
            </span>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t border-black/[0.06] px-5 pb-5 pt-4 dark:border-white/[0.08]">
          {(w.exercises || []).map((ex) => (
            <div key={ex.name}>
              <div className="text-sm font-semibold">{ex.name}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(ex.sets || []).map((s, i) => {
                  const warmup = s.type === 'warmup';
                  return (
                    <span
                      key={i}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium tabular-nums ${
                        warmup
                          ? 'border border-dashed border-black/20 text-muted dark:border-white/25'
                          : 'bg-black/[0.04] dark:bg-white/[0.07]'
                      }`}
                      title={warmup ? 'Warm-up set' : s.type && s.type !== 'normal' ? s.type : undefined}
                    >
                      {warmup && <span className="text-[10px] font-bold uppercase tracking-wider">W</span>}
                      {!warmup && s.type === 'dropset' && <span className="text-[10px] font-bold uppercase tracking-wider">D</span>}
                      {!warmup && s.type === 'failure' && <span className="text-[10px] font-bold uppercase tracking-wider">F</span>}
                      {setLabel(s)}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function TrainingPage({ data }) {
  const { workouts, prs, trends } = data;
  const weekly = trends?.weeklyVolume;

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <h1>Training</h1>
        {hasItems(workouts) && (
          <p className="mt-1 text-sm text-muted">
            {workouts.length} logged sessions
          </p>
        )}
      </header>

      {hasItems(workouts) && (
        <div className="workout-log space-y-3">
          <SectionTitle icon={Dumbbell} aside="tap to expand">
            Recent workouts
          </SectionTitle>
          {workouts.some((w) => (w.exercises || []).some((e) => (e.sets || []).some((st) => st.type === 'warmup'))) && (
            <p className="-mt-1 text-xs text-muted">
              <span className="font-bold uppercase tracking-wider">W</span> = warm-up set (dashed)
            </p>
          )}
          {[...workouts]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((w) => (
              <WorkoutCard key={w.id} w={w} />
            ))}
        </div>
      )}
      {hasItems(weekly) && (
        <ChartCard
          title="Weekly volume"
          icon={BarChart3}
          data={weekly}
          xKey="week"
          yKey="volumeKg"
          kind="bar"
          color="var(--move)"
          unit="kg"
          showDelta={false}
          latestLabel="this week so far"
          height={170}
        />
      )}

      {hasItems(prs) && (
        <Card>
          <SectionTitle icon={Trophy}>
            Personal records
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {prs.map((p) => (
              <div key={p.exercise} className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
                <div className="text-sm font-medium text-muted">{p.exercise}</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-xl font-extrabold tabular-nums tracking-tight">
                    {nf(p.weightKg, 1)}
                  </span>
                  <span className="text-xs text-muted">kg × {p.reps}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">{fmtDay(p.date)}</div>
              </div>
            ))}
          </div>
        </Card>
      )}


    </div>
  );
}
