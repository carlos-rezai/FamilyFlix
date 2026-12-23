import type { EpisodeWatchState, WatchMark } from '@/types';

/** Where one series is loaded from, by the id in the URL. */
const seriesEndpoint = (id: string) => `/api/series/${encodeURIComponent(id)}`;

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
