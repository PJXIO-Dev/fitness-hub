import React from 'react';
import { motion } from 'framer-motion';
import { isNum, nf, pct } from '../lib/fitness.js';

/**
 * Concentric activity rings with a legend.
 * rings: [{ key, label, icon, tone, color, value, goal, unit, digits }]
 */
export default function ActivityRings({ rings, size = 220 }) {
  const shown = rings.filter(Boolean);
  const stroke = Math.max(9, Math.round(size * 0.06));
  const gap = Math.max(4, Math.round(size * 0.02));
  const center = size / 2;
  const ratios = shown.map((r) => (isNum(r.value) && isNum(r.goal) && r.goal > 0 ? Math.min(1, r.value / r.goal) : 0));
  const scored = shown.filter((r, i) => isNum(r.value) && isNum(r.goal) && r.goal > 0);
  const overall = scored.length
    ? Math.round((scored.reduce((t, r) => t + Math.min(100, pct(r.value, r.goal)), 0) / scored.length))
    : null;

  return (
    <div className="rings-card">
      <div className="rings">
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Daily goal rings">
          {shown.map((ring, i) => {
            const radius = center - stroke / 2 - i * (stroke + gap);
            const circumference = 2 * Math.PI * radius;
            const offset = circumference * (1 - ratios[i]);
            return (
              <g key={ring.key}>
                <circle cx={center} cy={center} r={radius} strokeWidth={stroke} className="ring-track" />
                {ratios[i] > 0 && (
                  <motion.circle
                    cx={center}
                    cy={center}
                    r={radius}
                    strokeWidth={stroke}
                    stroke={ring.color}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: offset }}
                    transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.08 * i }}
                  />
                )}
              </g>
            );
          })}
        </svg>
        <div className="rings-center">
          <div>
            <b>{overall == null ? '–' : `${overall}%`}</b>
            <small>
              {overall == null ? (
                'no data yet'
              ) : (
                <>
                  <span className="long">of daily goals</span>
                  <span className="short">of goals</span>
                </>
              )}
            </small>
          </div>
        </div>
      </div>

      <ul className="ring-legend">
        {shown.map((ring) => {
          const Icon = ring.icon;
          const hasValue = isNum(ring.value);
          const hasGoal = isNum(ring.goal) && ring.goal > 0;
          return (
            <li key={ring.key} className="ring-row">
              <span className={`chip-icon sm tone-${ring.tone}`}>
                {Icon && <Icon size={16} strokeWidth={2.3} aria-hidden="true" />}
              </span>
              <span className="ring-label">
                <b>{ring.label}</b>
                <span>
                  {hasValue ? nf(ring.value, ring.digits ?? 0) : '–'}
                  {hasGoal ? ` / ${nf(ring.goal, ring.digits ?? 0)} ${ring.unit}` : ` ${ring.unit}`}
                </span>
              </span>
              <span className="ring-value" style={{ color: ring.color }}>
                {hasValue && hasGoal ? `${Math.round(pct(ring.value, ring.goal))}%` : '–'}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
