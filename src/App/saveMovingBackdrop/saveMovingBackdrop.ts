import { postValue } from '@/api/postValue/postValue';

/** Where _Moving backdrop_ is written. */
const MOVING_BACKDROP_ENDPOINT = '/api/settings/moving-backdrop';

/** What the moving-backdrop route accepts as an echo of what it stored. */
function isMovingBackdropEcho(echoed: unknown): echoed is boolean {
  return typeof echoed === 'boolean';
}

/**
 * Saves the household's **Moving backdrop** and answers with the value that
 * was stored: `saveQualityTags`' twin, the wire contract in `postValue` with
 * a flag as its echo. Rejects if the save did not succeed, which is the
 * provider's cue to put the previous value back.
 */
export function saveMovingBackdrop(on: boolean): Promise<boolean> {
  return postValue(MOVING_BACKDROP_ENDPOINT, on, isMovingBackdropEcho);
}
