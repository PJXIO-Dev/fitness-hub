import React from 'react';
import { AlertTriangle, ArrowRight, BedDouble, ChevronDown, ClipboardList, Speech } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import Note from '../components/Note.jsx';
import { dailySummary, weeklyRecap } from '../lib/daily.js';
import CoachBrief from '../components/CoachBrief.jsx';
import { hasItems } from '../lib/fitness.js';

export default function CoachPage({ data, plan, daily, nights, onNavigate }) {
  const { coach } = data;
  const flags = coach?.flags || [];
  const review = coach?.weeklyReview?.trim() || weeklyRecap(data, daily.date, nights);
  const summary = dailySummary(data, plan, daily, nights);

  return (
    <div className="dashboard-grid coach-page">
      <CoachBrief daily={daily} summary={summary} onNavigate={onNavigate} />
      {(hasItems(flags) || coach?.todayNote || review) && (
        <Card className="wide-card coach-notes">
          <h2>Coach notes</h2>
          {hasItems(flags) && (
            <details>
              <summary><AlertTriangle size={18} />What to watch ({flags.length})<ChevronDown size={17} /></summary>
              <ul className="coach-flags">
                {flags.map((f, i) => <li key={i}><Note text={f} /></li>)}
              </ul>
            </details>
          )}
          {coach?.todayNote && (
            <details>
              <summary><Speech size={18} />Coach breakdown<ChevronDown size={17} /></summary>
              <Note text={coach.todayNote} />
            </details>
          )}
          {review && (
            <details>
              <summary><ClipboardList size={18} />Weekly review<ChevronDown size={17} /></summary>
              {coach?.weeklyReview?.trim() ? <Note text={review} /> : <p className="whitespace-pre-line text-sm leading-7">{review}</p>}
            </details>
          )}
        </Card>
      )}
      <button className="wide-card sleep-link" onClick={() => onNavigate('sleep')}>
        <BedDouble size={20} />Sleep coach notes<ArrowRight size={18} />
      </button>
    </div>
  );
}
