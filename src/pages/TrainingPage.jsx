import React, { useState } from 'react';
import {
  ArrowDownUp, Check, ChevronDown, ChevronRight, CircleCheck, Coffee, Dumbbell,
  ListFilter, Pause, Play, Sparkles,
} from 'lucide-react';
import { Card } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PlanEditor from '../components/PlanEditor.jsx';
import { isNum, nf } from '../lib/fitness.js';
import { options, revision } from '../lib/plan.js';
import { workoutSession } from '../lib/session.js';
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

function Exercise({ exercise, number, active, toggle }) {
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

function Workout({ data, plan, daily, session, onChangePlan, library }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { active, activeKey, finished, exercises, totalSets, checkedExercises, checkedSets } = session;
  const status = daily.resting ? 'Rest day · Up next' : finished ? 'Workout complete'
    : plan.suggested ? 'Suggested repeat' : plan.date ? 'Repeat workout' : 'Coach plan';
  const progress = totalSets ? checkedSets + ' of ' + totalSets + ' sets' : checkedExercises + ' of ' + exercises.length + ' exercises';
  const Icon = daily.resting ? Coffee : finished ? CircleCheck : Dumbbell;
  function toggle(id) {
    daily.toggleCheck({ id, checked: daily.checks.includes(id), auto: false });
  }
  function editDone(choice) {
    if (choice !== undefined) onChangePlan(choice);
    setEditing(false);
  }
  function finish() {
    setConfirming(false);
    toggle(session.key);
  }

  return (
    <>
      <div className="workout-lead">
        <section className={'next-session' + (daily.resting ? ' rest-day' : '')}>
          <p aria-live="polite"><Icon size={16} />{active ? progress : status}</p>
          <h2>{plan.title || 'Your workout'}</h2>
          <div className="session-actions">
            {daily.resting ? <button onClick={daily.toggleRest}>Train today</button>
              : finished ? <button onClick={finish}>Reopen workout</button>
              : active ? <>
                <button onClick={() => setConfirming(true)}><Check size={16} />Finish</button>
                <button className="rest-toggle" onClick={() => toggle(activeKey)}><Pause size={15} />Pause</button>
              </> : <>
                {!!exercises.length && <button onClick={() => toggle(activeKey)}>
                  <Play size={14} fill="currentColor" />{checkedSets ? 'Resume workout' : 'Start workout'}
                </button>}
                <button className="rest-toggle" onClick={daily.toggleRest}>Rest today</button>
              </>}
          </div>
        </section>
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
                <Exercise key={exercise.id} exercise={exercise} number={i + 1} active={active} toggle={toggle} />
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

export default function TrainingPage({ data, plan, daily, onChangePlan }) {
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
        {plan && routines.length > 1 && (
          <button aria-expanded={expanded} aria-controls="routines" onClick={() => setExpanded(!expanded)}>
            <ListFilter size={16} />My workouts<ChevronDown size={15} />
          </button>
        )}
      </header>
      {plan ? (
        <Workout key={session.key + daily.date} data={data} plan={plan} daily={daily} session={session}
          onChangePlan={onChangePlan} library={routines.length > 1 && library} />
      ) : library || (
        <Card className="wide-card">
          <EmptyState icon={Dumbbell} title="No workout planned" />
        </Card>
      )}
    </div>
  );
}
