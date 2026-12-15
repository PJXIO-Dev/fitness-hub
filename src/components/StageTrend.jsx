import React, { useRef, useState } from 'react';
import { ChartNoAxesColumn } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import { fmtDay, fmtLongDay } from '../lib/fitness.js';
import { duration } from '../lib/sleep.js';
import { stages } from '../lib/stages.js';
import './stage-trend.css';

const columns = ['deep', 'core', 'rem', 'awake', 'unspecified'].map(id => stages.find(s => s.id === id));
const clock = time => new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function StageDetail({ stage, date, night, recorded }) {
  const { id, label, color } = stage;
  const minutes = night[id];
  const values = recorded.map(n => n[id]).filter(n => n != null);
  const average = Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
  const intervals = night.timeline?.filter(([key]) => key === id) ?? [];
  return (
    <div className="trend-detail" style={{ '--stage': color }}>
      <div role="status" aria-atomic="true">
        <strong><i />{label}</strong>
        <time dateTime={date}>{fmtDay(date, { weekday: 'short', month: 'short', day: 'numeric' })}</time>
        <b>{duration(minutes)}</b>
        <p>{id === 'awake' ? 'Excluded from sleep' : Math.round(minutes * 100 / night.asleep) + '% of sleep'}
          {' · '}{values.length}-night avg {duration(average)}</p>
      </div>
      {intervals.length > 0 && <div className="trend-times">
        {intervals.map(([, start, end]) => <span key={start}>{clock(start)} – {clock(end)}</span>)}
      </div>}
    </div>
  );
}

export default function StageTrend({ days, nights }) {
  const [selection, setSelection] = useState(null);
  const detail = useRef(null);
  const rows = days.slice().reverse();
  const recorded = rows.map(d => nights[d.date]).filter(Boolean);
  if (!recorded.length) return null;
  const visible = columns.filter(s => s.id !== 'unspecified' || recorded.some(n => n.unspecified != null));
  const max = Math.max(...recorded.flatMap(n => visible.map(s => n[s.id] ?? 0)));
  const current = selection && nights[selection.date]?.[selection.stage.id] != null ? selection : {
    date: rows.find(d => nights[d.date]).date,
    stage: visible.find(s => recorded[0][s.id] > 0),
  };

  function choose(date, stage) {
    setSelection({ date, stage });
    detail.current.scrollIntoView({ block: 'nearest' });
  }

  return (
    <Card className="stage-trend">
      <SectionTitle icon={ChartNoAxesColumn} tone="sleep"
        aside={recorded.length + (recorded.length === 1 ? ' night' : ' nights')}>
        Stage trend
      </SectionTitle>
      <div ref={detail}>
        <StageDetail stage={current.stage} date={current.date} night={nights[current.date]} recorded={recorded} />
      </div>
      {rows.length > 7 && <p className="trend-range">Scroll for earlier nights · {fmtDay(rows.at(-1).date)} – {fmtDay(rows[0].date)}</p>}
      <div className="trend-scroll">
        <table aria-label="Sleep stage durations by wake date">
          <thead><tr>
            <th scope="col">Night</th>
            {visible.map(({ id, label, color }) => <th key={id} scope="col" style={{ '--stage': color }}>
              <i />{id === 'unspecified' ? 'Other' : label}
            </th>)}
          </tr></thead>
          <tbody>
            {rows.map(({ date }) => {
              const night = nights[date];
              return (
                <tr key={date}>
                  <th scope="row"><time dateTime={date}>{fmtDay(date, { weekday: 'short' })}
                    <small>{fmtDay(date)}</small></time></th>
                  {!night ? <td colSpan={visible.length}>No stages recorded</td> : visible.map(stage => {
                    const { id, label, color } = stage;
                    const minutes = night[id];
                    return (
                      <td key={id}>
                        {minutes == null ? <span aria-label="Not recorded">–</span> :
                          <button type="button" style={{ '--stage': color }}
                            aria-pressed={date === current.date && id === current.stage.id}
                            aria-label={label + ', ' + fmtLongDay(date) + ', ' + duration(minutes)}
                            onClick={() => choose(date, stage)}>
                            {duration(minutes)}
                            <span aria-hidden="true"><i style={{ width: 100 * minutes / max + '%' }} /></span>
                          </button>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
