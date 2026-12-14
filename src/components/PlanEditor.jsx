import React, { useState } from 'react';
import { ChevronUp, ChevronDown, Check } from 'lucide-react';
import { parsePlanLine } from '../lib/insights.js';
import { revision } from '../lib/plan.js';

export default function PlanEditor({ data, plan, onDone }) {
  const [order, setOrder] = useState(() => plan.exercises.map((_, i) => i));

  function move(i, by) {
    const next = [...order];
    next.splice(i + by, 0, ...next.splice(i, 1));
    setOrder(next);
  }

  function save() {
    const sourceOrder = order.map(i => plan.order?.[i] ?? i);
    const original = plan.id === 'coach' && sourceOrder.every((n, i) => n === i);
    onDone(original ? null : { id: plan.id, order: sourceOrder, revision: revision(data) });
  }

  return (
    <div className="plan-editor">
      <h2>Exercise order</h2>
      <ol aria-live="polite">
        {order.map((n, i) => {
          const name = parsePlanLine(plan.exercises[n]).name;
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
