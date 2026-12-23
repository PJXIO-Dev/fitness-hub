import React from 'react';
import { ExternalLink } from 'lucide-react';
import { HEVY_RUNS_PAGE, hevyStatus } from '../lib/hevyStatus.js';
import './hevy-status.css';

/** One line that tells an empty day apart from a broken Hevy sync. */
export default function HevyStatus({ hevy, daily, workouts, completed }) {
  if (!hevy) return null;
  const { tone, title, detail } = hevyStatus(hevy, {
    date: daily.date, resting: daily.resting, workouts: workouts.length, completed,
  });
  const problem = tone === 'failed' || tone === 'late';
  return (
    <p className={'hevy-status is-' + tone} role="status">
      <i aria-hidden="true" />
      <b>{title}</b>
      {detail && <span>{detail}</span>}
      {problem && <a href={HEVY_RUNS_PAGE} target="_blank" rel="noreferrer" aria-label="Open the Hevy sync log on GitHub">
        <ExternalLink size={16} aria-hidden="true" />
      </a>}
    </p>
  );
}
