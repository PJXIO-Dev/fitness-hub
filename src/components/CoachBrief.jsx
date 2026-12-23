import React from 'react';
import { ArrowRight, Check, ChevronRight, ClipboardCheck, Sparkles } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import { nf } from '../lib/fitness.js';

export default function CoachBrief({ daily, summary, onNavigate }) {
  const { resting, toggleRest, toggleCheck } = daily;
  const { readings, progress, focus, completed } = summary;
  const { workout, stepsGoal } = readings;
  const { done, total, tasks } = progress;
  const viewPlan = () => onNavigate('training');
  const actions = {
    next: { label: 'View workout', open: viewPlan },
    choose: { label: 'Choose workout', open: viewPlan },
    training: { label: 'View training', open: viewPlan },
    steps: { label: 'View activity', open: () => onNavigate('trends', null, 'Activity') },
    nutrition: { label: 'View nutrition', open: () => onNavigate('nutrition') },
    sleep: { label: 'View sleep', open: () => onNavigate('sleep') },
  };
  const primary = actions[focus.page || 'next'];
  const labels = {
    training: {
      title: 'Log a workout',
      open: workout ? () => onNavigate('history', workout.id) : viewPlan,
    },
    fuel: {
      title: 'Log a meal',
      open: actions.nutrition.open,
    },
    steps: {
      title: 'Walk ' + nf(stepsGoal) + ' steps',
      open: actions.steps.open,
    },
    sleep: {
      title: 'Log last night’s sleep',
      open: actions.sleep.open,
    },
  };

  return (
    <>
      <section className="coach-brief">
        <div className="brief-top">
          <h1><Sparkles size={19} />Coach</h1>
          {!completed && <button onClick={toggleRest}>{resting ? 'Undo rest' : 'Rest today'}</button>}
        </div>
        <div className="brief-lead">
          <p>{resting ? 'Rest day' : completed ? 'After training' : 'Today’s focus'}</p>
          <h2>{focus.title}</h2>
        </div>
        <p className="brief-direction">{focus.detail}</p>
        <button className="brief-action" onClick={primary.open}>
          {primary.label}<ArrowRight size={17} />
        </button>
      </section>

      <Card className="coach-checks">
        <SectionTitle icon={ClipboardCheck} aside={<b aria-live="polite">{done} of {total} done</b>}>
          Daily check-in
        </SectionTitle>
        <div className="check-meter" aria-hidden="true">
          {tasks.map((task, i) => <span key={task.id} className={i < done ? 'filled' : ''} />)}
        </div>
        {tasks.map(task => {
          const { id, kind, checked, auto } = task;
          const { title, open } = labels[kind];
          return (
            <div key={id} className="task-row">
              <button className="task-check" role="checkbox" aria-checked={checked} aria-label={title}
                disabled={kind === 'training' && auto} onClick={() => toggleCheck(task)}>
                <span>{checked && <Check size={16} strokeWidth={3} />}</span>
              </button>
              <button className="task-link" onClick={open}>
                <strong>{title}</strong>
                {(checked || auto) && <em>{auto && checked ? 'Auto' : 'Manual'}</em>}
                <ChevronRight size={16} />
              </button>
            </div>
          );
        })}
      </Card>
    </>
  );
}
