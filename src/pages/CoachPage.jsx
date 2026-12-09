import React from 'react';
import { AlertTriangle, CalendarCheck, ClipboardList, Dumbbell } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import { hasItems, hasObj } from '../lib/fitness.js';

export default function CoachPage({ data }) {
  const { coach } = data;
  const next = coach?.nextWorkout;
  const hasNext = hasObj(next) && (next.title || hasItems(next.exercises));

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Coach</h1>
        <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">Review, plan and watch-outs</p>
      </div>

      {hasItems(coach?.flags) && (
        <Card className="!bg-amber-50/95 dark:!bg-amber-400/[0.08]">
          <SectionTitle icon={AlertTriangle}>Flags</SectionTitle>
          <ul className="space-y-2.5">
            {coach.flags.map((f) => (
              <li key={f} className="flex gap-3 text-[14px] leading-snug">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                {f}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {coach?.weeklyReview && (
        <Card>
          <SectionTitle icon={ClipboardList}>Weekly review</SectionTitle>
          <p className="text-[14.5px] leading-relaxed">{coach.weeklyReview}</p>
        </Card>
      )}

      {hasNext && (
        <Card>
          <SectionTitle icon={CalendarCheck} aside="up next">
            Next workout
          </SectionTitle>
          {next.title && (
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
              <Dumbbell className="h-5 w-5 text-move" strokeWidth={2.4} />
              {next.title}
            </h3>
          )}
          {hasItems(next.exercises) && (
            <ol className="space-y-2">
              {next.exercises.map((e, i) => (
                <li
                  key={e}
                  className="flex items-center gap-3 rounded-2xl bg-black/[0.03] px-3.5 py-3 text-sm dark:bg-white/[0.05]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mint text-xs font-bold text-ink dark:bg-emerald-400/15 dark:text-emerald-200">
                    {i + 1}
                  </span>
                  {e}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </div>
  );
}
