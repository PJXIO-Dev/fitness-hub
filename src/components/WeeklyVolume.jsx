import React, { useState } from 'react';
import { ChartNoAxesColumn } from 'lucide-react';
import { Card } from './Card.jsx';
import { fmtDay, isNum, nf } from '../lib/fitness.js';

export default function WeeklyVolume({ series }) {
  const weeks = (series ?? []).filter((w) => w.week && isNum(w.volumeKg)).slice(-8);
  const [selection, setSelection] = useState(null);
  const active = weeks.find((w) => w.week === selection) || weeks.at(-1);
  if (!active) return null;
  const max = Math.max(1, ...weeks.map((w) => w.volumeKg));

  return (
    <Card className="weekly">
      <h2><ChartNoAxesColumn size={20} strokeWidth={2.5} /> Weekly volume</h2>
      <div className="weekly-value" aria-live="polite">
        <strong>{nf(active.volumeKg)} <small>kg</small></strong>
        <span>Week of {fmtDay(active.week)}</span>
      </div>
      <div className="volume-chart" role="group" aria-label="Select a training week">
        {weeks.map(({ week, volumeKg }) => (
          <button key={week} type="button" aria-pressed={week === active.week}
            aria-label={`Week of ${fmtDay(week)}, ${nf(volumeKg)} kg`}
            onClick={() => setSelection(week)}>
            <span><i style={{ height: `${100 * volumeKg / max}%` }} /></span>
            <small>{fmtDay(week, { month: 'numeric', day: 'numeric' })}</small>
          </button>
        ))}
      </div>
    </Card>
  );
}
