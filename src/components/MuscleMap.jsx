import React from 'react';
import { MUSCLES } from '../lib/insights.js';

// One body outline for both views (viewBox 120 x 220, centre line x = 60).
const OUTLINE = [
  ['body-head', 'M60 7a13 13 0 1 0 0 26a13 13 0 1 0 0-26z'],
  ['body-base', 'M55 29h10l2 14H53z'],
  ['body-base', 'M40 46c0-4 4-6 8-6h24c4 0 8 2 8 6l-1 26c-1 12-4 20-4 28l1 18H43l1-18c0-8-3-16-4-28z'],
  ['body-base', 'M33 52c0-6 14-6 14 0l-3 34-3 32c0 5-10 5-10 0l-3-32z'],
  ['body-base', 'M45 120h14.5l-1 46c0 4-1 6-2 8l-1 28c0 6-10 6-10 0l-1-28c0-2 0-4 0-8z'],
];

// Muscle shapes for the left half; the right half is the same list mirrored.
const SHOULDER = 'M32 54c0-9 15-11 17-2c1 6-2 12-6 14c-6 2-11-3-11-12z';
const UPPER_ARM = 'M32 66h11.5l-1 20H30z';
const FOREARM = 'M30.2 90h11.3l-2 26h-8.8z';
const THIGH = 'M46.5 124H58l-.5 40h-11z';
const CALF = 'M47 174h8.5l-.5 26h-8z';

const FRONT_HALF = [
  ['shoulders', SHOULDER],
  ['chest', 'M47 46h13v27c-6 4-14 2-16-5c-1-8 0-16 3-22z'],
  ['arms', UPPER_ARM],
  ['arms', FOREARM],
  ['legs', THIGH],
  ['calves', CALF],
];
const FRONT_CENTER = [['core', 'M47 78h26l-1 36H48z']];

const BACK_HALF = [
  ['shoulders', SHOULDER],
  ['arms', UPPER_ARM],
  ['arms', FOREARM],
  ['legs', 'M45 102h13.5v18H45.5z'],
  ['legs', THIGH],
  ['calves', CALF],
];
const BACK_CENTER = [['back', 'M44 46h32l-2 50c-6 4-22 4-28 0z']];

function Figure({ title, half, center, intensity }) {
  const segment = ([group, d]) => {
    const t = intensity[group] || 0;
    return (
      <path
        key={`${group}-${d}`}
        d={d}
        className="body-seg"
        style={t > 0 ? { fill: 'var(--accent)', fillOpacity: 0.35 + 0.65 * t } : undefined}
      />
    );
  };
  const outline = (key) => OUTLINE.map(([cls, d]) => <path key={`${key}-${d}`} d={d} className={cls} />);

  return (
    <div className="body-figure">
      <svg viewBox="0 0 120 220" role="img" aria-label={`${title} view of trained muscles`}>
        {outline('l')}
        <g transform="translate(120 0) scale(-1 1)">{outline('r')}</g>
        {half.map(segment)}
        <g transform="translate(120 0) scale(-1 1)">{half.map(segment)}</g>
        {center.map(segment)}
      </svg>
      <span>{title}</span>
    </div>
  );
}

/** Front and back body map shaded by working sets per muscle group. */
export default function MuscleMap({ sets = {} }) {
  const max = Math.max(1, ...Object.values(sets));
  const intensity = {};
  for (const [group, n] of Object.entries(sets)) intensity[group] = n / max;
  const active = MUSCLES.filter((m) => sets[m.id] > 0).sort((a, b) => sets[b.id] - sets[a.id]);

  return (
    <div>
      <div className="body-map">
        <Figure title="Front" half={FRONT_HALF} center={FRONT_CENTER} intensity={intensity} />
        <Figure title="Back" half={BACK_HALF} center={BACK_CENTER} intensity={intensity} />
      </div>
      {active.length ? (
        <ul className="muscle-legend">
          {active.map((m) => (
            <li key={m.id} className="muscle-item">
              <i style={{ background: 'var(--accent)', opacity: 0.35 + 0.65 * intensity[m.id] }} />
              {m.label}
              <span>{sets[m.id]} sets</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">No logged sessions to map yet.</p>
      )}
    </div>
  );
}
