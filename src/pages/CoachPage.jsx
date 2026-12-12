import React from 'react';
import {
  AlertTriangle,
  BicepsFlexed,
  CalendarCheck,
  ClipboardList,
  Dumbbell,
  Layers,
  Repeat,
  Speech,
  Weight,
} from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { CoachArt } from '../components/Icons.jsx';
import { hasItems, hasObj, nf } from '../lib/fitness.js';
import { MUSCLES, muscleOf, parsePlanLine, parsePrescription } from '../lib/insights.js';

const readingMinutes = (text = '') =>
  Math.max(1, Math.round(text.trim().split(/\s+/).filter(Boolean).length / 200));

export default function CoachPage({ data }) {
  const { coach } = data;
  const flags = coach?.flags || [];
  const review = coach?.weeklyReview;
  const next = coach?.nextWorkout;
  const hasNext = hasObj(next) && (next.title || hasItems(next.exercises));
  const plan = hasItems(next?.exercises)
    ? next.exercises.map((line) => {
        const p = parsePlanLine(line);
        return { ...p, rx: parsePrescription(p.prescription) };
      })
    : [];
  const planGroups = [...new Set(plan.map((p) => muscleOf(p.name)).filter(Boolean))].map(
    (id) => MUSCLES.find((m) => m.id === id)?.label ?? id,
  );
  const totalSets = plan.reduce((t, p) => t + (p.rx.sets || 0), 0);
  const nothing = !hasItems(flags) && !review && !hasNext;

  const lead =
    hasNext && next.title
      ? `Next up: ${next.title}${plan.length ? ` — ${plan.length} exercises, ${totalSets} working sets.` : '.'}`
      : 'Weekly review, watch-outs and the plan for your next session.';

  return (
    <div className="dashboard-grid">
      <section className="hero">
        <div>
          <p className="report-date">
            <Speech size={15} />
            {review ? 'Weekly review' : 'Your coach'}
          </p>
          <h1>Coach</h1>
          <p className="lead">{lead}</p>
          <div className="hero-chips">
            {hasItems(flags) && (
              <span className="hero-chip is-gold">
                <AlertTriangle size={15} />
                {flags.length} to watch
              </span>
            )}
            {review && (
              <span className="hero-chip">
                <ClipboardList size={15} />
                {readingMinutes(review)} min read
              </span>
            )}
            {plan.length > 0 && (
              <span className="hero-chip">
                <CalendarCheck size={15} />
                {plan.length} exercises
              </span>
            )}
          </div>
        </div>
        <CoachArt />
      </section>

      {nothing && (
        <div className="wide-card">
          <EmptyState icon={Speech} title="Nothing from your coach yet">
            Reviews, flags and the next workout plan appear here once they are written into your data file.
          </EmptyState>
        </div>
      )}

      {hasItems(flags) && (
        <Card className="wide-card">
          <SectionTitle icon={AlertTriangle} tone="fuel" aside={`${flags.length} to watch`}>
            Flags
          </SectionTitle>
          <ul className="coach-flags">
            {flags.map((f) => (
              <li key={f} className="flag-item">
                <span className="chip-icon sm tone-fuel" aria-hidden="true">
                  <AlertTriangle size={16} strokeWidth={2.3} />
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {review && (
        <Card className="wide-card quote-card">
          <SectionTitle icon={ClipboardList} aside={`this week · ${readingMinutes(review)} min read`}>
            Weekly review
          </SectionTitle>
          <div className="quote-mark" aria-hidden="true">
            &ldquo;
          </div>
          <p className="reading-text -mt-2">{review}</p>
        </Card>
      )}

      {hasNext && (
        <Card className="wide-card">
          <SectionTitle icon={CalendarCheck} tone="move" aside={plan.length ? `${plan.length} exercises` : undefined}>
            Next workout
          </SectionTitle>
          {next.title && (
            <div className="plan-head">
              <span className="chip-icon lg tone-move" aria-hidden="true">
                <Dumbbell size={22} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <h3 className="plan-title font-display">{next.title}</h3>
                <div className="plan-meta">
                  {totalSets > 0 && (
                    <span>
                      <Layers size={13} /> {totalSets} working sets
                    </span>
                  )}
                  {planGroups.map((label) => (
                    <span key={label} className="chip tone-move">
                      <BicepsFlexed size={12} /> {label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
          {!!plan.length && (
            <ol className="plan-list">
              {plan.map((p, i) => (
                <li key={p.name} className="plan-item">
                  <span className="plan-num">{i + 1}</span>
                  <span className="plan-body">
                    <b>{p.name}</b>
                    {p.rx.parsed ? (
                      <span className="plan-rx">
                        {p.rx.sets != null && (
                          <span className="rx">
                            <Layers size={12} /> {p.rx.sets} sets
                          </span>
                        )}
                        {p.rx.reps && (
                          <span className="rx">
                            <Repeat size={12} /> {p.rx.reps} reps
                          </span>
                        )}
                        {p.rx.kg != null && (
                          <span className="rx">
                            <Weight size={12} /> {nf(p.rx.kg, 1)} kg
                          </span>
                        )}
                        {p.rx.rest && <span className="rx-note">{p.rx.rest}</span>}
                      </span>
                    ) : (
                      <span className="plan-note">{p.prescription}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </div>
  );
}
