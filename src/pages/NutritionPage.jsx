import React, { useRef, useState } from 'react';
import { Apple, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Coffee, Flame, History, Plus, Salad, UtensilsCrossed } from 'lucide-react';
import { Card, SectionTitle } from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { RemoveMeal, RemovedMeals } from '../components/MealActions.jsx';
import FoodBook, { SaveFood } from '../components/FoodBook.jsx';
import Ring from '../components/Ring.jsx';
import { ask } from '../lib/confirm.js';
import { fmtDay, fmtTime, fmtUpdated, isNum, nf, parseDay, pct } from '../lib/fitness.js';
import { loggedDay, mealsNewestFirst, nutritionEntries, nutritionWeek, offsetDay } from '../lib/nutrition.js';
import { validDate } from '../lib/stages.js';
import './nutrition.css';

const MACROS = [
  { key: 'proteinG', label: 'Protein', kcalPerG: 4, tone: 'protein' },
  { key: 'carbsG', label: 'Carbs', kcalPerG: 4, tone: 'carbs' },
  { key: 'fatG', label: 'Fat', kcalPerG: 9, tone: 'fat' },
];

function mealIcon(time) {
  if (typeof time !== 'string' || !time) return UtensilsCrossed;
  const h = Number(time.split(':')[0]);
  if (!Number.isInteger(h) || h < 0 || h > 23) return UtensilsCrossed;
  if (h < 11) return Coffee;
  if (h < 15) return Salad;
  if (h < 18) return Apple;
  return UtensilsCrossed;
}

function MealThumb({ meal }) {
  const [failedUrl, setFailedUrl] = React.useState(null);
  if (meal.photoUrl && meal.photoUrl !== failedUrl) {
    return (
      <img
        src={meal.photoUrl}
        alt={meal.name}
        loading="lazy"
        onError={() => setFailedUrl(meal.photoUrl)}
        className="meal-thumb"
      />
    );
  }
  const Icon = mealIcon(meal.time);
  return (
    <span className="chip-icon lg tone-fuel" aria-hidden="true">
      <Icon size={22} strokeWidth={2.1} />
    </span>
  );
}

function DateBar({ selected, today, dates, entries, select }) {
  const yesterday = offsetDay(today, -1);
  const label = selected === today ? 'Today' : selected === yesterday ? 'Yesterday' :
    fmtDay(selected, { weekday: 'long' });
  // The strip slides in from the side the new week lies on.
  const [shown, setShown] = useState({ start: dates[0] });
  if (shown.start !== dates[0]) setShown({ start: dates[0], from: dates[0] < shown.start ? 'left' : 'right' });
  const slide = weeks => select(offsetDay(selected, 7 * weeks));
  const touch = useRef(null);
  function endSwipe(event) {
    const { clientX, clientY } = event.changedTouches[0];
    const x = clientX - touch.current.x;
    const y = clientY - touch.current.y;
    if (Math.abs(x) < 45 || Math.abs(x) < 2 * Math.abs(y)) return;
    event.preventDefault(); // The finger must not also pick the day it lifts from.
    slide(x > 0 ? -1 : 1);
  }
  return (
    <section className="food-calendar wide-card" aria-label="Nutrition history">
      <div className="date-controls">
        <button aria-label="Previous week" onClick={() => slide(-1)}><ChevronLeft size={19} /></button>
        <label className="calendar-picker">
          <CalendarDays size={17} />
          <span aria-live="polite">{label}, {fmtDay(selected, {
            month: 'short', day: 'numeric', year: selected.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined,
          })}</span>
          <input aria-label="Choose nutrition date" type="date" max={today} value={selected}
            onChange={event => select(event.target.value)} />
        </label>
        <button aria-label="Next week" disabled={dates.includes(today)}
          onClick={() => slide(1)}><ChevronRight size={19} /></button>
      </div>
      <div key={dates[0]} className={'food-days' + (shown.from ? ' from-' + shown.from : '')} role="group" aria-label="Select day"
        onTouchStart={({ touches: [{ clientX: x, clientY: y }] }) => { touch.current = { x, y }; }} onTouchEnd={endSwipe}>
        {dates.map(date => (
          <button key={date} aria-pressed={date === selected}
            aria-label={fmtDay(date, { weekday: 'long', month: 'long', day: 'numeric' }) +
              (loggedDay(entries[date]) ? ', logged' : ', no entry')}
            onClick={() => select(date)}>
            {fmtDay(date, { weekday: 'short' })}
            <b>{parseDay(date).getDate()}</b>
            <i className={loggedDay(entries[date]) ? 'recorded' : ''} />
          </button>
        ))}
      </div>
    </section>
  );
}

function MacroSplit({ macros }) {
  if (!MACROS.every(m => isNum(macros[m.key]))) return null;
  const calories = MACROS.map(m => macros[m.key] * m.kcalPerG);
  const total = calories.reduce((sum, value) => sum + value, 0);
  if (!total) return null;
  return (
    <details className="macro-split" title="Estimated from grams">
      <summary>Calories by macro <ChevronDown size={15} /></summary>
      <div>
        {MACROS.map((m, i) => (
          <div key={m.key} className={'tone-' + m.tone}>
            <span>{m.label}</span>
            <b>{nf(pct(calories[i], total))}%</b>
            <span>{nf(calories[i])} kcal</span>
          </div>
        ))}
      </div>
    </details>
  );
}

function Intake({ entry, targets, current }) {
  const { macros } = entry;
  const { kcal } = macros;
  const goal = targets?.kcal;
  const delta = isNum(kcal) && goal > 0 ? goal - kcal : null;
  const comparison = delta === 0 ? 'Target reached' : nf(Math.abs(delta)) +
    (delta < 0 ? ' kcal over target' : current ? ' kcal left' : ' kcal below target');
  const hasTargets = !!Object.keys(entry.targets || {}).length;
  const aside = !hasTargets && !current && goal > 0 ? 'vs current targets' : delta != null ? comparison : null;
  return (
    <Card className="food-intake">
      <SectionTitle icon={Flame} tone="fuel" aside={aside}>
        {entry.meals.length ? 'Daily intake' : 'Daily totals'}
      </SectionTitle>
      {isNum(kcal) && (
        <div className="food-energy" title={delta != null ? comparison : undefined}>
          <div>
            <strong>{nf(kcal)}</strong> kcal
            {delta != null && <span> / {nf(goal)}</span>}
          </div>
          {goal > 0 && (
            <Ring value={kcal} goal={goal} size={78} stroke={8} color="var(--food-orange)"
              label={nf(pct(kcal, goal)) + '% of calorie target'}>
              <b>{nf(pct(kcal, goal))}%</b>
            </Ring>
          )}
        </div>
      )}
      {MACROS.filter(m => isNum(macros[m.key])).map(m => {
        const value = macros[m.key];
        const target = targets?.[m.key];
        return (
          <div className={'food-macro tone-' + m.tone} key={m.key}>
            <div className="macro-line">
              <b>{m.label}</b>
              <span><strong>{nf(value, 1)} g</strong>{target > 0 && ' / ' + nf(target, 1) + ' g'}</span>
            </div>
            {target > 0 && <div className="meter">
              <i style={{ width: Math.min(100, pct(value, target)) + '%' }} />
            </div>}
          </div>
        );
      })}
      {entry.partial?.length ? <p className="food-source">Some meals have incomplete nutrition data. Totals include known amounts only.</p>
        : <MacroSplit macros={macros} />}
    </Card>
  );
}

function Meals({ meals, book, date, onAdd }) {
  if (!meals.length) return null;
  return (
    <section className="food-log">
      <SectionTitle icon={UtensilsCrossed} tone="fuel" aside={
        <span className="meal-count">
          <span>{meals.length}</span>
          {onAdd && <button type="button" className="meal-add" aria-label="Log meal" title="Log meal" onClick={onAdd}>
            <Plus size={19} strokeWidth={2.6} aria-hidden="true" />
          </button>}
        </span>
      }>Meals</SectionTitle>
      {mealsNewestFirst(meals).map((meal, index) => (
        <Card key={meal.id || index} className="meal-card">
          <MealThumb meal={meal} />
          <div className="min-w-0">
            {meal.time && <div className="meal-time">{fmtTime(meal.time)}{meal.local && ' · Manual'}</div>}
            <h3 className="meal-name font-display">{meal.name || 'Meal'}{meal.local && meal.count !== 1 && ' × ' + nf(meal.count, 2)}</h3>
            <div className="meal-macros">
              {MACROS.filter(m => isNum(meal[m.key])).map(m => (
                <span className={'pill tone-' + m.tone} key={m.key}>{m.label[0]} {nf(meal[m.key], 1)}g</span>
              ))}
            </div>
          </div>
          <div className="meal-actions">
            <div className="meal-tools">
              <SaveFood food={meal} book={book} />
              <RemoveMeal meal={meal} book={book} date={date} />
            </div>
            {isNum(meal.kcal) && <div className="meal-kcal font-display">
              <b>{nf(meal.kcal)}</b><span>kcal</span>
            </div>}
          </div>
        </Card>
      ))}
    </section>
  );
}

function WeekSummary({ week }) {
  return (
    <Card className="food-week">
      <div className="week-caption">
        <h2>7-day overview</h2>
        <span>{fmtDay(week.dates[0])} – {fmtDay(week.dates.at(-1))}</span>
      </div>
      <dl title="Averages include recorded values only, including partial days.">
        <div><dt>Logged days</dt><dd>{week.count} <small>/ 7</small></dd></div>
        <div><dt>Avg. calories</dt><dd>{nf(week.calories)} <small>kcal</small></dd></div>
        <div><dt>Avg. protein</dt><dd>{nf(week.protein, 1)} <small>g</small></dd></div>
      </dl>
    </Card>
  );
}

export default function NutritionPage({ data, daily, nutrition }) {
  const [date, setDate] = useState(null);
  const [message, setMessage] = useState('');
  const [notice, notify] = useState('');
  const bookDialog = useRef(null);
  const latest = useRef(nutrition);
  latest.current = nutrition;
  React.useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const today = daily.date;
  const selected = date && date < today ? date : today;
  const entries = nutrition?.entries ?? nutritionEntries(data);
  const dates = Object.keys(entries).filter(d => d <= today && loggedDay(entries[d])).sort().reverse();
  const entry = entries[selected];
  const targets = Object.keys(entry?.targets || {}).length ? entry.targets : data.targets;
  const week = nutritionWeek(entries, today, selected);
  function select(value) {
    if (!validDate(value) || value > today) return;
    setDate(value === today ? null : value);
  }
  async function clearArchive() {
    if (!await ask({
      icon: History, title: 'Clear saved history?', yes: 'Clear',
      text: 'This clears the nutrition history saved in this browser. Synced meals, manual entries and saved foods stay.',
    })) return;
    // The feed may have refreshed while the question was open.
    setMessage(latest.current.clear() ? 'Saved history cleared.' : 'Could not clear browser storage.');
  }

  return (
    <div className="dashboard-grid food-page">
      <header className="food-heading wide-card">
        <h1>Nutrition</h1>
        <div className="food-tools">
          {selected !== today && <button onClick={() => select(today)}>Today</button>}
          {nutrition?.book && <FoodBook key={selected} ref={bookDialog} book={nutrition.book} entries={entries} date={selected} notify={notify} />}
        </div>
      </header>
      {notice && <p className="food-toast" role="status">{notice}</p>}
      {nutrition?.book?.sync && (
        <p className={'wide-card food-sync-status' + (nutrition.book.sync.status === 'error' ? ' is-error' : '')}
          role={nutrition.book.sync.status === 'error' ? 'alert' : 'status'}>
          {nutrition.book.sync.status === 'error'
            ? (nutrition.book.sync.configured ? 'GitHub connected · meals did not reach the repository. ' : 'GitHub sync failed. ')
              + (nutrition.book.sync.message || 'Sync failed.')
            : nutrition.book.sync.configured
              ? nutrition.book.sync.status === 'syncing' ? 'GitHub connected · syncing meals…'
                : 'GitHub connected · manual meals are stored in public/logbook.json'
              : 'GitHub not connected · manual meals stay in this browser until you open Logbook and store them on GitHub.'}
        </p>
      )}
      {nutrition?.book?.persisted === false && <p className="wide-card" role="alert">Browser storage unavailable. Your manual entries and saved foods are available only for this visit.</p>}
      <DateBar selected={selected} today={today} dates={week.dates} entries={entries} select={select} />
      <div className="food-column">
        {entry ? <>
          {Object.keys(entry.macros).length > 0 && <Intake entry={entry} targets={targets} current={selected === today} />}
          <Meals meals={entry.meals} book={nutrition?.book} date={selected}
            onAdd={nutrition?.book ? () => bookDialog.current?.open() : undefined} />
          <RemovedMeals removed={entry.removed} book={nutrition?.book} date={selected} />
        </> : (
          <Card className="food-empty">
            <EmptyState icon={UtensilsCrossed} title={selected === today ? 'No meals logged yet' : 'No meals logged this day'} />
            {nutrition?.book && <button className="latest-food food-primary" onClick={() => bookDialog.current?.open()}>
              <Plus size={17} strokeWidth={2.6} />Log a meal
            </button>}
            {dates.length > 0 && <button className="latest-food" onClick={() => select(dates[0])}>
              View latest entry · {fmtDay(dates[0])}<ChevronRight size={16} />
            </button>}
          </Card>
        )}
      </div>
      <div className="food-column">
        <WeekSummary week={week} />
        <details className="dashboard-card food-archive">
          <summary><History size={18} />Logged days ({dates.length})<ChevronDown size={17} /></summary>
          {dates.map(day => {
            const { macros, source, updated } = entries[day];
            const provenance = source === 'review' ? 'Weekly review' : updated ? 'Synced ' + fmtUpdated(updated) : '';
            return (
              <button key={day} title={provenance} aria-pressed={selected === day} onClick={event => {
                select(day);
                event.currentTarget.closest('details').open = false;
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}>
                <b>{fmtDay(day, { month: 'short', day: 'numeric', year: 'numeric' })}{source === 'review' && ' · Review'}</b>
                <span>{[isNum(macros.kcal) && nf(macros.kcal) + ' kcal',
                  isNum(macros.proteinG) && nf(macros.proteinG) + ' g protein'].filter(Boolean).join(' · ')}</span>
              </button>
            );
          })}
          {nutrition?.persisted &&
            <button className="clear-food" onClick={clearArchive}>Clear saved history</button>}
          {message && <p role="status" className="food-source">{message}</p>}
        </details>
        {nutrition?.persisted === false && <p role="status" className="food-source">
          Browser storage unavailable. New entries are visible for this visit only.
        </p>}
      </div>
    </div>
  );
}
