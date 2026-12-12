import React from 'react';
import { ArrowRight, BedDouble, Check, ChevronRight, ClipboardCheck, Coffee, Dumbbell, Salad, Sparkles, Target } from 'lucide-react';
import { Card, SectionTitle } from './Card.jsx';
import { briefing, checkProgress } from '../lib/daily.js';
import { isNum, nf } from '../lib/fitness.js';
import { duration, sleepGoal } from '../lib/sleep.js';

export default function CoachBrief({ data, plan, daily, onNavigate, viewPlan, children }) {
  const { resting, toggleRest, checks, toggleCheck } = daily;
  const focus = briefing(data, plan, resting);
  const goal = duration(sleepGoal(data));
  const { kcal, proteinG } = data.targets || {};
  const fuel = [isNum(kcal) && nf(kcal) + ' kcal', isNum(proteinG) && nf(proteinG) + ' g protein'].filter(Boolean);
  const { training, done, total } = checkProgress(data, plan, daily);
  const tasks = [
    resting ? {
      id: training, icon: Coffee, title: 'Review your sleep trend',
      detail: 'Compare the last seven nights.', open: () => onNavigate('sleep'),
    } : plan && {
      id: training, icon: Dumbbell, title: 'Log your working sets in Hevy',
      detail: plan.title || focus.title, open: viewPlan,
    },
    fuel.length > 0 && {
      id: 'fuel', icon: Salad, title: 'Check your nutrition targets',
      detail: fuel.join(' · '), open: () => onNavigate('nutrition'),
    },
    {
      id: 'sleep', icon: BedDouble, title: 'Set a bedtime for tonight',
      detail: 'Leave room for ' + goal + ' of sleep.', open: () => onNavigate('sleep'),
    },
  ].filter(Boolean);
  const Icon = resting ? Coffee : Target;
  const primary = resting ? () => onNavigate('sleep') : plan ? viewPlan : () => onNavigate('training');
  return (
    <>
      <section className="wide-card coach-brief">
        <div className="brief-top">
          <h1><Sparkles size={19} />Coach</h1>
          <button onClick={toggleRest}>{resting ? 'Undo rest' : 'Rest today'}</button>
        </div>
        <div className="brief-lead">
          <div className="brief-mark" aria-hidden="true"><Icon strokeWidth={1.6} /></div>
          <p>{resting ? 'Recovery day' : plan ? 'Session focus' : 'Training focus'}</p>
          <h2>{focus.title}</h2>
          {focus.caption && <strong>{focus.caption}</strong>}
        </div>
        <p className="brief-direction">{focus.detail}</p>
        <button className="brief-action" onClick={primary}>
          {resting ? 'Review sleep' : plan ? 'View workout' : 'View training'}<ArrowRight size={17} />
        </button>
        {children}
      </section>

      <Card className="wide-card coach-checks">
        <SectionTitle icon={ClipboardCheck} aside={<b aria-live="polite">{done} of {total} done</b>}>
          {resting ? 'Recovery plan' : 'Today’s plan'}
        </SectionTitle>
        <div className="check-meter" aria-hidden="true">
          {tasks.map((task, i) => <span key={task.id} className={i < done ? 'filled' : ''} />)}
        </div>
        {tasks.map(({ id, icon: TaskIcon, title, detail, open }) => {
          const checked = checks.includes(id);
          return (
            <div key={id} className="task-row">
              <button className="task-check" role="checkbox" aria-checked={checked} aria-label={title}
                onClick={() => toggleCheck(id)}>
                <span>{checked && <Check size={16} strokeWidth={3} />}</span>
              </button>
              <button className="task-link" onClick={open}>
                <span><strong>{title}</strong><small>{detail}</small></span>
                <TaskIcon className="task-icon" size={18} />
                <ChevronRight size={16} />
              </button>
            </div>
          );
        })}
        {done === total && <p role="status">All checked off for today.</p>}
      </Card>
    </>
  );
}
