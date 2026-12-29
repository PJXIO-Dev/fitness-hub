import React from 'react';
import { BicepsFlexed, Trophy } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import MuscleMap from './MuscleMap.jsx';
import { fmtDay, nf } from '../lib/fitness.js';
import { muscleSets } from '../lib/insights.js';

export function MuscleFocus({ workouts, sets = muscleSets(workouts) }) {
  if (!Object.values(sets).some(n => n > 0)) return null;
  return (
    <Card>
      <SectionTitle icon={BicepsFlexed} tone="accent" aside="working sets">Muscle focus</SectionTitle>
      <MuscleMap sets={sets} />
    </Card>
  );
}

/** How far a record beat the one before it. Records the sync has no history for say nothing. */
function gain({ weightKg, reps, previous }) {
  if (!previous) return previous === null ? 'First record' : null;
  const kg = weightKg - previous.weightKg;
  if (kg > 0) return `${nf(kg, 2)} kg more than before`;
  const more = reps - previous.reps;
  return `${nf(more)} more ${more === 1 ? 'rep' : 'reps'} than before`;
}

export function PersonalRecords({ prs = [] }) {
  if (!prs.length) return null;
  return (
    <Card>
      <SectionTitle icon={Trophy} tone="gold">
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
                {nf(p.weightKg, 2)}
                <small>kg × {p.reps}</small>
              </div>
              {gain(p) && <div className="pr-gain">{gain(p)}</div>}
              <div className="pr-date">{fmtDay(p.date, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
            </div>
          ))}
      </div>
    </Card>
  );
}
