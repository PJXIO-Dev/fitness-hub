import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChartNoAxesColumn } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import { fmtDay, fmtLongDay } from '../lib/fitness.js';
import { duration } from '../lib/sleep.js';
import { stages } from '../lib/stages.js';
import './stage-trend.css';

const order = ['deep', 'core', 'rem', 'awake', 'unspecified'].map(id => stages.find(s => s.id === id));
const clock = time => new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function StageDetail({ stage, date, night, average }) {
  const minutes = night?.[stage.id];
  const intervals = night?.timeline?.filter(([id]) => id === stage.id) ?? [];
  return (
    <div className="trend-detail" role="status" aria-atomic="true">
      <div>
        <strong>{stage.label}</strong>
        <time dateTime={date}>{fmtDay(date, { weekday: 'short', month: 'short', day: 'numeric' })}</time>
        <b>{minutes == null ? 'No data' : duration(minutes)}</b>
      </div>
      <p>{minutes == null ? 'Not recorded' : stage.id === 'awake' ? 'Excluded from sleep' :
        Math.round(minutes * 100 / night.asleep) + '% of sleep'}
        {' · '}Avg {duration(average)}</p>
      {intervals.length > 0 && <div className="trend-times">
        {intervals.map(([, start, end]) => <span key={start}>{clock(start)} – {clock(end)}</span>)}
      </div>}
    </div>
  );
}

export default function StageTrend({ days, nights }) {
  const [stageId, setStageId] = useState('deep');
  const [selected, setSelected] = useState(null);
  const chart = useRef(null);
  const detail = useRef(null);
  const available = order.filter(s => days.some(d => nights[d.date]?.[s.id] != null));
  const stage = available.find(s => s.id === stageId) ?? available[0];
  const readings = days.filter(d => nights[d.date]?.[stage?.id] != null);
  const date = days.some(d => d.date === selected) ? selected : readings.at(-1)?.date;

  useLayoutEffect(() => {
    const plot = chart.current;
    const active = plot?.querySelector('[aria-pressed=true]');
    if (!active) return;
    const left = active.offsetLeft;
    if (left < plot.scrollLeft || left + active.offsetWidth > plot.scrollLeft + plot.clientWidth) {
      plot.scrollLeft = left - (plot.clientWidth - active.offsetWidth) / 2;
    }
  }, [date, days.length, stageId]);

  function revealDetail() {
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest' }));
  }

  if (!stage) return null;
  const values = readings.map(d => nights[d.date][stage.id]);
  const average = Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
  // Three equal intervals with readable time labels, even for short awake periods.
  const step = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480].find(n => n * 3 >= Math.max(...values));

  return (
    <Card className="stage-trend" style={{ '--stage': stage.color }}>
      <SectionTitle icon={ChartNoAxesColumn} tone="sleep"
        aside={values.length + (values.length === 1 ? ' night' : ' nights')}>
        Stage trend
      </SectionTitle>
      <div className="trend-picker" role="group" aria-label="Sleep stage">
        {available.map(({ id, label, color }) => (
          <button type="button" key={id} aria-pressed={id === stage.id}
            onClick={() => { setStageId(id); revealDetail(); }}>
            <i style={{ background: color }} />{id === 'unspecified' ? 'Other' : label}
          </button>
        ))}
      </div>
      <div className="trend-chart">
        <div className="trend-axis" aria-hidden="true">
          {[3, 2, 1, 0].map(n => <span key={n}>{duration(n * step)}</span>)}
        </div>
        <div className="trend-bars" ref={chart} role="group" aria-label={stage.label + ' by night'}>
          {days.map(day => {
            const minutes = nights[day.date]?.[stage.id];
            return (
              <button key={day.date} type="button" aria-pressed={date === day.date}
                aria-label={stage.label + ', ' + fmtLongDay(day.date) + ', ' + (minutes == null ? 'Not recorded' : duration(minutes))}
                onClick={() => { setSelected(day.date); revealDetail(); }}>
                <span>{minutes == null ? '–' :
                  <i style={{ height: 100 * minutes / (step * 3) + '%' }} />}</span>
                <time dateTime={day.date}>{fmtDay(day.date, { weekday: 'short' })}
                  {days.length > 7 && <small>{Number(day.date.slice(-2))}</small>}
                </time>
              </button>
            );
          })}
        </div>
      </div>
      <div ref={detail}>
        <StageDetail stage={stage} date={date} night={nights[date]} average={average} />
      </div>
    </Card>
  );
}
