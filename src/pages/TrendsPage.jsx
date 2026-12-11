import React from 'react';
import { Droplets, Footprints, HeartPulse, Moon, Scale } from 'lucide-react';
import ChartCard from '../components/ChartCard.jsx';
import { hasItems, isNum } from '../lib/fitness.js';
import BodyComposition from '../components/BodyComposition.jsx';

export default function TrendsPage({ data }) {
  const { trends, profile, today } = data;
  const t = trends || {};
  const nothing = !['weight', 'sleep', 'restingHr', 'hrv', 'steps'].some((k) => hasItems(t[k]));

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <h1>Trends</h1>
        <p className="mt-1 text-sm text-muted">Last 30 days</p>
      </header>
      {nothing && <p className="px-1 text-sm text-muted">No trend data yet.</p>}
      {hasItems(t.weight) && (
        <ChartCard
          title="Weight"
          icon={Scale}
          data={t.weight}
          color="var(--move)"
          unit="kg"
          digits={1}
          goodWhen="down"
          goal={isNum(profile?.targetWeightKg) ? profile.targetWeightKg : undefined}
          goalLabel="target"
          domain={[
            (min) => Math.floor(Math.min(min, profile?.targetWeightKg ?? min) - 1),
            (max) => Math.ceil(max + 1),
          ]}
        />
      )}
      {hasItems(t.sleep) && (
        <ChartCard title="Sleep" icon={Moon} data={t.sleep} color="var(--sleep)" unit="h" digits={1} domain={[4, 10]} />
      )}
      {hasItems(t.restingHr) && (
        <ChartCard title="Resting heart rate" icon={HeartPulse} data={t.restingHr} color="var(--heart)" unit="bpm" goodWhen="down" />
      )}
      {hasItems(t.hrv) && <ChartCard title="HRV" icon={Droplets} data={t.hrv} color="var(--move)" unit="ms" />}
      {hasItems(t.steps) && (
        <ChartCard
          title="Steps"
          icon={Footprints}
          data={t.steps}
          kind="bar"
          color="var(--move)"
          unit="steps"
          goal={isNum(today?.stepsGoal) ? today.stepsGoal : undefined}
          goalLabel="goal"
          showDelta={false}
        />
      )}
      <BodyComposition />
    </div>
  );
}
