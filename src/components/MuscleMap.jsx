import React from 'react';
import { MUSCLES } from '../lib/insights.js';

// Curves for the left half of the figure, mirrored along the spine.
const OUTLINE = [
  ['body-head', 'M60 3Q48 3 49 16Q47 18 51 22Q53 30 60 31Z'],
  ['body-base', 'M60 27L54 25L53 31Q52 34 38 38Q27 40 26 56Q22 66 21 77Q16 85 15 100L12 109L13 118L18 121L21 119L19 111L22 109L21 103Q29 92 30 80L37 66Q39 78 43 88L41 104Q36 121 43 151Q44 157 42 165Q38 178 46 199L45 207L39 214Q38 218 50 216L54 212L53 203Q59 174 55 161L57 152Q59 144 59 119L60 116Z'],
];

const LIMBS = [
  ['shoulders', 'M39 38Q27 39 26 57L35 52L43 42Z'],
  ['arms', 'M34 53Q25 56 23 74Q31 75 36 58Z'],
  ['arms', 'M22 76Q17 82 16 101L19 102L28 82L29 76Z'],
  ['arms', 'M29 81L20 102Q28 94 29 81Z'],
  ['calves', 'M47 163Q43 174 49 191L50 200Q53 189 54 174L53 163Z'],
  ['calves', 'M45 162Q38 174 46 194L48 196L45 178Z'],
];
const FRONT_HALF = [
  ...LIMBS,
  ['chest', 'M59 45Q50 40 43 43L35 54Q43 64 58 59Z'],
  ['core', 'M42 61L49 63L48 86L44 81Z'],
  ['core', 'M45 84L50 88L55 104L45 96Z'],
  ['core', 'M51 63L59 61L59 69L51 70Z'],
  ['core', 'M51 72L59 71L59 79L51 80Z'],
  ['core', 'M51 82L59 81L59 90L52 89Z'],
  ['core', 'M53 91L59 92L59 107Z'],
  ['legs', 'M42 104Q36 127 45 148L48 147L45 122Z'],
  ['legs', 'M44 102Q55 116 51 144Q45 138 44 102Z'],
  ['legs', 'M48 105L58 115L57 132Q52 115 48 105Z'],
  ['legs', 'M56 129L52 144L53 150Q57 153 56 129Z'],
];

const BACK_HALF = [
  ...LIMBS,
  ['back', 'M54 32L59 35L59 68L43 44L38 39Z'],
  ['back', 'M45 48L37 56Q42 73 47 81L58 71Z'],
  ['back', 'M49 83L58 73L59 100L52 95Z'],
  ['legs', 'M44 99Q54 93 59 106L58 116Q49 120 41 112Z'],
  ['legs', 'M42 115L48 119L47 149Q39 136 42 115Z'],
  ['legs', 'M50 120L58 118Q59 137 53 149Q50 134 50 120Z'],
  ['calves', 'M47 163Q54 158 55 177Q49 185 47 163Z'],
];

function Figure({ title, half, intensity }) {
  const shade = React.useId();
  const side = (
    <>
      {OUTLINE.map(([cls, d]) => <path key={cls} className={cls} d={d} />)}
      {half.map(([group, d]) => (
        <path key={d} d={d} className="body-seg" style={{
          fill: intensity[group] ? 'var(--map-color)' : 'var(--line-strong)',
          fillOpacity: intensity[group] ? .32 + .68 * intensity[group] : .6,
        }} />
      ))}
      {half.map(([, d]) => <path key={d} d={d} fill={`url(#${shade})`} />)}
    </>
  );
  return (
    <div className="body-figure">
      <svg viewBox="0 0 120 220" role="img" aria-label={`${title} view of trained muscles`}>
        <defs>
          <linearGradient id={shade} x1="0%" y1="0%" x2="100%" y2="20%">
            <stop stopColor="#102239" stopOpacity=".24" />
            <stop offset=".48" stopColor="#fff" stopOpacity=".19" />
            <stop offset="1" stopColor="#102239" stopOpacity=".14" />
          </linearGradient>
        </defs>
        {side}
        <g transform="translate(120 0) scale(-1 1)">{side}</g>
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
        <Figure title="Front" half={FRONT_HALF} intensity={intensity} />
        <Figure title="Back" half={BACK_HALF} intensity={intensity} />
      </div>
      {active.length ? (
        <ul className="muscle-legend">
          {active.map((m) => (
            <li key={m.id} className="muscle-item">
              <i style={{ background: 'var(--map-color)', opacity: 0.35 + 0.65 * intensity[m.id] }} />
              {m.label}
              <span>{sets[m.id]} {sets[m.id] === 1 ? 'set' : 'sets'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">No logged sessions to map yet.</p>
      )}
    </div>
  );
}
