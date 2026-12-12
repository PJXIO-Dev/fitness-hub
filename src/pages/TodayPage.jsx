import React, { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Beef, Coffee, ChevronRight, Dumbbell,
  Flame, Footprints, HeartPulse, Moon, Percent, Scale, Sparkles, Target, Waves,
} from 'lucide-react';
import { Card, Delta, SectionTitle } from '../components/Card.jsx';
import Ring from '../components/Ring.jsx';
import ActivityRings from '../components/Rings.jsx';
import Tile from '../components/Tile.jsx';
import { avg, fmtDay, isNum, nf, parseDay, pct } from '../lib/fitness.js';
import { fmtDuration, parsePlanLine, parsePrescription } from '../lib/insights.js';
import { briefing, checkProgress } from '../lib/daily.js';
import { sleepGoal } from '../lib/sleep.js';
import WeeklyVolume from '../components/WeeklyVolume.jsx';

function PanelHeading({ children, action, onClick }) {
  return (
    <div className="panel-heading">
      <h2>{children}</h2>
      <button type="button" onClick={onClick} aria-label={action}>
        <ArrowUpRight size={19} />
      </button>
    </div>
  );
}

function NextWorkout({ plan, daily, onNavigate }) {
  const exercises = plan?.exercises || [];
  const hasPlan = !!plan?.title || exercises.length > 0;
  const sets = exercises.map((line) => parsePrescription(parsePlanLine(line).prescription).sets);
  const total = sets.every(isNum) ? sets.reduce((sum, value) => sum + value, 0) : null;

  return (
    <section className={daily.resting ? 'next-session rest-day' : 'next-session'}>
      {daily.resting ? <>
        <p><Coffee size={17} /> Today</p>
        <h1>Rest day</h1>
        <div className="session-facts">{hasPlan ? 'Up next · ' + (plan.title || 'Workout plan') : 'Training resumes when you’re ready.'}</div>
      </> : <>
        <p><Dumbbell size={17} /> {hasPlan ? 'Next workout' : 'Training'}</p>
        <h1>{hasPlan ? plan.title || 'Workout plan' : 'Training history'}</h1>
        {exercises.length > 0 && (
          <div className="session-facts">
            {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'}
            {total > 0 && <span>{total} sets</span>}
          </div>
        )}
      </>}
      <div className="session-actions">
        <button onClick={() => hasPlan ? onNavigate('coach', null, 'next') : onNavigate('training')}>
          {hasPlan ? 'View workout' : 'View training'} <ArrowRight size={17} />
        </button>
        <button className="rest-toggle" onClick={daily.toggleRest}>
          {daily.resting ? 'Undo rest' : 'Rest today'}
        </button>
      </div>
    </section>
  );
}

function DailyNutrition({ macros, targets, onNavigate }) {
  const remaining = isNum(targets?.kcal) && isNum(macros?.kcal) ? targets.kcal - macros.kcal : null;
  const calories = remaining == null ? macros?.kcal ?? targets?.kcal : Math.abs(remaining);
  const caption = remaining == null
    ? (isNum(macros?.kcal) ? 'kcal logged' : 'kcal target')
    : (remaining < 0 ? 'kcal over' : 'kcal left');

  return (
    <Card>
      <PanelHeading action="View nutrition" onClick={() => onNavigate('nutrition')}>Daily nutrition</PanelHeading>
      <div className="nutrition-summary">
        {isNum(calories) && (
          <Ring value={macros?.kcal} goal={targets?.kcal} size={164} stroke={12}
            color="var(--fuel)" label={`${nf(calories)} ${caption}`}>
            <Flame size={22} />
            <b>{nf(calories)}</b>
            <small>{caption}</small>
          </Ring>
        )}
        <div className="macro-list">
          {[
            ['proteinG', 'Protein', 'protein'],
            ['carbsG', 'Carbs', 'carbs'],
            ['fatG', 'Fat', 'fat'],
          ].map(([key, label, tone]) => {
            const value = macros?.[key];
            const goal = targets?.[key];
            if (!isNum(value) && !isNum(goal)) return null;
            return (
              <div key={key} className={`tone-${tone}`}>
                <div className="macro-line">
                  <b><i className="macro-dot" />{label}</b>
                  <span>{nf(value)}{isNum(goal) && ` / ${nf(goal)}`} g</span>
                </div>
                {goal > 0 && (
                  <div className="meter">
                    <i style={{ width: `${Math.min(100, pct(value, goal))}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function RecentWorkouts({ workouts, onNavigate }) {
  return (
    <Card>
      <PanelHeading action="View all training" onClick={() => onNavigate('training')}>Recent workouts</PanelHeading>
      {workouts.map((workout) => (
        <button className="recent-row" key={workout.id} onClick={() => onNavigate('training', workout.id)}>
          <span className="recent-date">
            {fmtDay(workout.date, { month: 'short' })}
            <b>{parseDay(workout.date).getDate()}</b>
          </span>
          <span>
            <b>{workout.title}</b>
            <small>{[
              fmtDuration(workout.durationMin),
              isNum(workout.volumeKg) && `${nf(workout.volumeKg)} kg`,
            ].filter(Boolean).join(' · ')}</small>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </Card>
  );
}

function DailySteps({ today, trend }) {
  const byDate = new Map((trend ?? []).filter((d) => isNum(d.value)).map((d) => [d.date, d.value]));
  const end = today.date ? parseDay(today.date) : new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end);
    d.setDate(end.getDate() - (6 - i));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const isToday = iso === today.date;
    return { date: iso, isToday, value: isToday && isNum(today.steps) ? today.steps : (byDate.get(iso) ?? null) };
  });
  const [selectedDate, setSelectedDate] = useState(today.date || days[6].date);
  const sel = days.find((d) => d.date === selectedDate) || days[6];
  const withValues = days.filter((d) => isNum(d.value));
  const max = Math.max(1, ...withValues.map((d) => d.value));
  const hasGoal = isNum(today.stepsGoal) && today.stepsGoal > 0;
  const hasSteps = isNum(sel.value);
  const label = hasSteps
    ? hasGoal
      ? `of ${nf(today.stepsGoal)} steps`
      : 'steps recorded'
    : sel.isToday
      ? 'No steps recorded yet today'
      : 'No steps recorded';

  if (!withValues.length) {
    return (
      <Card className="quiet-steps">
        <SectionTitle icon={Footprints} tone="move">Daily steps</SectionTitle>
        <strong className="font-display">{hasGoal ? nf(today.stepsGoal) : '–'}</strong>
        <span>{hasGoal ? ' step goal' : ' steps'}</span>
        <p>No steps recorded in the last seven days.</p>
        {isNum(today.activeKcal) && <p>{nf(today.activeKcal)} active kcal today</p>}
      </Card>
    );
  }

  return (
    <section className="steps-panel">
      <h2>
        <Footprints size={19} />
        Daily steps
      </h2>
      <div className="day-strip" role="group" aria-label="Pick a day">
        {days.map((d) => (
          <button
            key={d.date}
            type="button"
            className={d.isToday ? 'is-today' : undefined}
            aria-pressed={d.date === sel.date}
            aria-label={fmtDay(d.date, { weekday: 'long', month: 'long', day: 'numeric' })}
            onClick={() => setSelectedDate(d.date)}
          >
            {fmtDay(d.date, { weekday: 'short' })}
            <b>{parseDay(d.date).getDate()}</b>
          </button>
        ))}
      </div>
      <div className="steps-total">
        <div>
          {hasSteps && <strong>{nf(sel.value)}</strong>}
          <p>{label}</p>
        </div>
        {hasGoal && (
          <Ring
            value={sel.value || 0}
            goal={today.stepsGoal}
            size={92}
            stroke={9}
            color="var(--accent)"
            label={hasSteps ? `${nf(pct(sel.value, today.stepsGoal))}% of step goal` : 'No steps recorded'}
          >
            <b>{hasSteps ? `${nf(pct(sel.value, today.stepsGoal))}%` : '–'}</b>
          </Ring>
        )}
      </div>
      <figure className="steps-history">
        <figcaption>
          {fmtDay(sel.date, { weekday: 'short', month: 'short', day: 'numeric' })}
          <span>last 7 days</span>
        </figcaption>
        <div className="step-columns">
          {days.map((d) => (
            <div key={d.date} title={isNum(d.value) ? `${fmtDay(d.date)} · ${nf(d.value)} steps` : fmtDay(d.date)}>
              <span className="bar-slot">
                {d.date === sel.date && isNum(d.value) && <b className="bar-value">{nf(d.value)}</b>}
              </span>
              <span className="bar-well">
                <i
                  style={{ height: `${isNum(d.value) ? (100 * d.value) / max : 0}%` }}
                  className={d.date === sel.date ? 'current-bar' : ''}
                />
              </span>
              <small>{fmtDay(d.date, { weekday: 'short' })}</small>
            </div>
          ))}
        </div>
      </figure>
      {isNum(today.activeKcal) && (
        <div className="active-energy">
          <Flame size={16} />
          Active energy today
          <b>{nf(today.activeKcal)} kcal</b>
        </div>
      )}
    </section>
  );
}

export default function TodayPage({ data, plan, daily, onNavigate }) {
  const { profile, today = {}, targets = {}, macrosToday = {}, trends, coach, workouts = [] } = data;
  const t = trends || {};
  const spark = (key) => (t[key] || []).map((d) => d.value).filter(isNum);

  const rings = [
    (isNum(today.steps) || isNum(today.stepsGoal)) && {
      key: 'steps',
      label: 'Steps',
      icon: Footprints,
      tone: 'move',
      color: 'var(--move)',
      value: today.steps,
      goal: today.stepsGoal,
      unit: 'steps',
    },
    isNum(targets?.kcal) && {
      key: 'kcal',
      label: 'Calories',
      icon: Flame,
      tone: 'fuel',
      color: 'var(--fuel)',
      value: macrosToday?.kcal,
      goal: targets.kcal,
      unit: 'kcal',
    },
    isNum(targets?.proteinG) && {
      key: 'protein',
      label: 'Protein',
      icon: Beef,
      tone: 'protein',
      color: 'var(--protein)',
      value: macrosToday?.proteinG,
      goal: targets.proteinG,
      unit: 'g',
    },
    isNum(today.sleepHours) && {
      key: 'sleep',
      label: 'Sleep',
      icon: Moon,
      tone: 'sleep',
      color: 'var(--sleep)',
      value: today.sleepHours,
      goal: sleepGoal(data) / 60,
      unit: 'h',
      digits: 1,
    },
  ].filter(Boolean);

  const sleepMinutes = isNum(today?.sleepHours) ? Math.round(today.sleepHours * 60) : null;
  const sleepAvg = avg(t.sleep);
  const hrAvg = avg(t.restingHr);
  const hrvAvg = avg(t.hrv);
  const weightGap =
    isNum(today?.weightKg) && isNum(profile?.targetWeightKg) ? today.weightKg - profile.targetWeightKg : null;
  const recent = [...workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const focus = briefing(data, plan, daily.resting);
  const { done, total } = checkProgress(data, plan, daily);
  const hasNutrition = ['kcal', 'proteinG', 'carbsG', 'fatG'].some(
    (key) => isNum(targets?.[key]) || isNum(macrosToday?.[key]),
  );
  const notYet = 'Not logged yet';

  const tiles = [
    {
      key: 'weight',
      label: 'Weight',
      icon: Scale,
      tone: 'move',
      value: isNum(today.weightKg) ? nf(today.weightKg, 1) : '–',
      unit: isNum(today.weightKg) ? 'kg' : '',
      sub:
        weightGap !== null
          ? `${nf(Math.abs(weightGap), 1)} kg ${weightGap > 0 ? 'above' : weightGap < 0 ? 'below' : 'from'} target`
          : isNum(today.weightKg)
            ? 'Latest reading'
            : notYet,
      spark: spark('weight'),
      sparkColor: 'var(--move)',
      empty: !isNum(today.weightKg),
    },
    {
      key: 'bodyFat',
      label: 'Body fat',
      icon: Percent,
      tone: 'fuel',
      value: isNum(today.bodyFatPct) ? nf(today.bodyFatPct, 1) : '–',
      unit: isNum(today.bodyFatPct) ? '%' : '',
      sub: isNum(today.bodyFatPct) ? 'Latest reading' : notYet,
      empty: !isNum(today.bodyFatPct),
    },
    {
      key: 'sleep',
      label: 'Sleep',
      icon: Moon,
      tone: 'sleep',
      value: sleepMinutes !== null ? `${Math.floor(sleepMinutes / 60)}h ${sleepMinutes % 60}m` : '–',
      unit: '',
      sub:
        sleepMinutes !== null && sleepAvg != null ? (
          <>
            <Delta value={today.sleepHours - sleepAvg} unit=" h" digits={1} /> vs 7-day avg
          </>
        ) : sleepMinutes !== null ? (
          'Last night'
        ) : (
          notYet
        ),
      spark: spark('sleep'),
      sparkColor: 'var(--sleep)',
      empty: sleepMinutes === null,
    },
    {
      key: 'restingHr',
      label: 'Resting HR',
      icon: HeartPulse,
      tone: 'heart',
      value: isNum(today.restingHr) ? nf(today.restingHr) : '–',
      unit: isNum(today.restingHr) ? 'bpm' : '',
      sub:
        isNum(today.restingHr) && hrAvg != null ? (
          <>
            <Delta value={today.restingHr - hrAvg} unit=" bpm" goodWhen="down" digits={1} /> vs 7-day avg
          </>
        ) : isNum(today.restingHr) ? (
          'Latest reading'
        ) : (
          notYet
        ),
      spark: spark('restingHr'),
      sparkColor: 'var(--heart)',
      empty: !isNum(today.restingHr),
    },
    {
      key: 'hrv',
      label: 'HRV',
      icon: Waves,
      tone: 'move',
      value: isNum(today.hrv) ? nf(today.hrv) : '–',
      unit: isNum(today.hrv) ? 'ms' : '',
      sub:
        isNum(today.hrv) && hrvAvg != null ? (
          <>
            <Delta value={today.hrv - hrvAvg} unit=" ms" digits={1} /> vs 7-day avg
          </>
        ) : isNum(today.hrv) ? (
          'Latest reading'
        ) : (
          notYet
        ),
      spark: spark('hrv'),
      sparkColor: 'var(--move)',
      empty: !isNum(today.hrv),
    },
  ];

  return (
    <div className="dashboard-grid overview">
      <NextWorkout plan={plan} daily={daily} onNavigate={onNavigate} />
      {(plan || coach?.todayNote || daily.resting) && (
        <button className="coach-preview" onClick={() => onNavigate('coach')} aria-label="View coach">
          <span><Sparkles size={16} /> Coach · {done} of {total} done</span>
          <strong>{focus.title}</strong>
          <small>{daily.resting ? focus.detail : focus.caption}</small>
          <ArrowUpRight size={20} />
        </button>
      )}
      <WeeklyVolume series={t.weeklyVolume} />
      {hasNutrition && <DailyNutrition macros={macrosToday} targets={targets} onNavigate={onNavigate} />}
      {!!recent.length && <RecentWorkouts workouts={recent} onNavigate={onNavigate} />}
      <DailySteps today={today} trend={t.steps} />

      {rings.some((item) => isNum(item.value) && item.value > 0) && (
        <Card>
          <SectionTitle icon={Target}>Daily goals</SectionTitle>
          <ActivityRings rings={rings} />
        </Card>
      )}
      <Card className="wide-card">
        <SectionTitle icon={HeartPulse} tone="heart">Body &amp; recovery</SectionTitle>
        {tiles.some((tile) => !tile.empty) ? (
          <div className="tiles">
            {tiles.map((tile) => (
              <Tile
                key={tile.key}
                onClick={tile.key === 'sleep' ? () => onNavigate('sleep') : undefined}
                icon={tile.icon}
                tone={tile.tone}
                label={tile.label}
                value={tile.value}
                unit={tile.unit}
                sub={tile.sub}
                spark={tile.spark}
                sparkColor={tile.sparkColor}
                empty={tile.empty}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No weight, body fat, sleep or heart readings yet.</p>
        )}
      </Card>
    </div>
  );
}
