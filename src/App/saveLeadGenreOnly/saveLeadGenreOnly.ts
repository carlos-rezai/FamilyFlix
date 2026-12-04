import { postValue } from '@/api/postValue/postValue';

/** Where _First genre only_ (**Lead genre only**) is written. */
const LEAD_GENRE_ONLY_ENDPOINT = '/api/settings/lead-genre-only';

/** What the lead-genre-only route accepts as an echo of what it stored. */
function isLeadGenreOnlyEcho(echoed: unknown): echoed is boolean {
  return typeof echoed === 'boolean';
}

/**
 * Saves the household's _First genre only_ and answers with the value that was
 * stored: `saveTmdbRatings`' twin, the wire contract in `postValue` with a
 * flag as its echo. Rejects if the save did not succeed, which is the
 * provider's cue to put the previous value back.
 */
export function saveLeadGenreOnly(on: boolean): Promise<boolean> {
  return postValue(LEAD_GENRE_ONLY_ENDPOINT, on, isLeadGenreOnlyEcho);
}
