import type { ContinueCardMovie, PlaylistContinueEntry } from '@/types';
import {
  collageTiles,
  formatEpisodeTag,
  gradientFromId,
  toProgressPercent,
  toRuntimeSeconds,
} from '@/utils';
import { queueEntryWord } from '@/utils/queueEntryWord/queueEntryWord';

/**
 * Maps a started playlist to the **Continue card** both tabs draw first:
 * _3 of 9 · Resume S01E04_, a movie named by its title, and _Up next_ for a
 * title with no position. The bar is the playlist's: the entries behind it and
 * the share watched of the one it is on, which adds nothing while its runtime
 * is unknown.
 */
export function playlistContinueView({
  id,
  name,
  collage,
  current,
  position,
  total,
}: PlaylistContinueEntry): ContinueCardMovie {
  const { title, episode, resumePositionSeconds, runtimeMinutes } = current;
  const named = episode === null ? title : formatEpisodeTag(episode);
  const watched =
    toRuntimeSeconds(runtimeMinutes) === null
      ? 0
      : toProgressPercent(resumePositionSeconds, runtimeMinutes);

  return {
    id,
    title: name,
    posterUrl: null,
    ...gradientFromId(id),
    resumeLabel: `${position} of ${total} · ${queueEntryWord(current)} ${named}`,
    progress: ((position - 1) * 100 + watched) / total,
    playlist: true,
    collage: collageTiles(collage),
  };
}
