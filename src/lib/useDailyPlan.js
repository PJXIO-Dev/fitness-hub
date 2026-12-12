import { useEffect, useState } from 'react';
import { dailyState } from './daily.js';

const key = 'fitness-hub-day-v1';

function readDay() {
  try {
    return dailyState(JSON.parse(localStorage.getItem(key)));
  } catch {
    return dailyState();
  }
}

export default function useDailyPlan() {
  const [day, setDay] = useState(readDay);

  useEffect(() => {
    let timer;
    function update() {
      clearTimeout(timer);
      const now = new Date();
      setDay(previous => dailyState(previous, now));
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(update, tomorrow - now + 50);
    }
    function sync(event) {
      if (event.key === key) setDay(readDay());
    }
    update();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  function save(next) {
    setDay(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // A browser without storage can still keep a rest day in memory.
    }
  }
  function toggleRest() {
    const current = dailyState(day);
    save({ ...current, resting: !current.resting });
  }
  function toggleCheck(id) {
    const current = dailyState(day);
    const checks = current.checks.includes(id)
      ? current.checks.filter(value => value !== id) : [...current.checks, id];
    save({ ...current, checks });
  }
  return { ...day, toggleRest, toggleCheck };
}
