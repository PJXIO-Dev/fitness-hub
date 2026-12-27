import React, { useMemo } from 'react';
import {
  ArrowRight, ChevronRight, CircleCheck, Coffee, Dumbbell, Flame, Footprints,
  Layers, MoonStar, Play, Sparkles, Timer, Utensils, Weight,
} from 'lucide-react';
import { TodayMeals } from '../components/MealActions.jsx';
import Ring from '../components/Ring.jsx';
import { fmtLongDay, isNum, nf, pct } from '../lib/fitness.js';
import { dailySummary } from '../lib/daily.js';
import { coachDay } from '../lib/coach.js';
import { canRepeat } from '../lib/plan.js';
import { workoutSession } from '../lib/session.js';
import { SessionCard } from '../components/SessionCard.jsx';
import { fmtDuration, trainingSummary } from '../lib/insights.js';
import { MuscleFocus, PersonalRecords } from '../components/WorkoutHighlights.jsx';
import HevyStatus from '../components/HevyStatus.jsx';
import Tile from '../components/Tile.jsx';
import { duration, sleepGoal } from '../lib/sleep.js';

function Session({ data, plan, daily, completed, workouts, onNavigate }) {
  const { resting, toggleRest } = daily;
  const session = workoutSession(data, plan, daily, workouts[0] || null);
  const hasPlan = session.exercises.length > 0;
  const Icon = completed ? CircleCheck : resting ? Coffee : Dumbbell;
  const finished = daily.finished;
  const title = completed ? workouts.map(w => w.title).filter(Boolean).join(' · ') ||
    finished?.title || (daily.finished ? 'Workout complete' : plan?.title || 'Workout complete')
    : resting ? 'Rest day' : plan?.title || (hasPlan ? 'Workout plan' : 'No workout planned');
  const status = completed ? 'Workout complete' : resting ? 'Recovery' : session.active ? 'In progress'
    : plan?.suggested ? 'Suggested repeat' : hasPlan ? 'Training day' : 'Training';
  function open() {
    if (hasPlan && !session.active) daily.toggleCheck({ id: session.activeKey });
    onNavigate('training');
  }
  return (
    <SessionCard title={title} resting={!completed && resting}>
      <p><Icon size={16} /> {status}</p>
      <h2>{title}</h2>
      {!completed && <div className="session-actions">
        {!resting && <button onClick={open}>
          {hasPlan ? <Play size={14} fill="currentColor" /> : <ArrowRight size={16} />}
          {hasPlan ? (session.active || session.checkedSets ? 'Resume workout' : 'Start workout')
            : canRepeat(data) ? 'Choose workout' : 'View training'}
        </button>}
        <button className="rest-toggle" onClick={toggleRest}>{resting ? 'Undo rest' : 'Rest day'}</button>
      </div>}
    </SessionCard>
  );
}

function DailyWorkout({ workouts, prs, finished, onNavigate }) {
  const pending = !workouts.length;
  const working = workouts.map(w => ({ ...w, exercises: (w.exercises || []).map(ex => ({
    ...ex, sets: (ex.sets || []).filter(set => set.type !== 'warmup'),
  })).filter(ex => ex.sets.length) }));
  const summary = trainingSummary(working);
  const sets = pending ? finished.sets : summary.sets;
  const minutes = pending ? finished.durationMin : summary.minutes;
  const durationKnown = pending ? isNum(minutes) : workouts.every(w => isNum(w.durationMin));
  const volumeKnown = !pending && workouts.every(w => isNum(w.volumeKg));
  return (
    <div className="day-workout">
      <div className="training-totals">
        <div className="tiles">
          <Tile icon={Weight} tone="fuel" label="Volume lifted" value={volumeKnown ? nf(summary.volumeKg) : '–'} unit={volumeKnown ? 'kg' : ''} />
          <Tile icon={Timer} tone="sleep" label="Duration" value={durationKnown ? (minutes < 1 ? '<1 min' : fmtDuration(minutes)) : '–'} />
          <Tile icon={Layers} tone="protein" label="Working sets" value={sets || '–'} />
        </div>
      </div>
      <MuscleFocus workouts={working.filter(w => w.exercises.length)} sets={pending ? finished.groups : undefined} />
      <div className="daily-results">
        <PersonalRecords prs={prs} />
        {pending ? <p className="day-pending">Showing checked sets. Actual lifts will update when Hevy syncs.</p> : workouts.map((w, i) => (
          <button className="day-details" key={w.id || i} onClick={() => onNavigate('history', w.id, 'today')}>
            <Dumbbell size={17} />{workouts.length === 1 ? 'Workout details' : w.title}<ChevronRight size={17} />
          </button>
        ))}
      </div>
    </div>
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

function DailyNutrition({ readings, book, date, targets = {}, onNavigate }) {
  const { macros, partial } = readings;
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
      <TodayMeals readings={readings} book={book} date={date} />
      {!!partial?.length && <p className="food-source">Some meals have incomplete nutrition data.</p>}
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
        <div>
          <strong className={recorded ? '' : 'is-empty'}>{recorded ? format(value) : <span aria-label="No reading">–</span>}</strong>
          {hasGoal && <small>Goal {format(goal)}</small>}
        </div>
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

function CoachPreview({ coach, onNavigate }) {
  return (
    <section className="daily-panel coach-preview">
      <svg aria-hidden="true" className="coach-lines" viewBox="0 0 260 180" fill="none">
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={'M' + (i * 5) + ' 192 C 120 ' + (144 - i * 3) + ', 188 ' +
            (224 - i * 6) + ', 276 ' + (-24 + i * 11)} stroke="currentColor" />
        ))}
      </svg>
      <PanelLink icon={Sparkles} open={() => onNavigate('coach')}>Coach</PanelLink>
      <strong>{coach.title}</strong>
      {coach.caption && <p>{coach.caption}</p>}
    </section>
  );
}

export default function TodayPage({ data, plan, daily, onNavigate, nights, nutrition, hevy }) {
  const { readings, completed } = dailySummary(data, plan, daily, nights);
  const coach = useMemo(() => coachDay({ data, plan, daily, nights, nutrition }), [data, plan, daily, nights, nutrition]);
  const { steps, stepsGoal, sleep, workouts } = readings;
  return (
    <div className="overview">
      <header className="today-heading">
        <h1>Today</h1>
        <time dateTime={daily.date}>{fmtLongDay(daily.date)}</time>
      </header>
      <Session data={data} plan={plan} daily={daily} completed={completed} workouts={workouts} onNavigate={onNavigate} />
      <HevyStatus hevy={hevy} daily={daily} workouts={workouts} completed={completed} />
      <div className="daily-readings">
        <Reading name="Steps" icon={Footprints} value={steps} goal={stepsGoal} format={n => nf(n)}
          open={() => onNavigate('trends', null, 'Activity')} />
        <Reading name="Sleep" icon={MoonStar} value={sleep} goal={sleepGoal(data)} format={duration}
          open={() => onNavigate('sleep')} />
      </div>
      <DailyNutrition readings={readings} date={daily.date} book={nutrition?.book} targets={data.targets} onNavigate={onNavigate} />
      {(workouts.length > 0 || daily.finished) && <DailyWorkout workouts={workouts} finished={daily.finished}
        prs={(data.prs || []).filter(pr => pr.date === daily.date)} onNavigate={onNavigate} />}
      {completed && !workouts.length && !daily.finished && <p className="day-pending">Time, volume and muscle focus will appear when your workout syncs from Hevy.</p>}
      <CoachPreview coach={coach} onNavigate={onNavigate} />
    </div>
  );
}
