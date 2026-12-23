import type { Episode, EpisodeContinueEntry } from '@/types';

/**
 * One entry of the Series tab's Continue Watching for a test: _Harbor & Vine_,
 * `S02E04`, 12 of its 45 minutes in, with no poster. The episode's overrides
 * come first, then the series'; the episode's `seriesId` follows its series.
 * `makeMovie`'s rule: the shape lives here, the specimen at the call.
 */
export function makeEpisodeContinueEntry(
  episode: Partial<Episode> = {},
  series: Partial<EpisodeContinueEntry['series']> = {}
): EpisodeContinueEntry {
  const show = {
    id: 's1',
    title: 'Harbor & Vine',
    posterPath: null,
    ...series,
  };
  return {
    series: show,
    episode: {
      id: 'e24',
      seriesId: show.id,
      season: 2,
      number: 4,
      title: 'Low Tide',
      airDate: null,
      runtimeMinutes: 45,
      videoQuality: null,
      watched: false,
      resumePositionSeconds: 720,
      status: 'in-progress',
      videoPath: 'harbor-vine-2019/season-02/e04.mp4',
      videoFolderId: null,
      stillPath: null,
      sourceFile: null,
      subtitles: [],
      lastWatchedAt: '2026-09-20T00:00:00.000Z',
      ...episode,
    },
  };
}
