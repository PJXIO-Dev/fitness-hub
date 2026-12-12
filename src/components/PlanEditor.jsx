import React, { useRef, useState } from 'react';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { fmtDay } from '../lib/fitness.js';
import { parsePlanLine } from '../lib/insights.js';
import { options, revision } from '../lib/plan.js';

export default function PlanEditor({ data, plan, onDone }) {
  const sources = options(data);
  const picker = useRef(null);
  const [id, setId] = useState(plan?.id ?? sources[0].id);
  const source = sources.find(p => p.id === id) ?? sources[0];
  const [order, setOrder] = useState(() => plan?.order || source.exercises.map((_, i) => i));

  function choose(id) {
    picker.current.open = false;
    picker.current.querySelector('summary').focus();
    if (id === source.id) return;
    setId(id);
    setOrder(sources.find(p => p.id === id).exercises.map((_, i) => i));
  }
  function move(i, by) {
    const next = [...order];
    next.splice(i + by, 0, ...next.splice(i, 1));
    setOrder(next);
  }
  function save() {
    const original = id === 'coach' && order.every((n, i) => n === i);
    onDone(original ? null : { id, order, revision: revision(data) });
  }

  return (
    <div className="plan-editor">
      <details ref={picker}>
        <summary>
          <span>
            <small>{source.date ? 'Repeat · ' + fmtDay(source.date) : 'Coach plan'}</small>
            {source.title || 'Workout'}
          </span>
          <ChevronDown size={18} />
        </summary>
        {sources.map(p => (
          <button key={p.id} aria-pressed={id === p.id} onClick={() => choose(p.id)}>
            <span>
              <small>{p.date ? 'Repeat · ' + fmtDay(p.date) : 'Coach plan'}</small>
              {p.title || 'Workout'}
            </span>
            {id === p.id && <Check size={17} />}
          </button>
        ))}
      </details>
      <p>{source.date ? 'Uses the sets you logged on ' + fmtDay(source.date) + '. ' : ''}
        Changes stay in this browser until a new workout or coach plan is published. Hevy stays unchanged.
      </p>
      <h3>Exercise order</h3>
      <ol aria-live="polite">
        {order.map((n, i) => {
          const name = parsePlanLine(source.exercises[n]).name;
          return (
            <li key={n}>
              <span>{i + 1}. {name}</span>
              <button disabled={!i} aria-label={'Move ' + name + ' up'} onClick={() => move(i, -1)}><ChevronUp size={19} /></button>
              <button disabled={i === order.length - 1} aria-label={'Move ' + name + ' down'} onClick={() => move(i, 1)}><ChevronDown size={19} /></button>
            </li>
          );
        })}
      </ol>
      <div className="editor-actions">
        <button onClick={() => onDone()}>Cancel</button>
        <button onClick={save}><Check size={16} />Save workout</button>
      </div>
    </div>
  );
}
