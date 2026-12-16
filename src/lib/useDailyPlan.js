import { useEffect, useState } from 'react';
import { finishedSession, sessionTimer } from './session.js';
import { dailyState, toggleTask } from './daily.js';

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
    const timer = current.timer;
    const pause = !current.resting && timer?.since;
    save({ ...current, resting: !current.resting,
      ...(pause && { timer: sessionTimer(timer, timer.key, false), checks: current.checks.filter(k => k !== timer.key) }) });
  }
  function toggleCheck(task) {
    const current = dailyState(day);
    if (current !== day) return setDay(current);
    const next = toggleTask(current, task);
    if (task.id.endsWith(':active')) next.timer = sessionTimer(current.timer, task.id, !task.checked);
    save(next);
  }
  function finishWorkout(session, plan) {
    const current = dailyState(day);
    if (current !== day || !session.active) return setDay(current);
    save(finishedSession(current, session, plan));
  }
  return { ...day, toggleRest, toggleCheck, finishWorkout };
}
