import { useEffect, useMemo, useState } from 'react';

import { fetchSeriesDetail } from '@/api/fetchSeriesDetail/fetchSeriesDetail';
import type { EpisodeRead, SeasonSummary } from '@/types';

import {
  moveToEpisode,
  type SidewaysNavigate,
} from '../moveToEpisode/moveToEpisode';
import {
  sectionsFromSeasons,
  type PlayerListSection,
} from '../playerList/playerList';
import type { PlaylistQueue } from '../usePlaylistQueue/usePlaylistQueue';

/** What the list is made from: the title playing, and the way to another. */
export interface PlayerListOptions {
  /** The episode's read, or absent for a film and until the read lands. */
  episode: EpisodeRead | undefined;
  /** The playlist it is played in; `null` outside one, or once it is gone. */
  queue: PlaylistQueue | null;
  /** The router's navigate. */
  navigate: SidewaysNavigate;
}

/** No show read, or none that answered. One array, so the answer holds still. */
const NO_SEASONS: SeasonSummary[] = [];

/**
 * The **Player list**: every **Episode** of a show under its season, or in a
 * playlist its **Playlist queue** under no heading, each row playing its own by
 * a **Sideways move**.
 *
 * The show is read once the episode's read has landed, apart from the opening
 * reads, so the film never waits on it. Empty until it lands, and for good when
 * it is refused or gone: the button stays disabled and the film plays on. In a
 * playlist no show is read, unless the playlist turns out gone.
 */
export function usePlayerList({
  episode,
  queue,
  navigate,
}: PlayerListOptions): PlayerListSection[] {
  const [seasons, setSeasons] = useState(NO_SEASONS);

  // Whether there is a queue, never the queue itself: it is a new object on
  // every render, and the show would be read again at each playback tick.
  // Its rows do hold still, so the answer can hang on them.
  const inPlaylist = queue !== null;
  const rows = queue?.rows;
  const seriesId = inPlaylist ? undefined : episode?.series.id;
  const episodeId = episode?.episode.id;

  useEffect(() => {
    if (seriesId === undefined) {
      return;
    }
    let cancelled = false;

    fetchSeriesDetail(seriesId)
      .then((show) => {
        if (!cancelled) {
          setSeasons(show?.seasons ?? NO_SEASONS);
        }
      })
      // No notice for it: the list is an extra, and the film is playing.
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [seriesId]);

  return useMemo(() => {
    if (rows !== undefined) {
      return rows.length === 0 ? [] : [{ heading: null, rows }];
    }
    return episodeId === undefined
      ? []
      : sectionsFromSeasons(seasons, episodeId, (id) =>
          moveToEpisode(navigate, id)
        );
  }, [rows, seasons, episodeId, navigate]);
}
