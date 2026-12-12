import React from 'react';
import { isNum } from '../lib/fitness.js';

/** Tiny inline trend line. Renders nothing with fewer than two points. */
export default function Sparkline({ data, color = 'var(--move)', height = 34 }) {
  const pts = (data || []).filter(isNum);
  if (pts.length < 2) return null;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const w = 100;
  const h = height;
  const coords = pts.map((v, i) => [(i / (pts.length - 1)) * w, h - 5 - ((v - min) / span) * (h - 10)]);
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  const id = `spark-${color.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <div className="tile-spark" aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${id})`} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
