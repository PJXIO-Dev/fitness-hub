import React from 'react';

export function Card({ className = '', children, as: Tag = 'section', ...rest }) {
  return (
    <Tag
      className={`rounded-3xl bg-white/90 p-5 shadow-card backdrop-blur dark:bg-[#171d1b]/90 dark:shadow-card-dark ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function SectionTitle({ icon: Icon, children, aside }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-[15px] font-bold tracking-tight">
        {Icon && <Icon className="h-4 w-4 text-muted dark:text-[#8d9a94]" strokeWidth={2.2} />}
        {children}
      </h2>
      {aside && <span className="text-xs font-medium text-muted dark:text-[#8d9a94]">{aside}</span>}
    </div>
  );
}

export function Stat({ label, value, unit, sub, tone, icon: Icon }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted dark:text-[#8d9a94]">
        {Icon && <Icon className="h-3.5 w-3.5" style={{ color: tone }} strokeWidth={2.4} />}
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="font-display text-2xl font-extrabold tabular-nums tracking-tight">{value}</span>
        {unit && <span className="text-xs font-medium text-muted dark:text-[#8d9a94]">{unit}</span>}
      </div>
      {sub && <div className="mt-0.5 text-xs text-muted dark:text-[#8d9a94]">{sub}</div>}
    </div>
  );
}

export function Delta({ value, unit = '', goodWhen = 'up', digits = 0 }) {
  if (value == null || !Number.isFinite(value)) return null;
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return <span className="text-xs font-medium text-muted">no change</span>;
  const up = rounded > 0;
  const good = goodWhen === 'up' ? up : !up;
  return (
    <span
      className={`text-xs font-semibold tabular-nums ${
        good ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
      }`}
    >
      {up ? '▲' : '▼'} {Math.abs(rounded).toLocaleString('en-US')}
      {unit}
    </span>
  );
}
