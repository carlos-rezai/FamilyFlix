import type { QueueEntry } from '@/types';

/**
 * The word for the entry a started playlist is on: _Resume_ for one with a
 * **Resume position**, _Up next_ for one without.
 */
export function queueEntryWord({
  resumePositionSeconds,
}: QueueEntry): 'Resume' | 'Up next' {
  return resumePositionSeconds > 0 ? 'Resume' : 'Up next';
}
