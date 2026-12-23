import type { EpisodeWatchState, WatchState } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const STATE_FIELDS =
  'watched: boolean, resumePositionSeconds: whole seconds from 0, lastWatchedAt: ISO string | null';
const STATE_SENTENCE = `Body must be { ${STATE_FIELDS} }`;
const STATES_SENTENCE = `Body must be { states: { id: string, ${STATE_FIELDS} }[] }`;

/** Whether a stamp is one the library writes: `toISOString`'s own form. */
export function isIsoStamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const at = new Date(value);
  return !Number.isNaN(at.getTime()) && at.toISOString() === value;
}

/** A value as a **Watch state**, or `null` for any other shape. */
function readState(value: unknown): WatchState | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { watched, resumePositionSeconds, lastWatchedAt } = value as Record<
    keyof WatchState,
    unknown
  >;
  if (
    typeof watched !== 'boolean' ||
    typeof resumePositionSeconds !== 'number' ||
    !Number.isInteger(resumePositionSeconds) ||
    resumePositionSeconds < 0 ||
    !(lastWatchedAt === null || isIsoStamp(lastWatchedAt))
  ) {
    return null;
  }
  return { watched, resumePositionSeconds, lastWatchedAt };
}

/** One entry as an episode's **Watch state**, or `null` for any other shape. */
function readEpisodeState(entry: unknown): EpisodeWatchState | null {
  const state = readState(entry);
  if (state === null) {
    return null;
  }
  const { id } = entry as { id?: unknown };
  return typeof id === 'string' ? { id, ...state } : null;
}

/** A film's _Undo_'s body → the one **Watch state** to put back. */
export function watchStateBody(body: unknown): BodyRead<WatchState> {
  const value = readState(body);
  return value === null
    ? { ok: false, error: STATE_SENTENCE }
    : { ok: true, value };
}

/**
 * A series' _Undo_'s body → the **Watch states** to put back: a non-empty
 * list, every entry whole, refused otherwise. Whether the series holds each id
 * is the library's to say.
 */
export function watchStatesBody(body: unknown): BodyRead<EpisodeWatchState[]> {
  const { states } = (
    typeof body === 'object' && body !== null ? body : {}
  ) as { states?: unknown };
  const read = Array.isArray(states) ? states.map(readEpisodeState) : [];
  const value = read.filter((state) => state !== null);
  return value.length === 0 || value.length !== read.length
    ? { ok: false, error: STATES_SENTENCE }
    : { ok: true, value };
}
