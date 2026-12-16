import { useEffect, useState } from 'react';
import { updateBook, canSave } from './foodBook.js';
import { validDate } from './stages.js';

const empty = { saved: [], days: {} };
function read(key) {
  try {
    const book = JSON.parse(localStorage.getItem(key));
    if (book && book.saved.every(canSave) && Object.entries(book.days).every(([date, meals]) =>
      validDate(date) && meals.every(canSave))) return book;
  } catch { /* Storage may be unavailable. */ }
  return empty;
}

export default function useFoodBook(data) {
  const key = 'fitness-hub-foods-v1:' + (data?.profile?.id || data?.profile?.name || 'default');
  const [state, setState] = useState(null);
  useEffect(() => {
    function load() { setState({ key, book: read(key), persisted: true }); }
    function sync(event) { if (event.key === key || event.key === null) load(); }
    load();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  const book = state?.key === key ? state.book : empty;
  function change(action) {
    const next = updateBook(state?.persisted ? read(key) : book, action);
    let persisted = true;
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { persisted = false; }
    setState({ key, book: next, persisted });
  }
  return { ...book, change, persisted: state?.persisted };
}
