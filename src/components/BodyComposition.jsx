import React, { useEffect, useState } from 'react';
import { Activity, Percent, Scale, Sigma } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import BodyCompChart from './BodyCompChart.jsx';
import { fmtDay, isNum, nf } from '../lib/fitness.js';

const isScanned = (src) => typeof src === 'string' && /inbody/i.test(src);
const longDay = (iso) => fmtDay(iso, { year: 'numeric', month: 'short', day: 'numeric' });

function useBodyComp() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}bodycomp.json`, { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d) ? d : Array.isArray(d?.entries)
          ? d.entries.map((e) => (Array.isArray(e) ? Object.fromEntries((d.columns || []).map((c, i) => [c, e[i]])) : e))
          : [];
        setRows(list.filter((e) => e && e.date).sort((a, b) => String(a.date).localeCompare(String(b.date))));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setRows([]);
      });
    return () => controller.abort();
  }, []);
  return rows;
}

function Change({ now, before, unit, digits = 1 }) {
  if (!isNum(now) || !isNum(before)) return <span className="text-xs text-muted">–</span>;
  const d = Number((now - before).toFixed(digits));
  if (d === 0) return <span className="text-xs font-medium text-muted">no change</span>;
  return (
    <span className="text-xs font-semibold tabular-nums text-muted">
      {d > 0 ? '▲' : '▼'} {nf(Math.abs(d), digits)} {unit}
    </span>
  );
}

function LatestScanCard({ rows }) {
  const last = rows[rows.length - 1];
  const prev = rows.length > 1 ? rows[rows.length - 2] : null;
  const metrics = [
    ['weightKg', 'Weight', 'kg'],
    ['muscleMassKg', 'Muscle mass', 'kg'],
    ['bodyFatPct', 'Body fat', '%'],
    ['bodyFatMassKg', 'Body fat mass', 'kg'],
    ['bmi', 'BMI', ''],
    ['visceralFat', 'Visceral fat', ''],
  ].filter(([k]) => isNum(last[k]));
  return (
    <Card className="wide-card">
      <SectionTitle
        icon={Sigma}
        aside={isScanned(last.source) ? `${last.source} scan` : 'manual entry'}
      >
        Latest measurement
      </SectionTitle>
      <p className="-mt-2 mb-4 text-xs text-muted">
        {longDay(last.date)}
        {prev && ` · change since ${longDay(prev.date)} (${isScanned(prev.source) ? 'scan' : 'manual'})`}
      </p>
      <div className="bodycomp-metrics">
        {metrics.map(([k, label, unit]) => (
          <div key={k} className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
            <div className="text-sm font-medium text-muted">{label}</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-xl font-extrabold tabular-nums tracking-tight">{nf(last[k], 1)}</span>
              {unit && <span className="text-xs text-muted">{unit}</span>}
            </div>
            <div className="mt-0.5">{prev && <Change now={last[k]} before={prev[k]} unit={unit} />}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function BodyComposition() {
  const rows = useBodyComp();
  if (!rows || !rows.length) return null;
  const series = (key) => rows.filter((r) => isNum(r[key])).map((r) => ({ date: r.date, value: r[key], source: r.source }));
  return (
    <>
      <div className="wide-card mt-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-[22px] font-bold tracking-tight">Body composition</h2>
          <p className="mt-1 text-sm text-muted">
            {rows.length} entries · {longDay(rows[0].date)} – {longDay(rows[rows.length - 1].date)}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted" aria-label="Chart legend">
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-full bg-muted" /> InBody scan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-full border-2 border-muted" /> Manual entry
          </span>
        </div>
      </div>
      <LatestScanCard rows={rows} />
      <BodyCompChart title="Weight" icon={Scale} data={series('weightKg')} color="var(--move)" unit="kg" />
      <BodyCompChart title="Muscle mass" icon={Activity} data={series('muscleMassKg')} color="var(--protein)" unit="kg" />
      <BodyCompChart title="Body fat" icon={Percent} data={series('bodyFatPct')} color="var(--fat)" unit="%" />
      <BodyCompChart title="Body fat mass" icon={Scale} data={series('bodyFatMassKg')} color="var(--carbs)" unit="kg" />
    </>
  );
}
