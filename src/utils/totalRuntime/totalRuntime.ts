import type { PlaylistItem } from '@/types';

/** The known runtimes added up, or `null` when none is known. */
export function totalRuntime(
  items: Array<Pick<PlaylistItem, 'runtimeMinutes'>>
): number | null {
  const known = items.flatMap(({ runtimeMinutes }) => runtimeMinutes ?? []);
  return known.length === 0
    ? null
    : known.reduce((total, minutes) => total + minutes, 0);
}
