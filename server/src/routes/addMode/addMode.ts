import {
  placeFoundVideos,
  type PlacedVideos,
} from '../../import-export/placeFoundVideo/placeFoundVideo';
import type { StoredLibraryFolder } from '../../library';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

/**
 * What a hand add does with a found video: `link` plays it where it lies,
 * `copy` keeps FamilyFlix's own. The two add routes' alone: an import only
 * links.
 */
export type AddMode = 'link' | 'copy';

/** An add's `mode` field, a missing or unknown one refused in a sentence. */
export function addModeOf(mode: unknown): BodyRead<AddMode> {
  return mode === 'link' || mode === 'copy'
    ? { ok: true, value: mode }
    : { ok: false, error: 'Mode must be link or copy.' };
}

/**
 * An add's found videos placed: in `link` by the **Placed video** rule, in
 * `copy` each a `null`, for the route to copy.
 */
export function placeAddVideos(
  folders: StoredLibraryFolder[],
  paths: readonly (string | undefined)[],
  mode: AddMode
): PlacedVideos {
  return mode === 'link'
    ? placeFoundVideos(folders, paths)
    : { kind: 'placed', placed: paths.map(() => null) };
}
