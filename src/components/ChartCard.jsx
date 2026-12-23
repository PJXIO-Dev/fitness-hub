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
import { axisTicks } from '../lib/axis.js';
import { fmtDay, isNum, nf } from '../lib/fitness.js';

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
  tone = 'accent',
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
  height = 170,
  showDelta = true,
}) {
  const gid = `g-${useId().replace(/:/g, '')}`;
  const values = data.map((d) => d[yKey]).filter(isNum);
  const latest = data.findLast((d) => isNum(d[yKey]));
  const last = latest?.[yKey];
  const first = values[0];
  const delta = last != null && first != null ? last - first : null;
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

  const ticks = axisTicks(isNum(goal) ? [...values, goal] : values, { zero: kind === 'bar' });
  const thousands = ticks.at(-1) >= 10000;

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
        domain={[ticks[0], ticks.at(-1)]}
        ticks={ticks}
        interval={0}
        tick={{ fill: 'var(--muted)', fontSize: 11, opacity: 1 }}
        axisLine={false}
        tickLine={false}
        width={45}
        tickFormatter={(v) => (thousands && v ? `${nf(v / 1000, 1)}k` : nf(v, 2))}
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
        />
      )}
    </>
  );

  return (
    <Card>
      <div className="chart-head">
        <div>
          <h3 className="chart-title font-display">
            {Icon && (
              <span className={`chip-icon sm tone-${tone}`}>
                <Icon size={17} strokeWidth={2.3} aria-hidden="true" />
              </span>
            )}
            {title}
          </h3>
          <div className="chart-value font-display">
            {nf(last, digits)}
            <small>{unit}</small>
            {latest && <small>· {fmtDay(latest[xKey])}</small>}
          </div>
          {values.length > 1 && (
            <div className="chart-stats">
              <span>
                Avg <b>{nf(mean, digits)}</b>
              </span>
              <span>
                Low <b>{nf(min, digits)}</b>
              </span>
              <span>
                High <b>{nf(max, digits)}</b>
              </span>
              {goal != null && (
                <span>
                  {goalLabel ? goalLabel[0].toUpperCase() + goalLabel.slice(1) : 'Goal'} <b>{nf(goal, digits)}</b>
                </span>
              )}
            </div>
          )}
        </div>
        {showDelta && delta != null && (
          <div className="text-end" title={'Change since ' + fmtDay(data[0][xKey])}>
            <Delta value={delta} unit={` ${unit}`} goodWhen={goodWhen} digits={digits} />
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
