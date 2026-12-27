import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp, CalendarClock, Check, ChevronDown, ChevronRight, CircleCheck, Coffee, Dumbbell,
  History, ListFilter, Pause, Sparkles, Target,
} from 'lucide-react';
import { Card } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PlanEditor from '../components/PlanEditor.jsx';
import { planTargets, readiness } from '../lib/coach.js';
import { isNum, nf } from '../lib/fitness.js';
import { options, revision } from '../lib/plan.js';
import { workoutSession } from '../lib/session.js';
import { SessionCard } from '../components/SessionCard.jsx';
import './training.css';

const countLabel = (count, noun) => count + ' ' + noun + (count === 1 ? '' : 's');

function RoutineList({ routines, plan, onChoose, expanded }) {
  return (
    <Card id="routines" className={'routine-list' + (expanded ? ' is-open' : '')}>
      <h2>My workouts</h2>
      {routines.map(source => {
        const chosen = source.id === plan?.id;
        return (
          <button key={source.id} aria-pressed={chosen} onClick={() => onChoose(source)}
            aria-label={(source.title || 'Workout') + (source.id === 'coach' ? ', Coach plan' : ', repeat')}>
            {source.id === 'coach' && <Sparkles className="routine-coach" size={16} />}
            <b>{source.title || 'Workout'}</b>
            {chosen ? <CircleCheck size={20} /> : <ChevronRight size={18} />}
          </button>
        );
      })}
    </Card>
  );
}

function Exercise({ exercise, goal, number, active, toggle }) {
  const { name, prescription, rx, count, steps, done } = exercise;
  const target = rx.parsed
    ? [countLabel(rx.sets, 'set'), rx.reps && rx.reps + ' reps', rx.rest].filter(Boolean).join(' · ')
    : prescription;
  return (
    <li className={'exercise-row' + (done ? ' all-done' : '')}>
      <span className="exercise-index">{done ? <Check size={17} strokeWidth={3} /> : number}</span>
      <div className="exercise-target">
        <b>{name}</b>
        {target && <small>{target}</small>}
        {goal?.last && <small className="exercise-aim" title={goal.note || undefined}><Target size={13} aria-hidden="true" />Aim for {goal.aim}</small>}
      </div>
      {isNum(rx.kg) && <strong>{nf(rx.kg, 2)} <small>kg</small></strong>}
      {active && (
        <div className="set-checks">
          {steps.map(({ id, checked }, i) => (
            <button key={id} aria-pressed={checked} aria-label={name + (count ? ', set ' + (i + 1) : ', done')}
              onClick={() => toggle(id)}>
              {checked && <Check size={14} strokeWidth={2.8} />}
              {count ? 'Set ' + (i + 1) : 'Done'}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function Workout({ data, plan, daily, nights, session, onChangePlan, library, onNavigate }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { active, activeKey, finished, exercises, totalSets, checkedExercises, checkedSets } = session;
  const goals = useMemo(() => planTargets(data, plan, daily.date,
    !finished && readiness(data, plan, daily.date, nights).level === 'easy'), [data, plan, daily.date, finished, nights]);
  const status = finished ? 'Next session' : daily.resting ? 'Rest day · Up next'
    : plan.suggested ? 'Suggested repeat' : plan.date ? 'Repeat workout' : 'Coach plan';
  const progress = totalSets ? checkedSets + ' of ' + totalSets + ' sets' : checkedExercises + ' of ' + exercises.length + ' exercises';
  const Icon = finished ? CalendarClock : daily.resting ? Coffee : Dumbbell;
  function toggle(id) {
    daily.toggleCheck({ id, checked: daily.checks.includes(id), auto: false });
  }
  function editDone(choice) {
    if (choice !== undefined) onChangePlan(choice);
    setEditing(false);
  }
  function finish() {
    setConfirming(false);
    daily.finishWorkout(session, plan);
    onNavigate('today');
  }

  return (
    <>
      <div className="workout-lead">
        <SessionCard title={plan.title} resting={daily.resting} className={finished ? ' is-next' : ''}>
          <p aria-live="polite"><Icon size={16} />{active ? progress : status}</p>
          <h2>{plan.title || 'Your workout'}</h2>
          {active ? <div className="session-actions">
            <button onClick={() => setConfirming(true)}><Check size={16} />Finish</button>
            <button className="rest-toggle" onClick={() => {
              toggle(activeKey);
              onNavigate('today');
            }}><Pause size={15} />Pause</button>
          </div> : <div className="session-actions">
            <button className="rest-toggle" onClick={daily.toggleRest}>{daily.resting ? 'Undo rest' : 'Rest day'}</button>
          </div>}
        </SessionCard>
        {active && confirming && (
          <Card className="finish-prompt" role="group" aria-label="Finish workout">
            <h2>Finish workout?</h2>
            <p>{progress} checked. This marks your workout complete in Today and Coach. Record your actual lifts in Hevy.</p>
            <div className="editor-actions">
              <button onClick={() => setConfirming(false)}>Keep going</button>
              <button onClick={finish}>Mark complete</button>
            </div>
          </Card>
        )}
        {library}
      </div>
      <Card className="exercise-sheet">
        {editing ? (
          <PlanEditor data={data} plan={plan} onDone={editDone} />
        ) : (
          <>
            <div className="sheet-heading">
              <h2>{daily.resting ? 'Next session' : 'Exercises'}{exercises.length > 0 && ' (' + exercises.length + ')'}</h2>
              {exercises.length > 1 && (
                <button onClick={() => setEditing(true)}><ArrowDownUp size={15} />Reorder</button>
              )}
            </div>
            {active && <div className="session-meter" aria-hidden="true">
              <i style={{ width: 100 * (totalSets ? checkedSets / totalSets : checkedExercises / exercises.length) + '%' }} />
            </div>}
            {!exercises.length && <p className="source-note">This plan has no exercises yet.</p>}
            <ol>
              {exercises.map((exercise, i) => (
                <Exercise key={exercise.id} exercise={exercise} goal={goals[i]} number={i + 1} active={active} toggle={toggle} />
              ))}
            </ol>
            {active && !confirming && (
              <button className="finish-link" onClick={() => {
                setConfirming(true);
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}><Check size={17} />Finish workout</button>
            )}
            {plan.order && !active && <button className="restore-workout" onClick={() => onChangePlan(null)}>
              {data.coach?.nextWorkout ? 'Restore coach plan' : 'Clear selection'}
            </button>}
          </>
        )}
      </Card>
    </>
  );
}

export default function TrainingPage({ data, plan, daily, nights, onChangePlan, onNavigate }) {
  const [expanded, setExpanded] = useState(false);
  const routines = options(data);
  const session = workoutSession(data, plan, daily);
  function choose(source) {
    if (source.id !== plan?.id) {
      onChangePlan(source.id === 'coach' ? null : {
        id: source.id, revision: revision(data), order: source.exercises.map((_, i) => i),
      });
    }
    setExpanded(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const library = routines.length > 0 && <RoutineList routines={routines} plan={plan} onChoose={choose} expanded={expanded || !plan} />;
  return (
    <div className="training-page">
      <header className="training-title">
        <h1>Training</h1>
        <button className="history-link" onClick={() => onNavigate('history', null, 'training')}>
          <History size={17} />History
        </button>
        {!session.active && plan && routines.length > 1 && (
          <button aria-expanded={expanded} aria-controls="routines" onClick={() => setExpanded(!expanded)}>
            <ListFilter size={16} />My workouts<ChevronDown size={15} />
          </button>
        )}
      </header>
      {plan ? (
        <Workout key={session.key + daily.date} data={data} plan={plan} daily={daily} nights={nights} session={session}
          onNavigate={onNavigate} onChangePlan={onChangePlan} library={!session.active && routines.length > 1 && library} />
      ) : library || (
        <Card className="wide-card">
          <EmptyState icon={Dumbbell} title="No workout planned" />
        </Card>
      )}
    </div>
  );
}
