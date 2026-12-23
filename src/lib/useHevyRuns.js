import { useEffect, useState } from 'react';
import { fetchHevyRuns, settling } from './hevyStatus.js';

// GitHub allows 60 anonymous requests an hour, so reuse a recent answer.
const reuseMs = 2 * 60 * 1000;

export default function useHevyRuns(reloadKey, reload) {
  const [state, setState] = useState({ runs: null, failed: false, at: 0 });
  useEffect(() => {
    const unfinished = state.runs?.[0]?.ok === null;
    if (!unfinished && Date.now() - state.at < reuseMs) return undefined;
    const controller = new AbortController();
    fetchHevyRuns(controller.signal)
      .then((runs) => {
        if (!controller.signal.aborted) setState({ runs, failed: false, at: Date.now() });
      })
      .catch(() => {
        // Keep the last answer: it carries its own time, and turns late by itself.
        if (!controller.signal.aborted) setState((previous) => ({ ...previous, failed: true }));
      });
    return () => controller.abort();
  }, [reloadKey]);
  // Reload once a check that just started has had time to publish what it found.
  useEffect(() => {
    const wait = settling(state.runs);
    if (!wait) return undefined;
    const timer = setTimeout(reload, wait + 1000);
    return () => clearTimeout(timer);
  }, [state.runs]);
  return state;
}
