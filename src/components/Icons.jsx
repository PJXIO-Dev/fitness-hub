import React from 'react';
import { CalendarCheck, Speech } from 'lucide-react';

/** Brand mark: a solid dumbbell that stays legible at 20 px. */
export function LogoMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="8" y="10.6" width="8" height="2.8" rx="1.4" />
      <rect x="5.4" y="7" width="2.6" height="10" rx="1.3" />
      <rect x="16" y="7" width="2.6" height="10" rx="1.3" />
      <rect x="1.6" y="9" width="2.2" height="6" rx="1.1" />
      <rect x="20.2" y="9" width="2.2" height="6" rx="1.1" />
    </svg>
  );
}

/** Decorative coach illustration: a checklist board with a pulse line. */
export function CoachArt() {
  const rows = [0, 1, 2];
  return (
    <div className="hero-art" aria-hidden="true">
      <svg viewBox="0 0 360 300">
        <defs>
          <linearGradient id="coach-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--art-gold-1)' }} />
            <stop offset="1" style={{ stopColor: 'var(--art-gold-2)' }} />
          </linearGradient>
        </defs>

        <circle cx="180" cy="136" r="106" style={{ fill: 'var(--art-plate)', stroke: 'var(--art-ring)' }} fillOpacity="0.08" strokeWidth="2" />

        <g className="float-slow">
          <rect
            x="114"
            y="46"
            width="132"
            height="180"
            rx="20"
            style={{ fill: 'var(--art-plate)', stroke: 'var(--art-plate)' }}
            fillOpacity="0.16"
            strokeOpacity="0.42"
            strokeWidth="2"
          />
          <rect x="152" y="32" width="56" height="26" rx="9" fill="url(#coach-gold)" />
          {rows.map((i) => (
            <g key={i} transform={`translate(0 ${i * 44})`}>
              <circle cx="142" cy="98" r="9" fill={i === 0 ? 'url(#coach-gold)' : 'none'} style={i === 0 ? undefined : { fill: 'var(--art-plate)', fillOpacity: 0.22 }} />
              <path
                d="M138 98l3 3 5-6"
                fill="none"
                style={{ stroke: i === 0 ? 'var(--on-accent)' : 'var(--on-feature)' }}
                strokeOpacity={i === 0 ? 1 : 0.6}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="160" y="93" width={i === 2 ? 50 : 68} height="10" rx="5" style={{ fill: 'var(--on-feature)' }} fillOpacity="0.3" />
            </g>
          ))}
        </g>

        <path
          d="M10 272 H86 L104 244 L126 296 L148 256 L164 272 H350"
          fill="none"
          style={{ stroke: 'var(--art-line)' }}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />
      </svg>
      <span className="hero-badge b1">
        <Speech size={20} />
      </span>
      <span className="hero-badge b2">
        <CalendarCheck size={20} />
      </span>
    </div>
  );
}
