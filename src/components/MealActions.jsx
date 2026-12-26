import React from 'react';
import { ChevronDown, Trash2, Undo2 } from 'lucide-react';
import { ask } from '../lib/confirm.js';
import { fmtDay, fmtTime, nf } from '../lib/fitness.js';

export function RemoveMeal({ meal, book, date }) {
  if (!book) return null;
  const label = 'Remove ' + (meal.name || 'meal') + (meal.time ? ' · ' + fmtTime(meal.time) : '');
  async function remove() {
    if (await ask({
      icon: Trash2, title: 'Remove from ' + fmtDay(date) + '?', name: meal.name || 'Meal', yes: 'Remove',
      text: meal.local ? 'This entry will be deleted. Saved foods stay in your logbook.'
        : 'It won’t count toward your intake. You can restore it under Removed meals.',
    })) {
      book.change(meal.local ? { date, removeId: meal.id } : { date, hide: meal });
    }
  }
  return <button className="food-remove" type="button" aria-label={label} title={label} onClick={remove}>
    <Trash2 size={17} aria-hidden="true" />
  </button>;
}

export function RemovedMeals({ removed, book, date }) {
  if (!removed?.length || !book) return null;
  return <details className="intake-list">
    <summary>Removed meals ({removed.length})<ChevronDown size={16} /></summary>
    {removed.map((meal, index) => <div key={index}>
      <span>{meal.name || 'Meal'}<small>{fmtTime(meal.time)}</small></span>
      <button onClick={() => book.change({ date, restore: meal })}><Undo2 size={15} /> Restore</button>
    </div>)}
  </details>;
}

export function TodayMeals({ readings, book, date }) {
  const { meals, removed } = readings;
  if (!book || (!meals.length && !removed?.length)) return null;
  return <>
    {!!meals.length && <details className="intake-list">
      <summary>Manage meals ({meals.length})<ChevronDown size={16} /></summary>
      {meals.map((meal, index) => <div key={meal.id || index}>
        <span>{meal.name || 'Meal'}<small>{[fmtTime(meal.time), meal.kcal != null && nf(meal.kcal) + ' kcal'].filter(Boolean).join(' · ')}</small></span>
        <RemoveMeal meal={meal} book={book} date={date} />
      </div>)}
    </details>}
    <RemovedMeals removed={removed} book={book} date={date} />
  </>;
}
