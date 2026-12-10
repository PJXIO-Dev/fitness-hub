import React from 'react';
import { pct } from '../lib/fitness.js';

export default function Ring({ value, goal, size = 100, stroke = 8, color, children, label }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(100, Math.max(0, pct(value, goal))) / 100;
  return <div className="progress-ring" style={{ width: size }} role="img" aria-label={label}>
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="ring-track"/>
      {ratio > 0 && <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} stroke={color}
        strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1-ratio)}/>}
    </svg>
    <div className="ring-center">{children}</div>
  </div>;
}
