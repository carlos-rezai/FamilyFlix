import type { PlaylistSummary } from '@/types';
import { spellCount } from '@/utils';

/** A playlist's meta line: _3 titles_, or _Empty_. */
export function playlistMeta({ titleCount }: PlaylistSummary): string {
  return titleCount === 0 ? 'Empty' : spellCount(titleCount, 'title');
}
