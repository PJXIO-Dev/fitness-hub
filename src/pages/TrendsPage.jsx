import React from 'react';
import { Droplets, Footprints, HeartPulse, Moon, Scale } from 'lucide-react';
import ChartCard from '../components/ChartCard.jsx';
import { hasItems, isNum } from '../lib/fitness.js';

export default function TrendsPage({ data }) {
  const { trends, profile, today } = data;
  const t = trends || {};
  const nothing = !['weight', 'sleep', 'restingHr', 'hrv', 'steps'].some((k) => hasItems(t[k]));

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight">Trends</h1>
        <p className="mt-1 text-sm text-muted dark:text-[#8d9a94]">Last 30 days</p>
      </div>
      {nothing && <p className="px-1 text-sm text-muted">No trend data yet.</p>}
      {hasItems(t.weight) && (
        <ChartCard
          title="Weight"
          icon={Scale}
          data={t.weight}
          color="#16a34a"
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
        <ChartCard title="Sleep" icon={Moon} data={t.sleep} color="#8b5cf6" unit="h" digits={1} domain={[4, 10]} />
      )}
      {hasItems(t.restingHr) && (
        <ChartCard title="Resting heart rate" icon={HeartPulse} data={t.restingHr} color="#ef4444" unit="bpm" goodWhen="down" />
      )}
      {hasItems(t.hrv) && <ChartCard title="HRV" icon={Droplets} data={t.hrv} color="#14b8a6" unit="ms" />}
      {hasItems(t.steps) && (
        <ChartCard
          title="Steps"
          icon={Footprints}
          data={t.steps}
          kind="bar"
          color="#16a34a"
          unit="steps"
          goal={isNum(today?.stepsGoal) ? today.stepsGoal : undefined}
          goalLabel="goal"
          showDelta={false}
        />
      )}
    </div>
  );
}
