import React, { useState } from 'react';
import {
  AlertTriangle,
  BicepsFlexed,
  CalendarCheck,
  ArrowDown,
  BedDouble,
  ArrowRight,
  SlidersHorizontal,
  ClipboardList,
  Dumbbell,
  Layers,
  Repeat,
  Speech,
  Weight,
} from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import Note from '../components/Note.jsx';
import PlanEditor from '../components/PlanEditor.jsx';
import { options, revision } from '../lib/plan.js';
import EmptyState from '../components/EmptyState.jsx';
import { CoachArt } from '../components/Icons.jsx';
import { fmtDay, hasItems, hasObj, nf } from '../lib/fitness.js';
import { MUSCLES, muscleOf, parsePlanLine, parsePrescription } from '../lib/insights.js';

const readingMinutes = (text = '') =>
  Math.max(1, Math.round(text.trim().split(/\s+/).filter(Boolean).length / 200));

function jumpTo(id) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: 'start' });
}

export default function CoachPage({ data, plan: next, onChangePlan, onNavigate }) {
  const [editing, setEditing] = useState(false);
  const canEdit = options(data).length > 0;
  function finish(selection) {
    if (selection !== undefined) onChangePlan(selection);
    setEditing(false);
    jumpTo('next');
  }
  const { coach } = data;
  const flags = coach?.flags || [];
  const review = coach?.weeklyReview;
  const hasNext = hasObj(next) && (next.title || hasItems(next.exercises));
  const plan = hasItems(next?.exercises)
    ? next.exercises.map((line) => {
        const p = parsePlanLine(line);
        return { ...p, rx: parsePrescription(p.prescription) };
      })
    : [];
  const planGroups = [...new Set(plan.map((p) => muscleOf(p.name)).filter(Boolean))].map(
    (id) => MUSCLES.find((m) => m.id === id)?.label ?? id,
  );
  const totalSets = plan.reduce((t, p) => t + (p.rx.sets || 0), 0);
  const nothing = !hasItems(flags) && !review && !canEdit;

  return (
    <div className="dashboard-grid">
      <section className="hero">
        <div>
          <p className="report-date">
            <Speech size={15} />
            {review ? 'Weekly review' : 'Your coach'}
          </p>
          <h1>Coach</h1>
          <div className="coach-jumps">
            {!!flags.length && (
              <button onClick={() => jumpTo('flags')} aria-controls="flags">
                <AlertTriangle size={17} />{flags.length} to watch<ArrowDown size={13} />
              </button>
            )}
            {review && (
              <button onClick={() => jumpTo('review')} aria-controls="review">
                <ClipboardList size={17} />{readingMinutes(review)} min read<ArrowDown size={13} />
              </button>
            )}
            {!!plan.length && (
              <button onClick={() => jumpTo('next')} aria-controls="next">
                <CalendarCheck size={17} />{plan.length} {plan.length === 1 ? 'exercise' : 'exercises'}<ArrowDown size={13} />
              </button>
            )}
          </div>
        </div>
        <CoachArt />
      </section>

      {nothing && !coach?.todayNote && (
        <div className="wide-card">
          <EmptyState icon={Speech} title="Nothing from your coach yet">
            Your next workout and weekly review will appear here.
          </EmptyState>
        </div>
      )}

      {canEdit && (
        <Card className="wide-card" id="next" tabIndex={-1} aria-label="Next workout">
          <SectionTitle icon={CalendarCheck} tone="move" aside={
            !editing && <button className="plan-edit" onClick={() => setEditing(true)}>
              <SlidersHorizontal size={15} />Change
            </button>
          }>
            Next workout
          </SectionTitle>
          {editing ? (
            <PlanEditor key={revision(data)} data={data} plan={next} onDone={finish} />
          ) : !hasNext ? (
            <p>No published plan yet. Choose a recent workout with Change.</p>
          ) : <>
            {next.order && (
              <div className="custom-notice">
                <span>{next.date ? 'Repeating ' + fmtDay(next.date) + ' · logged sets' : 'Custom order'}</span>
                <button onClick={() => finish(null)}>{coach?.nextWorkout ? 'Restore plan' : 'Clear'}</button>
              </div>
            )}
            {next.title && (
              <div className="plan-head">
                <span className="chip-icon lg tone-move" aria-hidden="true">
                  <Dumbbell size={22} strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <h3 className="plan-title font-display">{next.title}</h3>
                  <div className="plan-meta">
                    {totalSets > 0 && (
                      <span>
                        <Layers size={13} /> {totalSets} {next.date ? 'logged sets' : 'working sets'}
                      </span>
                    )}
                    {planGroups.map((label) => (
                      <span key={label} className="chip tone-move">
                        <BicepsFlexed size={12} /> {label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {!!plan.length && (
              <ol className="plan-list">
                {plan.map((p, i) => (
                  <li key={`${p.name}-${i}`} className="plan-item">
                    <span className="plan-num">{i + 1}</span>
                    <span className="plan-body">
                      <b>{p.name}</b>
                      {p.rx.parsed ? (
                        <span className="plan-rx">
                          {p.rx.sets != null && (
                            <span className="rx">
                              <Layers size={12} /> {p.rx.sets} sets
                            </span>
                          )}
                          {p.rx.reps && (
                            <span className="rx">
                              <Repeat size={12} /> {p.rx.reps} reps
                            </span>
                          )}
                          {p.rx.kg != null && (
                            <span className="rx">
                              <Weight size={12} /> {nf(p.rx.kg, 1)} kg
                            </span>
                          )}
                          {p.rx.rest && <span className="rx-note">{p.rx.rest}</span>}
                        </span>
                      ) : (
                        <span className="plan-note">{p.prescription}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>}
        </Card>
      )}

      {hasItems(flags) && (
        <Card className="wide-card" id="flags" tabIndex={-1} aria-label="Flags">
          <SectionTitle icon={AlertTriangle} tone="fuel" aside={`${flags.length} to watch`}>
            Flags
          </SectionTitle>
          <ul className="coach-flags">
            {flags.map((f, i) => <li key={i}><Note text={f} /></li>)}
          </ul>
        </Card>
      )}

      {coach?.todayNote && (
        <Card className="wide-card">
          <SectionTitle icon={Speech}>Today’s note</SectionTitle>
          <Note text={coach.todayNote} />
        </Card>
      )}

      <button className="wide-card sleep-link" onClick={() => onNavigate('sleep')}>
        <BedDouble size={20} />Sleep coach notes<ArrowRight size={18} />
      </button>

      {review && (
        <Card className="wide-card quote-card" id="review" tabIndex={-1} aria-label="Weekly review">
          <SectionTitle icon={ClipboardList} aside={`${readingMinutes(review)} min read`}>
            Weekly review
          </SectionTitle>
          <Note text={review} />
        </Card>
      )}
    </div>
  );
}
