import {
  ENRICH_FIELDS,
  ENRICH_SCOPES,
  type ConflictChoices,
  type EnrichField,
  type EnrichScope,
  type StartEnrichment,
} from '@/types';

import { idListBody } from '../idListBody/idListBody';

/** A body read into what the domain is handed, or the sentence a `400` says. */
export type BodyRead<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * `POST /api/enrichment`'s body → the **Sync**'s options: a known scope, a
 * movie or series id — exactly one — for `single` and only for `single`,
 * a `since` for `added` and only for `added`, a Pick's `movieIds` and
 * `seriesIds` (one title at least) for `picked` and only for `picked`, and
 * known fields; the retired
 * **Write target** switches an old client still sends are dropped. The refusals are checked in that order, so a body
 * wrong in two ways earns the first sentence. Whether the library holds the
 * movie is the domain's to say.
 */
export function startEnrichmentBody(body: unknown): BodyRead<StartEnrichment> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, error: 'Body must be an object' };
  }
  const { scope, movieId, seriesId, since, movieIds, seriesIds, fields } =
    body as Record<string, unknown>;
  if (!ENRICH_SCOPES.includes(scope as EnrichScope)) {
    return { ok: false, error: 'Unknown scope' };
  }
  const names = (id: unknown): id is string =>
    typeof id === 'string' && id.length > 0;
  if (scope === 'single' && movieId !== undefined && seriesId !== undefined) {
    return { ok: false, error: 'A single-title Sync names one title' };
  }
  if (scope === 'single' && !names(movieId) && !names(seriesId)) {
    return {
      ok: false,
      error: 'A single-title Sync names its movie or series',
    };
  }
  if (scope !== 'single' && movieId !== undefined) {
    return { ok: false, error: 'Only a single-title Sync names a movie' };
  }
  if (scope !== 'single' && seriesId !== undefined) {
    return { ok: false, error: 'Only a single-title Sync names a series' };
  }
  if (scope === 'added' && !names(since)) {
    return { ok: false, error: 'An added Sync names its since' };
  }
  if (scope !== 'added' && since !== undefined) {
    return { ok: false, error: 'Only an added Sync names a since' };
  }
  const ids = (list: unknown): list is string[] =>
    Array.isArray(list) && list.every(names);
  if (scope === 'picked' && (!ids(movieIds) || !ids(seriesIds))) {
    return { ok: false, error: 'A picked Sync names its movies and series' };
  }
  if (
    scope === 'picked' &&
    (movieIds as string[]).length + (seriesIds as string[]).length === 0
  ) {
    return { ok: false, error: 'A picked Sync names a title' };
  }
  if (scope !== 'picked' && movieIds !== undefined) {
    return { ok: false, error: 'Only a picked Sync names movies' };
  }
  if (scope !== 'picked' && seriesIds !== undefined) {
    return { ok: false, error: 'Only a picked Sync names series' };
  }
  if (
    !Array.isArray(fields) ||
    !fields.every((field) => ENRICH_FIELDS.includes(field as EnrichField))
  ) {
    return { ok: false, error: 'Unknown field' };
  }
  return {
    ok: true,
    value: {
      scope: scope as EnrichScope,
      ...(typeof movieId === 'string' ? { movieId } : {}),
      ...(typeof seriesId === 'string' ? { seriesId } : {}),
      ...(typeof since === 'string' ? { since } : {}),
      ...(ids(movieIds) ? { movieIds } : {}),
      ...(ids(seriesIds) ? { seriesIds } : {}),
      fields: fields as EnrichField[],
    },
  };
}

/**
 * _Apply choices_' body → its **Field conflict** choices: `choices` a map of
 * each field to `mine` or `tmdb`. Which fields the Decision holds is the
 * domain's to say.
 */
export function conflictChoicesBody(body: unknown): BodyRead<ConflictChoices> {
  const { choices } = (body ?? {}) as { choices?: unknown };
  if (
    typeof choices !== 'object' ||
    choices === null ||
    Array.isArray(choices) ||
    !Object.values(choices).every((side) => side === 'mine' || side === 'tmdb')
  ) {
    return { ok: false, error: 'Choices map each field to a side' };
  }
  return { ok: true, value: choices as ConflictChoices };
}

/**
 * _Skip all_'s body → the ids of the **Decisions** to let go, refused in a
 * sentence otherwise.
 */
export function decisionIdsBody(body: unknown): BodyRead<string[]> {
  return idListBody(body, 'Ids must be a list of decision ids.');
}

/**
 * A **Season choice**'s body → the TMDB image path it takes: `path` a string,
 * refused in a sentence otherwise. Whether the season offers it is the
 * domain's to say.
 */
export function seasonPosterBody(body: unknown): BodyRead<{ path: string }> {
  const { path } = (typeof body === 'object' && body !== null ? body : {}) as {
    path?: unknown;
  };
  if (typeof path !== 'string') {
    return { ok: false, error: 'Path must be the poster’s TMDB path.' };
  }
  return { ok: true, value: { path } };
}
