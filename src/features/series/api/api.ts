import type { EpisodeWatchState, WatchMark } from '@/types';
import { postValue } from '@/api/postValue/postValue';

/** Where one series is loaded from, by the id in the URL. */
const seriesEndpoint = (id: string) => `/api/series/${encodeURIComponent(id)}`;

/** Where one season's watched mark is saved. */
const seasonWatchedEndpoint = (id: string, season: number) =>
  `${seriesEndpoint(id)}/seasons/${season}/watched`;

/** Where the whole series' watched mark is saved. */
const seriesWatchedEndpoint = (id: string) => `${seriesEndpoint(id)}/watched`;

/** Where a **Watch mark** over a series' episodes is saved. */
const watchMarksEndpoint = (id: string) => `${seriesEndpoint(id)}/watch-marks`;

/** Where an _Undo_ puts a series' **Watch states** back. */
const watchStatesEndpoint = (id: string) =>
  `${seriesEndpoint(id)}/watch-states`;

/** POSTs `body` as JSON. Rejects anything but a 2xx. */
async function postJson(endpoint: string, body: unknown): Promise<Response> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`POST ${endpoint} failed: ${response.status}`);
  }
  return response;
}

/** What the season route accepts as an echo of what it stored. */
function isWatchedEcho(echoed: unknown): echoed is boolean {
  return typeof echoed === 'boolean';
}

/**
 * Marks every episode of one season watched or unwatched and answers with the
 * value stored — a **Single-signal write** on `saveWatched`'s shape. Rejects if
 * the save did not succeed, the season page's cue to put every box back. One
 * caller, so it stays with the feature.
 */
export function saveSeasonWatched(
  id: string,
  season: number,
  watched: boolean
): Promise<boolean> {
  return postValue(seasonWatchedEndpoint(id, season), watched, isWatchedEcho);
}

/**
 * Marks every episode of the series watched or unwatched — the series page's
 * circle, `saveSeasonWatched` a level up — and answers with the value stored.
 * Rejects if the save did not succeed, the page's cue to put the circle back.
 * One caller, so it stays with the feature.
 */
export function saveSeriesWatched(
  id: string,
  watched: boolean
): Promise<boolean> {
  return postValue(seriesWatchedEndpoint(id), watched, isWatchedEcho);
}

/**
 * Asks a **Watch mark** of the episodes named, all of one series, and answers
 * with the changed episodes' earlier **Watch states**. Rejects if the save did
 * not succeed, the cue to put them back. One caller, so it stays with the
 * feature.
 */
export async function saveWatchMark(
  seriesId: string,
  ids: string[],
  as: WatchMark
): Promise<EpisodeWatchState[]> {
  const response = await postJson(watchMarksEndpoint(seriesId), { ids, as });
  const { before } = (await response.json()) as { before: EpisodeWatchState[] };
  return before;
}

/**
 * An _Undo_: puts the **Watch states** a mark answered back exactly. Rejects
 * if the save did not succeed, the cue to bring the marks back. One caller, so
 * it stays with the feature.
 */
export async function saveWatchStates(
  seriesId: string,
  states: EpisodeWatchState[]
): Promise<void> {
  await postJson(watchStatesEndpoint(seriesId), { states });
}
