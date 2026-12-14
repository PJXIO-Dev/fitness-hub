import React from 'react';
import {
  ArrowRight, ChevronRight, CircleCheck, Coffee, Dumbbell, Flame, Footprints,
  MoonStar, Sparkles, Utensils,
} from 'lucide-react';
import Ring from '../components/Ring.jsx';
import { fmtLongDay, isNum, nf, pct } from '../lib/fitness.js';
import { dailySummary } from '../lib/daily.js';
import { canRepeat } from '../lib/plan.js';
import { duration, sleepGoal } from '../lib/sleep.js';

function Session({ plan, resting, toggleRest, completed, inProgress, workout, hasHistory, onNavigate }) {
  const exercises = plan?.exercises || [];
  const hasPlan = !!plan?.title || exercises.length > 0;
  const Icon = resting ? Coffee : completed ? CircleCheck : Dumbbell;
  const title = resting ? 'Rest day' : completed && workout ? workout.title || 'Workout complete'
    : plan?.title || (hasPlan ? 'Workout plan' : 'No workout planned');
  const view = () => {
    if (completed && workout) onNavigate('history', workout.id);
    else onNavigate('training');
  };

  const status = resting ? 'Recovery' : inProgress ? 'In progress' : completed ? (workout ? 'Workout logged' : 'Marked complete')
    : plan?.suggested ? 'Suggested repeat' : hasPlan ? 'Training day' : 'Training';
  const action = inProgress ? 'Resume workout' : hasPlan || completed ? (resting ? 'Next workout' : 'View workout')
    : hasHistory ? 'Choose workout' : 'View training';
  return (
    <section className={'next-session' + (resting ? ' rest-day' : '')}>
      <p><Icon size={16} /> {status}</p>
      <h2>{title}</h2>
      <div className="session-actions">
        <button onClick={view}>
          {action}<ArrowRight size={16} />
        </button>
        {!completed && (
          <button className="rest-toggle" onClick={toggleRest}>{resting ? 'Undo rest' : 'Rest today'}</button>
        )}
      </div>
    </section>
  );
}

function PanelLink({ icon: Icon, children, open }) {
  return (
    <h2>
      <button className="panel-link" onClick={open}>
        <Icon size={19} strokeWidth={2.35} />
        {children}
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </h2>
  );
}

function DailyNutrition({ macros, targets = {}, onNavigate }) {
  const { kcal } = macros;
  const remaining = isNum(targets.kcal) && isNum(kcal) ? targets.kcal - kcal : null;
  const calories = remaining == null ? kcal ?? targets.kcal : Math.abs(remaining);
  const caption = remaining == null
    ? (isNum(kcal) ? 'kcal logged' : 'kcal target')
    : (remaining < 0 ? 'kcal over' : 'kcal left');
  const nutrients = [
    ['proteinG', 'Protein', 'protein'],
    ['carbsG', 'Carbs', 'carbs'],
    ['fatG', 'Fat', 'fat'],
  ].filter(([key]) => isNum(macros[key]) || isNum(targets[key]));
  return (
    <section className="daily-panel daily-nutrition">
      <PanelLink icon={Utensils} open={() => onNavigate('nutrition')}>Nutrition</PanelLink>
      <div className="nutrition-summary">
        {isNum(calories) && (
          <Ring value={kcal} goal={targets.kcal} size={148} stroke={11}
            color="var(--calories)" label={nf(calories) + ' ' + caption}>
            <Flame size={21} />
            <b>{nf(calories)}</b>
            <small>{caption}</small>
          </Ring>
        )}
        {nutrients.length > 0 ? (
          <div className="macro-list">
            {nutrients.map(([key, label, tone]) => (
              <div key={key} className={'tone-' + tone}>
                <div className="macro-line">
                  <b>{label}</b>
                  <span><strong>{nf(macros[key])}</strong>{isNum(targets[key]) && ' / ' + nf(targets[key])} g</span>
                </div>
                {targets[key] > 0 && (
                  <div className="meter">
                    <i style={{ width: Math.max(0, Math.min(100, pct(macros[key], targets[key]))) + '%' }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : !isNum(calories) && <p>No nutrition data yet today.</p>}
      </div>
    </section>
  );
}

function Reading({ icon, name, value, goal, format, open }) {
  const hasGoal = isNum(goal) && goal > 0;
  const recorded = isNum(value);
  return (
    <section className={'daily-panel reading reading-' + name.toLowerCase()}>
      <PanelLink icon={icon} open={open}>{name}</PanelLink>
      <div className="reading-body">
        <strong>{recorded ? format(value) : <span aria-label="No reading">–</span>}</strong>
        {hasGoal && recorded && (
          <Ring value={value} goal={goal} color="var(--gauge)" size={76} stroke={8}
            label={nf(pct(value, goal)) + '% of ' + name.toLowerCase() + ' goal of ' + format(goal)}>
            <b>{nf(pct(value, goal))}%</b>
          </Ring>
        )}
      </div>
    </section>
  );
}

function CoachPreview({ focus, onNavigate }) {
  return (
    <section className="daily-panel coach-preview">
      <svg aria-hidden="true" className="coach-lines" viewBox="0 0 260 180" fill="none">
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={'M' + (i * 5) + ' 192 C 120 ' + (144 - i * 3) + ', 188 ' +
            (224 - i * 6) + ', 276 ' + (-24 + i * 11)} stroke="currentColor" />
        ))}
      </svg>
      <PanelLink icon={Sparkles} open={() => onNavigate('coach')}>Coach</PanelLink>
      <strong>{focus.title}</strong>
    </section>
  );
}

export default function TodayPage({ data, plan, daily, onNavigate, nights }) {
  const { readings, completed, inProgress, focus } = dailySummary(data, plan, daily, nights);
  const { steps, stepsGoal, sleep, macros, workout } = readings;
  return (
    <div className="overview">
      <header className="today-heading">
        <h1>Today</h1>
        <time dateTime={daily.date}>{fmtLongDay(daily.date)}</time>
      </header>
      <Session plan={plan} resting={daily.resting} toggleRest={daily.toggleRest} completed={completed}
        workout={workout} inProgress={inProgress} hasHistory={canRepeat(data)} onNavigate={onNavigate} />
      <div className="daily-readings">
        <Reading name="Steps" icon={Footprints} value={steps} goal={stepsGoal} format={n => nf(n)}
          open={() => onNavigate('trends', null, 'Activity')} />
        <Reading name="Sleep" icon={MoonStar} value={sleep} goal={sleepGoal(data)} format={duration}
          open={() => onNavigate('sleep')} />
      </div>
      <DailyNutrition macros={macros} targets={data.targets} onNavigate={onNavigate} />
      <CoachPreview focus={focus} onNavigate={onNavigate} />
    </div>
  );
}
