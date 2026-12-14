import { useEffect, useState } from 'react';
import { nutritionEntries, mergeNutrition } from './nutrition.js';
import { validDate } from './stages.js';

function readArchive(key) {
  try {
    const rows = JSON.parse(localStorage.getItem(key)) || {};
    return Object.fromEntries(Object.entries(rows).filter(([date, entry]) =>
      validDate(date) && entry?.macros && Array.isArray(entry.meals)));
  } catch {
    return {};
  }
}

// Capture a snapshot whenever the feed refreshes, even if Nutrition isn't open.
export default function useNutritionHistory(data) {
  const key = 'fitness-hub-nutrition-v1:' + (data?.profile?.id || data?.profile?.name || 'default');
  const [history, setHistory] = useState(null);
  useEffect(() => {
    if (!data) return;
    const incoming = nutritionEntries(data);
    const entries = mergeNutrition(readArchive(key), incoming);
    try {
      localStorage.setItem(key, JSON.stringify(entries));
      setHistory({ key, entries, persisted: true });
    } catch {
      setHistory(previous => ({
        key, entries: mergeNutrition(previous?.key === key ? previous.entries : entries, incoming), persisted: false,
      }));
    }
  }, [data, key]);

  function clear() {
    try {
      localStorage.removeItem(key);
      setHistory({ key, entries: nutritionEntries(data), persisted: true });
      return true;
    } catch {
      return false;
    }
  }
  return history?.key === key ? { ...history, clear } : null;
}
