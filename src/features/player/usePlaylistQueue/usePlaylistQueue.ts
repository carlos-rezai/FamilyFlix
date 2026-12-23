import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import type { Playable, PlaylistDetail, QueueEntry } from '@/types';
import {
  formatEpisodeTag,
  parsePlaylistPlace,
  playlistPath,
  playlistPlayPath,
} from '@/utils';

/** What plays before or after the title playing, and what the card draws. */
export interface Neighbour {
  /** _S01E04_, or _Movie_. */
  code: string;
  title: string | null;
  /** A movie's backdrop or an episode's **Still**; `null` draws the gradient. */
  artPath: string | null;
  /** The id its gradient is derived from: its own. */
  gradientId: string;
  /** The **Sideways move** onto it. */
  play: () => void;
}

/** The playlist a title is played in, as the player reads it. */
export interface PlaylistQueue {
  /** The playlist's name; `null` until the read lands. */
  name: string | null;
  /** _Friday family night · 3 of 9_; `null` until the read lands. */
  label: string | null;
  /** `null` at the queue's start, and until the read lands. */
  previous: Neighbour | null;
  /** `null` at the queue's end, `undefined` until the read lands. */
  next: Neighbour | null | undefined;
  /** The player's **Landing** in a playlist: the **Playlist page**. */
  landing: string;
}

/** What a **Sideways move** in a playlist leaves in the location state. */
export interface PlaylistMoveState {
  /** The move is onto the title already playing: open it at its beginning. */
  fromStart: true;
}

/** What the **Up next card** draws of an entry. */
function drawnFrom({
  playable,
  title,
  episode,
  art,
}: QueueEntry): Omit<Neighbour, 'play'> {
  if (episode === null) {
    return {
      code: 'Movie',
      title,
      artPath: art.backdropPath,
      gradientId: playable.id,
    };
  }
  return {
    code: formatEpisodeTag(episode),
    title: episode.title ? `${title} · ${episode.title}` : title,
    artPath: episode.stillPath,
    gradientId: playable.id,
  };
}

const isSame = (a: Playable, b: Playable) => a.kind === b.kind && a.id === b.id;

/**
 * The **Playlist queue** around the title playing, off the playlist and the
 * item in the player's address; `null` outside a playlist.
 *
 * The playlist is read once per sitting, apart from the opening reads, so it
 * never holds the film up. One that is gone or refused, or no longer holds the
 * item, answers `null` too: the title plays as if opened by itself.
 */
export function usePlaylistQueue(playable: Playable): PlaylistQueue | null {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const place = parsePlaylistPlace(params);
  const playlistId = place?.playlistId ?? null;

  // Held with the id it answers, so another playlist's is never read for it.
  const [read, setRead] = useState<{
    playlistId: string;
    detail: PlaylistDetail | null;
  } | null>(null);

  useEffect(() => {
    if (playlistId === null) {
      return;
    }
    let cancelled = false;
    void fetchPlaylist(playlistId)
      .catch(() => null)
      .then((detail) => {
        if (!cancelled) {
          setRead({ playlistId, detail });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [playlistId]);

  if (place === null) {
    return null;
  }
  const landing = playlistPath(place.playlistId);
  if (read === null || read.playlistId !== place.playlistId) {
    return {
      name: null,
      label: null,
      previous: null,
      next: undefined,
      landing,
    };
  }
  if (read.detail === null) {
    return null;
  }

  const { playlist, queue } = read.detail;
  const index = queue.findIndex(
    (entry) =>
      entry.itemKey === place.itemKey && isSame(entry.playable, playable)
  );
  if (index === -1) {
    return null;
  }

  const neighbour = (entry: QueueEntry | undefined): Neighbour | null => {
    if (entry === undefined) {
      return null;
    }
    const state: PlaylistMoveState | undefined = isSame(
      entry.playable,
      playable
    )
      ? { fromStart: true }
      : undefined;
    return {
      ...drawnFrom(entry),
      play: () =>
        navigate(playlistPlayPath(place.playlistId, entry), {
          replace: true,
          state,
        }),
    };
  };

  return {
    name: playlist.name,
    label: `${playlist.name} · ${index + 1} of ${queue.length}`,
    previous: neighbour(queue[index - 1]),
    next: neighbour(queue[index + 1]),
    landing,
  };
}
