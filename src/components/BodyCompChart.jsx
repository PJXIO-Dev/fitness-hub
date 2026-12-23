import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from './Card.jsx';
import { axisTicks } from '../lib/axis.js';
import { fmtDay, nf, parseDay } from '../lib/fitness.js';

const isScanned = (src) => typeof src === 'string' && /inbody/i.test(src);

function BodyTooltip({ active, payload, unit, digits }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-xs text-surface shadow-lg">
      <div className="opacity-70">
        {fmtDay(p.date, { year: 'numeric', month: 'short', day: 'numeric' })}
        {' · '}
        {isScanned(p.source) ? `${p.source} scan` : 'manual entry'}
      </div>
      <div className="font-display font-bold tabular-nums">
        {nf(payload[0].value, digits)} {unit}
      </div>
    </div>
  );
}

// Filled dot = InBody scan, hollow dot = manual entry
function SourceDot({ cx, cy, payload, color }) {
  if (cx == null || cy == null || !payload) return null;
  const scanned = isScanned(payload.source);
  return (
    <circle
      cx={cx}
      cy={cy}
      r={scanned ? 4 : 4.5}
      fill={scanned ? color : 'var(--surface)'}
      stroke={color}
      strokeWidth={2}
    />
  );
}

/**
 * Body-composition trend chart. Same look as ChartCard, but the x-axis is a time
 * scale (entries are sparse and irregularly spaced) and dots show the source.
 * data: [{ date: 'YYYY-MM-DD', value: number, source: string }]
 */
export default function BodyCompChart({ title, icon: Icon, data, color, unit = '', digits = 1, height = 170 }) {
  const gid = `bc-${useId().replace(/:/g, '')}`;
  const rows = (data || [])
    .filter((d) => d && d.date && typeof d.value === 'number' && Number.isFinite(d.value))
    .map((d) => ({ ...d, t: parseDay(d.date).getTime() }))
    .sort((a, b) => a.t - b.t);
  if (!rows.length) return null;
  const last = rows[rows.length - 1];
  const prev = rows.length > 1 ? rows[rows.length - 2] : null;
  const ticks = axisTicks(rows.map((d) => d.value));
  const change = prev ? last.value - prev.value : null;

  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-tight">
            {Icon && <Icon className="h-4 w-4" style={{ color }} strokeWidth={2.4} />}
            {title}
          </h3>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-display text-2xl font-extrabold tabular-nums tracking-tight">
              {nf(last.value, digits)}
            </span>
            <span className="text-xs font-medium text-muted">{unit}</span>
          </div>
        </div>
        {change != null && Number(change.toFixed(digits)) !== 0 && (
          <div className="text-end" title={'Change since ' + fmtDay(prev.date)}>
            <span className="text-xs font-semibold tabular-nums text-muted">
              {change > 0 ? '▲' : change < 0 ? '▼' : ''} {nf(Math.abs(change), digits)} {unit}
            </span>
          </div>
        )}
      </div>
      <div className="text-ink" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: -5, bottom: 0 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.1} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}
              tick={{ fill: 'var(--muted)', fontSize: 11, opacity: 1 }}
              axisLine={false}
              tickLine={false}
              minTickGap={32}
              tickMargin={8}
            />
            <YAxis
              domain={[ticks[0], ticks.at(-1)]}
              ticks={ticks}
              interval={0}
              tick={{ fill: 'var(--muted)', fontSize: 11, opacity: 1 }}
              axisLine={false}
              tickLine={false}
              width={45}
              tickFormatter={(v) => nf(v, 2)}
            />
            <Tooltip cursor={{ stroke: color, strokeOpacity: 0.25 }} content={<BodyTooltip unit={unit} digits={digits} />} />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2.4}
              fill={`url(#${gid})`}
              dot={<SourceDot color={color} />}
              activeDot={{ r: 5, strokeWidth: 0, fill: color }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
