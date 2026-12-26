import type { CurrentSync } from '@/types';

/** Whether a **Library sync** is still going: neither finished nor cancelled. */
export function isLiveSync(run: Pick<CurrentSync, 'phase'> | null): boolean {
  return run !== null && (run.phase === 'first' || run.phase === 'second');
}
