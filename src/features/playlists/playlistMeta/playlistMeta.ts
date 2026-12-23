import type { PlaylistSummary } from '@/types';
import { spellCount, toRuntimeLabel } from '@/utils';

/**
 * A playlist's meta line: _3 titles · 5h 10m_, its length left off while no
 * runtime is known, or _Empty_.
 */
export function playlistMeta({
  titleCount,
  runtimeMinutes,
}: PlaylistSummary): string {
  if (titleCount === 0) {
    return 'Empty';
  }
  const count = spellCount(titleCount, 'title');
  const length = toRuntimeLabel(runtimeMinutes);
  return length === null ? count : `${count} · ${length}`;
}
