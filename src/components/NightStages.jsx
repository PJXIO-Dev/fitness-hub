import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { stageCards, stages } from '../lib/stages.js';
import { duration } from '../lib/sleep.js';
import './night-stages.css';

const clock = time => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const timeRange = ([, start, end]) => clock(start) + ' – ' + clock(end);
const elapsed = ([, start, end]) => end - start < 60000 ? '<1m' : duration(Math.round((end - start) / 60000));
const stageText = {
  awake: 'Time awake',
  rem: 'Rapid eye movement',
  core: 'Light sleep',
  deep: 'Deep sleep',
  unspecified: 'Unclassified sleep',
};

function Timeline({ rows, timeline, selected, choose }) {
  const first = timeline[0][1];
  const last = timeline.at(-1)[2];
  const position = time => 100 * (time - first) / (last - first) + '%';
  const lane = id => rows.findIndex(row => row.id === id);
  return (
    <figure className="night-timeline" aria-label="Recorded sleep intervals">
      {rows.map(({ id, label, color }) => (
        <div className="night-lane" key={id} style={{ '--stage': color }}>
          <span>{id === 'unspecified' ? 'Other' : label}</span>
          <div>
            {timeline.map(([key, start, end], i) => {
              if (key !== id) return null;
              const next = timeline[i + 1];
              const offset = next && next[1] === end ? lane(next[0]) - lane(id) : 0;
              return (
                <React.Fragment key={start}>
                  {offset !== 0 && <i className="night-transition" style={{
                    left: position(end), top: (50 + Math.min(0, offset) * 100) + '%',
                    height: Math.abs(offset) * 100 + '%',
                    '--next': rows[lane(next[0])].color,
                    '--direction': offset > 0 ? 'to bottom' : 'to top',
                  }} />}
                  <button type="button" style={{ left: position(start), right: 100 * (last - end) / (last - first) + '%' }}
                    aria-label={label + ', ' + timeRange(timeline[i]) + ', ' + elapsed(timeline[i])}
                    aria-pressed={selected === i} onClick={() => choose(i)} />
                </React.Fragment>
              );
            })}
          </div>
        </div>
      ))}
      <figcaption>
        {[0, .25, .5, .75, 1].map(f => <span key={f}>{clock(first + (last - first) * f)}</span>)}
      </figcaption>
    </figure>
  );
}

function StageRing({ percent }) {
  return (
    <span className="night-ring" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="21" />
        {percent > 0 && <circle cx="24" cy="24" r="21" pathLength="100"
          strokeDasharray={percent + ' 100'} transform="rotate(-90 24 24)" />}
      </svg>
      {Math.round(percent)}%
    </span>
  );
}

export default function NightStages({ value, total }) {
  const [selection, setSelection] = useState(null);
  const detail = useRef(null);
  if (!value) return <p className="stage-hint">No stages recorded</p>;
  const { timeline, asleep, awake } = value;
  const tracked = asleep + (awake ?? 0);
  const rows = stages.filter(s => s.id !== 'unspecified' || value.unspecified != null || timeline.some(t => t[0] === s.id));
  const share = minutes => Math.round(100 * minutes / tracked) + (awake == null ? '% of sleep' : '% of tracked time');
  const interval = typeof selection === 'number' ? timeline[selection] : null;
  const stage = rows.find(s => s.id === (interval?.[0] ?? selection));
  const times = stage && !interval ? timeline.filter(t => t[0] === stage.id) : [];
  function choose(key) {
    setSelection(selection === key ? null : key);
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest' }));
  }

  return (
    <div className="night-stages">
      <div className="night-total">
        <div><strong>{duration(asleep)}</strong> asleep</div>
        {awake != null && <span>{duration(tracked)} tracked</span>}
      </div>
      {timeline.length > 0 && <Timeline rows={rows} timeline={timeline} selected={selection} choose={choose} />}
      {stage && <div ref={detail} className="night-selection" style={{ '--stage': stage.color }}>
        {interval && <button type="button" aria-label="Previous interval" disabled={selection === 0}
          onClick={() => choose(selection - 1)}><ChevronLeft size={17} /></button>}
        <div role="status" aria-atomic="true">
          <strong>{stage.label} · {interval ? elapsed(interval) : duration(value[stage.id])}</strong>
          {interval ? timeRange(interval) : <>
            {stageText[stage.id]} · {share(value[stage.id])}
            {times.length > 0 && <div className="night-periods">{times.map(t => <span key={t[1]}>{timeRange(t)}</span>)}</div>}
          </>}
        </div>
        {interval && <button type="button" aria-label="Next interval" disabled={selection === timeline.length - 1}
          onClick={() => choose(selection + 1)}><ChevronRight size={17} /></button>}
      </div>}
      <div className="night-rings" role="group" aria-label={awake == null ? 'Share of sleep' : 'Share of tracked time'}>
        {stageCards.filter(s => rows.includes(s)).map(({ id, label, color }) => {
          const minutes = value[id];
          const percent = minutes * 100 / tracked;
          return (
            <button type="button" key={id} style={{ '--stage': color }} disabled={minutes == null}
              aria-pressed={stage?.id === id} onClick={() => choose(id)}
              aria-label={label + ', ' + (minutes == null ? 'Not recorded' :
                duration(minutes) + ', ' + share(minutes))}>
              <span>{label}<strong>{duration(minutes)}</strong></span>
              {minutes != null && <StageRing percent={percent} />}
            </button>
          );
        })}
      </div>
      {total != null && Math.abs(total - asleep) > 1 &&
        <p className="stage-hint">Daily total differs · {duration(total)}</p>}
    </div>
  );
}
