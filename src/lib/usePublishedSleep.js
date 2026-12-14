import { useEffect, useState } from 'react';
import { sleepFileNights } from './stages.js';

export default function usePublishedSleep(reloadKey, date) {
  const [nights, setNights] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}sleep.json`, { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => setNights(sleepFileNights(payload)))
      .catch((err) => {
        if (err.name !== 'AbortError') setNights({});
      });
    return () => controller.abort();
  }, [reloadKey, date]);
  return nights;
}
