import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, Delta } from './Card.jsx';
import { fmtDay, nf } from '../lib/fitness.js';

function ChartTooltip({ active, payload, unit, digits, xKey }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-xs text-surface shadow-lg">
      <div className="opacity-70">{fmtDay(p[xKey])}</div>
      <div className="font-display font-bold tabular-nums">
        {nf(payload[0].value, digits)} {unit}
      </div>
    </div>
  );
}

/**
 * Generic trend card.
 * data: [{ [xKey]: 'YYYY-MM-DD', [yKey]: number }]
 * kind: 'area' | 'bar'
 */
export default function ChartCard({
  title,
  icon: Icon,
  data,
  color,
  unit = '',
  kind = 'area',
  xKey = 'date',
  yKey = 'value',
  digits = 0,
  goal,
  goalLabel,
  goodWhen = 'up',
  domain,
  height = 160,
  showDelta = true,
  latestLabel,
}) {
  const gid = `g-${useId().replace(/:/g, '')}`;
  const last = data[data.length - 1]?.[yKey];
  const first = data[0]?.[yKey];
  const delta = last != null && first != null ? last - first : null;

  const common = {
    data,
    margin: { top: 8, right: 4, left: -5, bottom: 0 },
  };
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.1} />
      <XAxis
        dataKey={xKey}
        tickFormatter={(v) => fmtDay(v)}
        tick={{ fill: 'var(--muted)', fontSize: 11, opacity: 1 }}
        axisLine={false}
        tickLine={false}
        minTickGap={32}
        tickMargin={8}
      />
      <YAxis
        domain={domain || ['auto', 'auto']}
        tick={{ fill: 'var(--muted)', fontSize: 11, opacity: 1 }}
        axisLine={false}
        tickLine={false}
        width={45}
        tickFormatter={(v) => (Math.abs(v) >= 10000 ? `${nf(v / 1000)}k` : nf(v, digits))}
      />
      <Tooltip
        cursor={{ stroke: color, strokeOpacity: 0.25 }}
        content={<ChartTooltip unit={unit} digits={digits} xKey={xKey} />}
      />
      {goal != null && (
        <ReferenceLine
          y={goal}
          stroke={color}
          strokeDasharray="4 4"
          strokeOpacity={0.7}
          label={{ value: goalLabel, position: 'insideTopRight', fill: 'currentColor', fontSize: 10, opacity: 0.6 }}
        />
      )}
    </>
  );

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
              {nf(last, digits)}
            </span>
            <span className="text-xs font-medium text-muted">{unit}</span>
            {latestLabel && (
              <span className="ms-1 text-xs font-medium text-muted">· {latestLabel}</span>
            )}
          </div>
        </div>
        {showDelta && delta != null && (
          <div className="text-end">
            <Delta value={delta} unit={` ${unit}`} goodWhen={goodWhen} digits={digits} />
            <div className="text-[11px] text-muted">
              since {fmtDay(data[0][xKey])}
            </div>
          </div>
        )}
      </div>
      <div className="text-ink" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === 'bar' ? (
            <BarChart {...common}>
              {axes}
              <Bar isAnimationActive={false} dataKey={yKey} fill={color} radius={[6, 6, 2, 2]} maxBarSize={22} />
            </BarChart>
          ) : (
            <AreaChart {...common}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              {axes}
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey={yKey}
                stroke={color}
                strokeWidth={2.4}
                fill={`url(#${gid})`}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: color }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
