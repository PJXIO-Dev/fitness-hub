import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, ChevronDown, Clock, Dumbbell, Trophy, Weight } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import ChartCard from '../components/ChartCard.jsx';
import { fmtDay, hasItems, nf, parseDay } from '../lib/fitness.js';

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
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-mint/70 text-ink dark:bg-emerald-400/10 dark:text-emerald-200">
          <span className="text-[10px] font-semibold uppercase leading-none tracking-wider opacity-70">
            {parseDay(w.date).toLocaleDateString('en-US', { month: 'short' })}
          </span>
          <span className="font-display text-lg font-extrabold leading-tight">{parseDay(w.date).getDate()}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-[15px] font-bold tracking-tight">{w.title}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted dark:text-[#8d9a94]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {w.durationMin} min
            </span>
            <span className="inline-flex items-center gap-1">
              <Weight className="h-3 w-3" /> {nf(w.volumeKg)} kg
            </span>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted transition-transform dark:text-[#8d9a94] ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-black/[0.06] px-5 pb-5 pt-4 dark:border-white/[0.08]">
              {(w.exercises || []).map((ex) => (
                <div key={ex.name}>
                  <div className="text-sm font-semibold">{ex.name}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(ex.sets || []).map((s, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-black/[0.04] px-2 py-1 text-xs font-medium tabular-nums dark:bg-white/[0.07]"
                      >
                        {s.weightKg > 0 ? `${nf(s.weightKg, 1)} kg` : 'BW'} × {s.reps}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

export default function TrainingPage({ data }) {
  const { workouts, prs, trends } = data;
  const weekly = trends?.weeklyVolume;

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Training</h1>
        {hasItems(workouts) && (
          <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">
            {workouts.length} sessions in the last 14 days
          </p>
        )}
      </div>

      {hasItems(weekly) && (
        <ChartCard
          title="Weekly volume"
          icon={BarChart3}
          data={weekly}
          xKey="week"
          yKey="volumeKg"
          kind="bar"
          color="#16a34a"
          unit="kg"
          showDelta={false}
          latestLabel="this week so far"
          height={170}
        />
      )}

      {hasItems(prs) && (
        <Card>
          <SectionTitle icon={Trophy} aside="personal records">
            PRs
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {prs.map((p) => (
              <div key={p.exercise} className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
                <div className="truncate text-xs font-medium text-muted dark:text-[#8d9a94]">{p.exercise}</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-xl font-extrabold tabular-nums tracking-tight">
                    {nf(p.weightKg, 1)}
                  </span>
                  <span className="text-xs text-muted dark:text-[#8d9a94]">kg × {p.reps}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted dark:text-[#8d9a94]">{fmtDay(p.date)}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {hasItems(workouts) && (
        <div className="space-y-3">
          <SectionTitle icon={Dumbbell} aside="tap to expand">
            Recent workouts
          </SectionTitle>
          {[...workouts]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((w) => (
              <WorkoutCard key={w.id} w={w} />
            ))}
        </div>
      )}
    </div>
  );
}
