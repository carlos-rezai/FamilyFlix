import type { EpisodeWatchState } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const SENTENCE =
  'Body must be { states: { id: string, watched: boolean, resumePositionSeconds: whole seconds from 0, lastWatchedAt: ISO string | null }[] }';

/** Whether a stamp is one the library writes: `toISOString`'s own form. */
function isIsoStamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const at = new Date(value);
  return !Number.isNaN(at.getTime()) && at.toISOString() === value;
}

/** One entry as an episode's **Watch state**, or `null` for any other shape. */
function readState(entry: unknown): EpisodeWatchState | null {
  if (typeof entry !== 'object' || entry === null) {
    return null;
  }
  const { id, watched, resumePositionSeconds, lastWatchedAt } = entry as Record<
    keyof EpisodeWatchState,
    unknown
  >;
  if (
    typeof id !== 'string' ||
    typeof watched !== 'boolean' ||
    typeof resumePositionSeconds !== 'number' ||
    !Number.isInteger(resumePositionSeconds) ||
    resumePositionSeconds < 0 ||
    !(lastWatchedAt === null || isIsoStamp(lastWatchedAt))
  ) {
    return null;
  }
  return { id, watched, resumePositionSeconds, lastWatchedAt };
}

/**
 * An _Undo_'s body → the **Watch states** to put back: a non-empty list, every
 * entry whole, refused otherwise. Whether the series holds each id is the
 * library's to say.
 */
export function watchStatesBody(body: unknown): BodyRead<EpisodeWatchState[]> {
  const { states } = (
    typeof body === 'object' && body !== null ? body : {}
  ) as { states?: unknown };
  const read = Array.isArray(states) ? states.map(readState) : [];
  const value = read.filter((state) => state !== null);
  return value.length === 0 || value.length !== read.length
    ? { ok: false, error: SENTENCE }
    : { ok: true, value };
}
