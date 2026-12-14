import React, { useState } from 'react';
import { Droplets, Footprints, HeartPulse, Moon, Scale, TrendingUp } from 'lucide-react';
import BodyComposition from '../components/BodyComposition.jsx';
import ChartCard from '../components/ChartCard.jsx';
import { reportNames } from './ProfilePage.jsx';
import WorkoutReports from '../components/WorkoutReports.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { hasItems, isNum } from '../lib/fitness.js';

const RANGES = [
  { id: 7, label: '7 days' },
  { id: 14, label: '14 days' },
  { id: 30, label: '30 days' },
  { id: 90, label: '90 days' },
];

export default function TrendsPage({ data, section = 'Activity' }) {
  const { trends, profile, today, workouts } = data;
  const t = trends || {};
  const [range, setRange] = useState(30);
  const nothing = !['weight', 'sleep', 'restingHr', 'hrv', 'steps'].some((k) => hasItems(t[k]));
  const longest = Math.max(0, ...['weight', 'sleep', 'restingHr', 'hrv', 'steps'].map((k) => (t[k] || []).length));
  const slice = (series) => (series || []).slice(-range);

  return (
    <div className="dashboard-grid">
      <header className="page-heading">
        <div className="heading-title">
          <span className="heading-icon" aria-hidden="true">
            <TrendingUp size={26} strokeWidth={2.2} />
          </span>
          <h1>{reportNames[section]}</h1>
        </div>
      </header>

      {section === 'Body' ? <BodyComposition /> : section !== 'Activity' ? (
        <WorkoutReports report={section} workouts={workouts || []} date={today?.date} prs={data.prs || []} />
      ) : (
        <>

          {longest > 7 && (
            <div className="wide-card page-heading">
              <div className="range-chips" role="group" aria-label="Time range">
                {RANGES.map((r) => (
                  <button key={r.id} type="button" aria-pressed={range === r.id ? 'true' : undefined} onClick={() => setRange(r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nothing && (
            <div className="wide-card">
              <EmptyState icon={TrendingUp} title="No trend data yet" />
            </div>
          )}

          {hasItems(t.steps) && (
            <ChartCard
              title="Steps"
              icon={Footprints}
              tone="move"
              data={slice(t.steps)}
              kind="bar"
              color="var(--move)"
              unit="steps"
              goal={isNum(today?.stepsGoal) ? today.stepsGoal : undefined}
              goalLabel="goal"
              showDelta={false}
            />
          )}
          {hasItems(t.weight) && (
            <ChartCard
              title="Weight"
              icon={Scale}
              tone="move"
              data={slice(t.weight)}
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
            <ChartCard title="Sleep" icon={Moon} tone="sleep" data={slice(t.sleep)} color="var(--sleep)" unit="h" digits={1} domain={[4, 10]} />
          )}
          {hasItems(t.restingHr) && (
            <ChartCard title="Resting heart rate" icon={HeartPulse} tone="heart" data={slice(t.restingHr)} color="var(--heart)" unit="bpm" goodWhen="down" />
          )}
          {hasItems(t.hrv) && <ChartCard title="HRV" icon={Droplets} tone="water" data={slice(t.hrv)} color="var(--move)" unit="ms" />}
        </>
      )}
    </div>
  );
}
