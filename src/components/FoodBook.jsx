import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Bookmark, Plus, Search, X } from 'lucide-react';
import { ask } from '../lib/confirm.js';
import { fmtDay, fmtUpdated, isNum, nf } from '../lib/fitness.js';
import { canSave, foodKey, recentFoods, serving } from '../lib/foodBook.js';
import { LOGBOOK_REPO } from '../lib/logbookSync.js';

const nutrients = [
  ['kcal', 'Calories', 'kcal'], ['proteinG', 'Protein', 'g'],
  ['carbsG', 'Carbs', 'g'], ['fatG', 'Fat', 'g'],
];
function details(food) {
  return nutrients.filter(([key]) => isNum(food[key]))
    .map(([key, label, unit]) => (key === 'kcal' ? '' : label[0] + ' ') + nf(food[key], 1) + (key === 'kcal' ? ' ' : '') + unit).join(' · ');
}

const askForget = food => ask({
  icon: Bookmark, title: 'Remove from saved foods?', name: food.name || 'Food', yes: 'Remove',
  text: 'It will leave your logbook. Meals you already logged stay.',
});

export function SaveFood({ food, book }) {
  if (!book || !canSave(food)) return null;
  const item = food.portion || food;
  const saved = book.saved.some(other => foodKey(other) === foodKey(item));
  const label = saved ? 'Remove from saved foods' : 'Save to logbook';
  async function toggle() {
    if (saved && !await askForget(item)) return;
    book.change({ food: item, save: !saved, forget: saved });
  }
  return (
    <button type="button" className="food-save" aria-label={label + ' · ' + food.name}
      title={label} aria-pressed={saved} onClick={toggle}>
      <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

function RemoveFood({ food, book }) {
  if (!book || !canSave(food)) return null;
  const item = food.portion || food;
  async function remove() {
    if (await askForget(item)) book.change({ food: item, forget: true });
  }
  return (
    <button type="button" className="food-forget" aria-label={'Remove ' + (item.name || 'food') + ' from logbook'}
      title="Remove from logbook" onClick={remove}>
      <X size={19} aria-hidden="true" />
    </button>
  );
}

function FoodEntry({ item, date, book, close }) {
  const [count, setCount] = useState('1');
  const [save, setSave] = useState(false);
  const [error, setError] = useState('');
  const current = item && Number(count) > 0 && Number(count) <= 100 ? serving(item, Number(count)) : null;
  const alreadySaved = item && book.saved.some(f => foodKey(f) === foodKey(item));
  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const onlySave = event.nativeEvent.submitter?.value === 'save';
    const food = item || { name: values.get('name').trim() };
    if (!item) {
      for (const [key] of nutrients) if (values.get(key) !== '') food[key] = Number(values.get(key));
    }
    if (!canSave(food)) return setError('Enter a food name and calories per serving.');
    book.change({ food, save: save || onlySave, date: onlySave ? null : date,
      time: values.get('time'), count: Number(count) });
    close(onlySave ? 'Saved ' + food.name : 'Logged ' + food.name + ' · ' + fmtDay(date));
  }
  return (
    <form onSubmit={submit} className="food-entry">
      {item ? <div className="food-chosen">
        <h3>{item.name}</h3><small>{current && details(current)}</small>
      </div> : <>
        <label>Food and serving
          <input required name="name" maxLength={150} placeholder="Greek yogurt, 170 g" />
        </label>
        <div className="food-fields">
          {nutrients.map(([key, label, unit]) => (
            <label key={key}>{label} ({unit})
              <input name={key} type="number" min="0" max="99999" step="any" inputMode="decimal"
                required={key === 'kcal'} placeholder={key === 'kcal' ? 'Per serving' : 'Optional'} />
            </label>
          ))}
        </div>
      </>}
      <div className="food-fields">
        <label>Servings
          <input required type="number" min="0.01" max="100" step="any" inputMode="decimal"
            value={count} onChange={e => setCount(e.target.value)} />
        </label>
        <label>Time
          <input type="time" name="time" required defaultValue={new Date().toTimeString().slice(0, 5)} />
        </label>
      </div>
      {!alreadySaved && <label className="food-remember">
        <input type="checkbox" checked={save} onChange={e => setSave(e.target.checked)} />
        Save to logbook for next time
      </label>}
      {error && <p role="alert">{error}</p>}
      <button className="food-primary" type="submit" value="log">Log food · {fmtDay(date)}</button>
      {!alreadySaved && <button className="food-secondary" type="submit" value="save">Save without logging</button>}
    </form>
  );
}

const FoodBook = forwardRef(function FoodBook({ book, entries, date, notify }, ref) {
  const dialog = useRef(null);
  const [item, setItem] = useState(null);
  const [tab, setTab] = useState('Saved');
  const [query, setQuery] = useState('');
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const sync = book.sync;
  async function connect(event) {
    event.preventDefault();
    setConnecting(true);
    setSyncError('');
    try {
      await book.connect(new FormData(event.currentTarget).get('token'));
      setSyncOpen(false);
    } catch (error) {
      setSyncError(error.message || 'Could not connect.');
    } finally {
      setConnecting(false);
    }
  }
  function open() {
    setTab(book.saved.length ? 'Saved' : 'Recent');
    setQuery('');
    setItem(null);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }
  useImperativeHandle(ref, () => ({ open }));
  function close(message) {
    dialog.current.close();
    if (message) notify(message);
  }
  const list = (tab === 'Saved' ? book.saved : recentFoods(entries))
    .filter(food => food.name.toLowerCase().includes(query.toLowerCase().trim()));
  return <>
    <button type="button" className="food-launch" onClick={open}><BookOpen size={17} />Logbook</button>
    <dialog className="food-book" ref={dialog} aria-labelledby="book-title"
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <div className="food-sheet">
        <div className="food-book-head">
          {item && <button onClick={() => setItem(null)} aria-label="Back to foods"><ArrowLeft size={20} /></button>}
          <h2 id="book-title">{!item ? 'Food logbook' : item.name ? 'Log food' : 'New food'}</h2>
          <button onClick={() => close()} aria-label="Close logbook"><X size={20} /></button>
        </div>
        {item ? <FoodEntry item={item.name ? item : null} book={book} date={date} close={close} /> : <>
          <div className="food-tabs">
            {['Saved', 'Recent'].map(name => <button key={name} aria-pressed={tab === name}
              onClick={() => { setTab(name); setQuery(''); }}>{name}</button>)}
          </div>
          <label className="food-search"><Search size={18} />
            <input type="search" aria-label="Search foods" placeholder="Search foods" value={query}
              onChange={e => setQuery(e.target.value)} />
          </label>
          <div className="food-options">
            {list.map(food => <div className="food-option" key={foodKey(food)}>
              <button onClick={() => setItem(food)}>
                <strong>{food.name}</strong><small>{details(food)}</small>
              </button>
              {tab === 'Saved' ? <RemoveFood food={food} book={book} /> : <SaveFood food={food} book={book} />}
            </div>)}
            {!list.length && <p>{query ? 'No matching foods.' : tab === 'Saved'
              ? 'Tap the bookmark on a meal to save it here.' : 'Add a food to start your logbook.'}</p>}
          </div>
          <button className="food-primary" onClick={() => setItem({})}><Plus size={18} /> New food</button>
          <div className="food-sync">
            <small>{sync?.configured
              ? sync.status === 'syncing' ? 'Syncing with GitHub…'
                : sync.status === 'error' ? 'GitHub connected · last write failed'
                : 'GitHub connected · stored in public/logbook.json' + (sync.at ? ' · ' + fmtUpdated(sync.at) : '')
              : 'Not connected · meals stay in this browser · ' + fmtDay(date)}</small>
            {sync?.status === 'error' && sync.message && !syncOpen && <p role="alert">{sync.message}</p>}
            {!sync?.configured && sync?.status !== 'error' && sync?.message && <p role="status">{sync.message}</p>}
            <button type="button" className="food-sync-toggle" aria-expanded={syncOpen}
              onClick={() => { setSyncOpen(!syncOpen); setSyncError(''); }}>
              {sync?.configured ? 'Sync settings' : 'Store on GitHub'}
            </button>
            {syncOpen && (sync?.configured ? (
              <div className="food-sync-panel">
                {sync.status === 'error' && sync.message && <p role="alert">{sync.message}</p>}
                <div className="food-sync-actions">
                  <button type="button" className="food-secondary" onClick={() => book.syncNow()}>Sync now</button>
                  <button type="button" className="food-secondary" onClick={() => { book.disconnect(); setSyncOpen(false); }}>Disconnect</button>
                </div>
                <small>Writes days, saved foods and hidden meals to public/logbook.json in {LOGBOOK_REPO}. The token stays in this browser.</small>
              </div>
            ) : (
              <form className="food-sync-panel" onSubmit={connect}>
                <label>GitHub token
                  <input name="token" type="password" autoComplete="off" spellCheck="false"
                    placeholder="github_pat_…" required disabled={connecting} />
                </label>
                <small>Fine-grained token for {LOGBOOK_REPO} with Contents read and write. It stays in this browser. Connecting uploads every meal already logged here.</small>
                {(syncError || (sync.status === 'error' && sync.message)) &&
                  <p role="alert">{syncError || sync.message}</p>}
                <button type="submit" className="food-primary" disabled={connecting}>
                  {connecting ? 'Connecting…' : 'Connect and store logbook'}
                </button>
              </form>
            ))}
          </div>
        </>}
      </div>
    </dialog>
  </>;
});
export default FoodBook;
