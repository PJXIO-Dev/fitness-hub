import { useEffect, useState } from 'react';
import { fetchHevyRuns } from './hevyStatus.js';

// GitHub allows 60 anonymous requests an hour, so reuse a recent answer.
const reuseMs = 2 * 60 * 1000;

export default function useHevyRuns(reloadKey) {
  const [state, setState] = useState({ runs: null, failed: false, at: 0 });
  useEffect(() => {
    if (Date.now() - state.at < reuseMs) return undefined;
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
  return state;
}
