import { useEffect, useState } from 'react';
import { healthDays } from './health.js';

export default function usePublishedHealth(reloadKey, date) {
  const [state, setState] = useState({ days: {}, failed: false });
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}health.json`, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const type = r.headers.get('content-type') || '';
        // No file yet means the sync is not set up, which is not an error worth showing.
        // A dev server answers an unknown path with the app shell, so check the type too.
        if (r.status === 404 || !type.includes('json')) {
          if (!controller.signal.aborted) setState({ days: {}, failed: false });
          return;
        }
        if (!r.ok) throw new Error('Health feed unavailable');
        const payload = await r.json();
        if (!controller.signal.aborted) setState({ days: healthDays(payload), failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState((previous) => ({ ...previous, failed: true }));
      });
    return () => controller.abort();
  }, [reloadKey, date]);
  return state;
}
