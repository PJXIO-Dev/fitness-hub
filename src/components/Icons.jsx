import React from 'react';
import { CalendarCheck, Flame, HeartPulse, Speech } from 'lucide-react';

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

/**
 * Decorative hero illustration: weight plate, dumbbell and a pulse line.
 * Colours come from theme tokens so the art works on the tinted and the dark panel.
 */
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <svg viewBox="0 0 360 300">
        <defs>
          <linearGradient id="hero-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--art-gold-1)' }} />
            <stop offset="1" style={{ stopColor: 'var(--art-gold-2)' }} />
          </linearGradient>
          <linearGradient id="hero-plate" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--art-plate)', stopOpacity: 0.26 }} />
            <stop offset="1" style={{ stopColor: 'var(--art-plate)', stopOpacity: 0.06 }} />
          </linearGradient>
        </defs>

        <g className="float-slow">
          <circle cx="246" cy="116" r="92" fill="url(#hero-plate)" style={{ stroke: 'var(--art-ring)' }} strokeWidth="2" />
          <circle cx="246" cy="116" r="66" fill="none" style={{ stroke: 'var(--art-plate)' }} strokeOpacity="0.28" strokeWidth="2" />
          <circle
            cx="246"
            cy="116"
            r="40"
            fill="none"
            style={{ stroke: 'var(--art-plate)' }}
            strokeOpacity="0.26"
            strokeWidth="2"
            strokeDasharray="5 9"
          />
          <circle cx="246" cy="116" r="17" style={{ fill: 'var(--art-hole)', stroke: 'var(--art-plate)' }} strokeOpacity="0.3" />
        </g>

        <g className="float">
          <g transform="rotate(-15 150 196)">
            <rect x="64" y="190" width="172" height="12" rx="6" fill="url(#hero-gold)" />
            <rect x="46" y="152" width="26" height="88" rx="10" style={{ fill: 'var(--art-solid)' }} />
            <rect x="76" y="164" width="18" height="64" rx="8" fill="url(#hero-gold)" />
            <rect x="226" y="164" width="18" height="64" rx="8" fill="url(#hero-gold)" />
            <rect x="248" y="152" width="26" height="88" rx="10" style={{ fill: 'var(--art-solid)' }} />
          </g>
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
        <Flame size={20} />
      </span>
      <span className="hero-badge b2">
        <HeartPulse size={20} />
      </span>
    </div>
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
