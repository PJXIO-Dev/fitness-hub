import { useEffect, useState } from 'react';
import { sleepFileNights } from './stages.js';

export default function usePublishedSleep(reloadKey, date) {
  const [state, setState] = useState({ nights: {}, failed: false });
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}sleep.json`, { cache: 'no-store', signal: controller.signal })
      .then(async r => {
        if (!r.ok) throw new Error('Sleep feed unavailable');
        const payload = await r.json();
        if (!Array.isArray(payload?.nights) && !Array.isArray(payload)) throw new Error('Invalid sleep feed');
        if (!controller.signal.aborted) setState({ nights: sleepFileNights(payload), failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState(previous => ({ ...previous, failed: true }));
      });
    return () => controller.abort();
  }, [reloadKey, date]);
  return state;
}
