import React, { useMemo } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUp, Brain, Check, ChevronDown, ChevronRight, ClipboardList, Dumbbell, Equal, Footprints,
  History, MoonStar, NotebookPen, PersonStanding, Scale, Sparkles, Star, Target, TrendingUp, Utensils,
} from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import Note from '../components/Note.jsx';
import { coachDay } from '../lib/coach.js';
import { fmtDay, hasItems, nf } from '../lib/fitness.js';

const pages = {
  nutrition: { label: 'Open nutrition', Icon: Utensils, tone: 'fuel', open: go => go('nutrition') },
  sleep: { label: 'Open sleep', Icon: MoonStar, tone: 'sleep', open: go => go('sleep') },
  training: { label: 'Open workout', Icon: Dumbbell, tone: 'move', open: go => go('training') },
  weight: { label: 'Open weight chart', Icon: Scale, tone: 'fat', open: go => go('trends', null, 'Activity') },
  muscles: { label: 'Open muscle groups', Icon: PersonStanding, tone: 'protein', open: go => go('trends', null, 'Muscles') },
  steps: { label: 'Open activity', Icon: Footprints, tone: 'move', open: go => go('trends', null, 'Activity') },
};

function Brief({ coach, daily, onNavigate }) {
  const { mode, label, title, text, reasons, page } = coach;
  return (
    <section className="wide-card coach-brief">
      <div className="brief-top">
        <h1><Sparkles size={19} />Coach</h1>
        {mode !== 'done' && <button onClick={daily.toggleRest}>{daily.resting ? 'Undo rest' : 'Rest day'}</button>}
      </div>
      <div className="brief-lead">
        <p>{label}</p>
        <h2>{title}</h2>
      </div>
      <p className="brief-direction">{text}</p>
      {reasons.length > 0 && <ul className="brief-reasons" aria-label="Why">
        {reasons.map(({ text: reason, ok }) => <li key={reason} className={ok ? 'is-ok' : ''}>{reason}</li>)}
      </ul>}
      <button className="brief-action" onClick={() => pages[page].open(onNavigate)}>
        {pages[page].label}<ArrowRight size={17} />
      </button>
    </section>
  );
}

const dated = (from, to) => fmtDay(from) + ' to ' + fmtDay(to);

function WeekNotes({ week, before, onNavigate }) {
  const done = before?.notes.filter(n => n.result === 'met').length;
  const known = before?.notes.some(n => n.result);
  return (
    <Card className="wide-card coach-week-notes">
      <SectionTitle icon={NotebookPen} aside={dated(week.from, week.to)}>Coach’s notes</SectionTitle>
      {week.verdict && <p className="coach-verdict">{week.verdict}</p>}
      <ol>
        {week.notes.map(({ title, why, page, met, progress }) => {
          const { Icon, tone, open } = pages[page];
          return (
            <li key={title}>
              <button onClick={() => open(onNavigate)}>
                <span className={'chip-icon sm tone-' + tone}><Icon size={16} aria-hidden="true" /></span>
                <span>
                  <b>{title}</b>
                  <small>{why}</small>
                  <em className={met ? 'is-met' : ''}>{met && <Check size={13} strokeWidth={3} aria-label="Goal reached" />}{progress}</em>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {hasItems(week.food) && <>
        <h3>What to eat this week</h3>
        <ul>{week.food.map(({ do: hint, why }) => (
          <li key={hint}><Utensils size={15} aria-hidden="true" /><span><b>{hint}</b>{why && <small>{why}</small>}</span></li>
        ))}</ul>
      </>}
      {known && <p className="coach-hint">Last week you reached {done} of {before.notes.length} {before.notes.length === 1 ? 'goal' : 'goals'}.</p>}
    </Card>
  );
}

const tags = { weight: 'Add weight', reset: 'Reset', sets: 'Every set', hold: 'Repeat', careful: 'Careful' };

function Targets({ targets }) {
  const dates = new Set(targets.map(t => t.date).filter(Boolean));
  const [date] = dates;
  return (
    <Card className="coach-targets">
      <SectionTitle icon={Target} aside={dates.size === 1 && 'Last done ' + fmtDay(date)}>Beat last time</SectionTitle>
      <ol>
        {targets.map(t => {
          const tag = t.record ? 'Record' : tags[t.kind];
          return (
            <li key={t.name}>
              <div>
                <b>{t.name}</b>{t.focus && <i>Focus</i>}
                {t.last && <small>Last {t.last}{dates.size > 1 && ' · ' + fmtDay(t.date)}</small>}
              </div>
              <div className="coach-aim">
                <strong>{t.aim}</strong>
                {tag && <em className={'is-' + (t.record ? 'record' : t.kind)}>{t.record && <Star size={11} fill="currentColor" aria-hidden="true" />}{tag}</em>}
              </div>
              {t.note && <p>{t.note}</p>}
            </li>
          );
        })}
      </ol>
      <p className="coach-hint">The target is for your best set. Record means it would be a new personal record.</p>
    </Card>
  );
}

function Eat({ eat, onNavigate }) {
  const { kcal, proteinG, foods } = eat;
  const done = kcal < 100;
  return (
    <Card className="coach-eat">
      <SectionTitle icon={Utensils} tone="fuel">Eat next</SectionTitle>
      {done ? <p className="coach-lead">You’ve reached your calories for today.{proteinG >= 5 && ' You still need ' + nf(proteinG) + ' g of protein.'}</p>
        : <p className="coach-lead"><b>{nf(kcal)} kcal</b> left today{proteinG >= 1 ? <> and <b>{nf(proteinG)} g</b> of protein</> : ', and your protein is done'}.</p>}
      {foods.length > 0 && <>
        <h3>From your logbook, these fill it best</h3>
        <ul>
          {foods.map(food => (
            <li key={food.name}><span>{food.name}</span><small>{nf(food.kcal)} kcal{food.proteinG > 0 && ' · ' + nf(food.proteinG) + ' g protein'}</small></li>
          ))}
        </ul>
      </>}
      <button className="coach-link" onClick={() => onNavigate('nutrition')}>Log a meal<ChevronRight size={16} /></button>
    </Card>
  );
}

function Week({ report, onNavigate }) {
  const { status, fixes, wins } = report;
  return (
    <Card className="coach-week">
      <SectionTitle icon={TrendingUp} tone="protein" aside="Last 7 days">Your week</SectionTitle>
      {status.length > 0 && <dl>
        {status.map(s => (
          <div key={s.label} className={s.ok ? 'is-ok' : s.value === '–' ? '' : 'is-off'}><dt>{s.label}</dt><dd>{s.value}</dd><small>{s.goal}</small></div>
        ))}
      </dl>}
      {fixes.length > 0 && <>
        <h3>What to change, most important first</h3>
        <ol>
          {fixes.map(({ title, text, page }) => {
            const { Icon, tone, open } = pages[page];
            return (
              <li key={title}>
                <button onClick={() => open(onNavigate)}>
                  <span className={'chip-icon sm tone-' + tone}><Icon size={16} aria-hidden="true" /></span>
                  <span><b>{title}</b><small>{text}</small></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
      </>}
      {wins.length > 0 && <>
        <h3>Going well</h3>
        <ul>{wins.map(win => <li key={win}><Check size={15} strokeWidth={3} aria-hidden="true" />{win}</li>)}</ul>
      </>}
    </Card>
  );
}

const changes = {
  up: { Icon: ArrowUp, label: 'Better' }, down: { Icon: ArrowDown, label: 'Lower' },
  same: { Icon: Equal, label: 'The same' }, new: { Icon: Sparkles, label: 'New' },
};

function Review({ review, onNavigate }) {
  return (
    <Card className="coach-review">
      <SectionTitle icon={History} tone="move" aside={fmtDay(review.date)}>{review.title || 'Last workout'}</SectionTitle>
      <p className="coach-lead">Best set of each exercise against the time before.</p>
      <ul>
        {review.lifts.map(({ name, change, now, before }) => {
          const { Icon, label } = changes[change];
          return (
            <li key={name} className={'is-' + change}>
              <span title={label}><Icon size={15} strokeWidth={2.8} aria-label={label} /></span>
              <b>{name}</b>
              <div>{now}{before ? <small>was {before}</small> : <small>first time</small>}</div>
            </li>
          );
        })}
      </ul>
      <button className="coach-link" onClick={() => onNavigate('history')}>Workout history<ChevronRight size={16} /></button>
    </Card>
  );
}

export default function CoachPage({ data, plan, daily, nights, nutrition, onNavigate }) {
  const coach = useMemo(() => coachDay({ data, plan, daily, nights, nutrition }), [data, plan, daily, nights, nutrition]);
  const { week, targets, eat, report, review } = coach;
  const { facts = [], learned = [], weeks = [] } = data.coachNotes || {};
  const remembered = [...facts, ...learned];
  const flags = data.coach?.flags || [];
  const written = data.coach?.weeklyReview?.trim();

  return (
    <div className="dashboard-grid coach-page">
      <Brief coach={coach} daily={daily} onNavigate={onNavigate} />
      {week && <WeekNotes week={week} before={weeks[1]} onNavigate={onNavigate} />}
      <div className="coach-column">
        {hasItems(targets) && <Targets targets={targets} />}
        {review && hasItems(review.lifts) && <Review review={review} onNavigate={onNavigate} />}
      </div>
      <div className="coach-column">
        {eat && <Eat eat={eat} onNavigate={onNavigate} />}
        <Week report={report} onNavigate={onNavigate} />
      </div>
      {(hasItems(flags) || hasItems(remembered) || written) && (
        <Card className="wide-card coach-notes">
          {written && <details>
            <summary><ClipboardList size={18} />Full weekly report<ChevronDown size={17} /></summary>
            <Note text={written} />
          </details>}
          {(hasItems(flags) || hasItems(remembered)) && <details>
            <summary><Brain size={18} />What the coach remembers<ChevronDown size={17} /></summary>
            {hasItems(remembered) && <ul className="coach-memory">
              {remembered.map(({ text, since }) => <li key={text}>{text}<small>Since {fmtDay(since)}</small></li>)}
            </ul>}
            {hasItems(flags) && <ul className="coach-flags">{flags.map((f, i) => <li key={i}><Note text={f} /></li>)}</ul>}
          </details>}
        </Card>
      )}
    </div>
  );
}
