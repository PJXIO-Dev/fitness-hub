import React from 'react';
import { BicepsFlexed, Trophy } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import MuscleMap from './MuscleMap.jsx';
import { fmtDay, isNum, nf } from '../lib/fitness.js';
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

export function PersonalRecords({ prs = [] }) {
  if (!prs.length) return null;
  const topPr = Math.max(1, ...prs.map((p) => (isNum(p.weightKg) ? p.weightKg : 0)));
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
  );
}
