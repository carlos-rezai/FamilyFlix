import { useEffect, useState } from 'react';

const TICK_MS = 1000;

/**
 * The time now, a new one every second while the caller is drawn: what keeps
 * a run's _Elapsed_ going whether or not the server answers a poll.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
}
