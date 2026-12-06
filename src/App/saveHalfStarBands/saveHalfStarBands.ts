import { postValue } from '@/api/postValue/postValue';

/** Where _Half-star rating filter_ (**Half-star bands**) is written. */
const HALF_STAR_BANDS_ENDPOINT = '/api/settings/half-star-bands';

/** What the half-star-bands route accepts as an echo of what it stored. */
function isHalfStarBandsEcho(echoed: unknown): echoed is boolean {
  return typeof echoed === 'boolean';
}

/**
 * Saves the household's **Half-star bands** and answers with the value that
 * was stored: `saveLeadGenreOnly`'s twin, the wire contract in `postValue`
 * with a flag as its echo. Rejects if the save did not succeed, which is the
 * provider's cue to put the previous value back.
 */
export function saveHalfStarBands(on: boolean): Promise<boolean> {
  return postValue(HALF_STAR_BANDS_ENDPOINT, on, isHalfStarBandsEcho);
}
