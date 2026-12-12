import React, { useState } from 'react';
import {
  ArrowUpRight,
  Beef,
  Clock,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Layers,
  Moon,
  NotebookPen,
  Percent,
  Scale,
  Target,
  Timer,
  Utensils,
  Waves,
  Weight,
} from 'lucide-react';
import { Card, Delta, SectionTitle } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { HeroArt } from '../components/Icons.jsx';
import Ring from '../components/Ring.jsx';
import ActivityRings from '../components/Rings.jsx';
import Tile from '../components/Tile.jsx';
import { avg, fmtDay, fmtLongDay, greeting, isNum, nf, parseDay, pct } from '../lib/fitness.js';
import { fmtDuration, setsOf, workoutGroups } from '../lib/insights.js';

function SectionLink({ children, onClick }) {
  return (
    <button className="section-link" type="button" onClick={onClick}>
      {children}
      <ArrowUpRight size={16} />
    </button>
  );
}

function Hero({ data }) {
  const { profile, today = {}, targets = {}, workouts = [] } = data;
  const firstName = profile?.name?.split(' ')[0];
  const initials = (profile?.name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const last = [...workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  const daysAgo =
    last && today.date ? Math.round((parseDay(today.date) - parseDay(last.date)) / 86400000) : null;
  const lead =
    isNum(targets?.kcal) && isNum(targets?.proteinG)
      ? `Today's target is ${nf(targets.kcal)} kcal with ${nf(targets.proteinG)} g of protein.`
      : profile?.goal
        ? `Working toward: ${profile.goal}.`
        : 'Your training, nutrition and recovery in one place.';
  const lastLabel =
    daysAgo == null ? null : daysAgo <= 0 ? 'Last session today' : daysAgo === 1 ? 'Last session yesterday' : `Last session ${daysAgo} days ago`;

  return (
    <section className="hero">
      <div>
        <div className="hero-top">
          {initials && (
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
          )}
          {today.date && <p className="report-date">{fmtLongDay(today.date)}</p>}
        </div>
        <h1>
          {greeting(data.lastUpdated)}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="lead">{lead}</p>
        <div className="hero-chips">
          {profile?.goal && (
            <span className="hero-chip is-gold">
              <Target size={15} />
              {profile.goal}
            </span>
          )}
          {workouts.length > 0 && (
            <span className="hero-chip">
              <Dumbbell size={15} />
              {workouts.length} sessions logged
            </span>
          )}
          {lastLabel && (
            <span className="hero-chip">
              <Timer size={15} />
              {lastLabel}
            </span>
          )}
        </div>
      </div>
      <HeroArt />
    </section>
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
            label={`${nf(pct(sel.value || 0, today.stepsGoal))}% of step goal`}
          >
            <b>{hasSteps ? `${nf(pct(sel.value, today.stepsGoal))}%` : '0%'}</b>
          </Ring>
        )}
      </div>
      {!!withValues.length && (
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
      )}
      {!withValues.length && (
        <p className="steps-empty">
          <Footprints size={15} aria-hidden="true" />
          Your last seven days of steps appear here once your data syncs.
        </p>
      )}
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

function LatestSession({ workout, onNavigate }) {
  if (!workout) return null;
  const groups = workoutGroups(workout);
  const sets = (workout.exercises || []).reduce((t, e) => t + setsOf(e), 0);
  return (
    <Card className="is-interactive">
      <SectionTitle icon={Dumbbell} tone="move" aside={fmtDay(workout.date, { weekday: 'short', month: 'short', day: 'numeric' })}>
        Latest session
      </SectionTitle>
      <h3 className="font-display text-xl font-bold tracking-tight">{workout.title}</h3>
      <div className="workout-meta">
        {isNum(workout.durationMin) && (
          <span>
            <Clock size={13} /> {fmtDuration(workout.durationMin)}
          </span>
        )}
        {isNum(workout.volumeKg) && (
          <span>
            <Weight size={13} /> {nf(workout.volumeKg)} kg
          </span>
        )}
        {sets > 0 && (
          <span>
            <Layers size={13} /> {sets} sets
          </span>
        )}
      </div>
      {!!groups.length && (
        <div className="workout-chips">
          {groups.map((g) => (
            <span key={g.id} className="chip">
              {g.label} · {g.sets}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2">
        <SectionLink onClick={() => onNavigate('training')}>View training</SectionLink>
      </div>
    </Card>
  );
}

export default function TodayPage({ data, onNavigate }) {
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
      goal: 8,
      unit: 'h',
      digits: 1,
    },
  ].filter(Boolean);

  const macros = [
    ['proteinG', 'Protein', 'var(--protein)', 'tone-protein'],
    ['carbsG', 'Carbs', 'var(--carbs)', 'tone-carbs'],
    ['fatG', 'Fat', 'var(--fat)', 'tone-fat'],
  ].filter(([key]) => isNum(macrosToday?.[key]) || isNum(targets?.[key]));

  const sleepMinutes = isNum(today?.sleepHours) ? Math.round(today.sleepHours * 60) : null;
  const sleepAvg = avg(t.sleep);
  const hrAvg = avg(t.restingHr);
  const hrvAvg = avg(t.hrv);
  const weightGap =
    isNum(today?.weightKg) && isNum(profile?.targetWeightKg) ? today.weightKg - profile.targetWeightKg : null;
  const latest = [...workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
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
    <div className="dashboard-grid">
      <Hero data={data} />

      {!!rings.length && (
        <Card>
          <SectionTitle icon={Target} aside="today">
            Daily goals
          </SectionTitle>
          <ActivityRings rings={rings} />
        </Card>
      )}

      <DailySteps today={today} trend={t.steps} />

      {macros.length > 0 && (
        <Card>
          <SectionTitle icon={Utensils} tone="fuel" aside={isNum(targets?.kcal) ? `${nf(targets.kcal)} kcal target` : undefined}>
            Daily nutrition
          </SectionTitle>
          {isNum(macrosToday?.kcal) && (
            <div className="nutrition-total">
              <strong>{nf(macrosToday.kcal)}</strong> kcal
              {isNum(targets?.kcal) && (
                <p>
                  {macrosToday.kcal > targets.kcal
                    ? `${nf(macrosToday.kcal - targets.kcal)} kcal over ${nf(targets.kcal)}`
                    : `${nf(targets.kcal - macrosToday.kcal)} kcal remaining of ${nf(targets.kcal)}`}
                </p>
              )}
            </div>
          )}
          <div className="macro-list">
            {macros.map(([key, label, color, tone]) => (
              <div key={key}>
                <div className="macro-line">
                  <b>
                    <i className="macro-dot" style={{ background: color }} />
                    {label}
                  </b>
                  <span>
                    {nf(macrosToday?.[key])}
                    {isNum(targets?.[key]) && ` / ${nf(targets[key])}`} g
                  </span>
                </div>
                {isNum(macrosToday?.[key]) && targets?.[key] > 0 && (
                  <div className={`meter ${tone}`}>
                    <i style={{ width: `${Math.min(100, pct(macrosToday[key], targets[key]))}%`, background: color }} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <SectionLink onClick={() => onNavigate('nutrition')}>View nutrition</SectionLink>
        </Card>
      )}

      <Card>
        <SectionTitle icon={HeartPulse} tone="heart" aside="latest readings">
          Body &amp; recovery
        </SectionTitle>
        <div className="tiles">
          {tiles.map((tile) => (
            <Tile
              key={tile.key}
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
      </Card>

      <LatestSession workout={latest} onNavigate={onNavigate} />

      {coach?.todayNote ? (
        <Card className="quote-card">
          <SectionTitle icon={NotebookPen}>Coach note</SectionTitle>
          <div className="quote-mark" aria-hidden="true">
            &ldquo;
          </div>
          <p className="reading-text -mt-2">{coach.todayNote}</p>
          <SectionLink onClick={() => onNavigate('coach')}>View coach</SectionLink>
        </Card>
      ) : (
        <Card>
          <SectionTitle icon={NotebookPen}>Coach note</SectionTitle>
          <EmptyState icon={NotebookPen} title="No note for today">
            Your coach notes appear here once a review has been written.
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
