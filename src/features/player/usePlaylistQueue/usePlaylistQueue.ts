import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import type {
  Playable,
  PlaylistCursor,
  PlaylistDetail,
  QueueEntry,
} from '@/types';
import {
  formatEpisodeTag,
  parsePlaylistPlace,
  playlistCursorOf,
  playlistPath,
  playlistPlayPath,
} from '@/utils';
import { savePlaylistCursor } from '../api/api';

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
  /** The title's first **Watch tick** is stored: the cursor comes onto it. */
  onWatched: () => void;
  /** The last title's file ended: the cursor clears. */
  onFinished: () => void;
}

/** One title's stay in the player, from one move to the next. */
interface Visit {
  /** The history entry it is on. */
  key: string;
  /** Its first **Watch tick** is stored. */
  watched: boolean;
  /** Its cursor write is made: a move's, or its own first tick's. */
  decided: boolean;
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

/** Best-effort, as every write the player makes: never the film's to wait on. */
function writeCursor(playlistId: string, cursor: PlaylistCursor | null): void {
  savePlaylistCursor(playlistId, cursor).catch(() => undefined);
}

const isSame = (a: Playable, b: Playable) => a.kind === b.kind && a.id === b.id;

/**
 * The **Playlist queue** around the title playing, off the playlist and the
 * item in the player's address; `null` outside a playlist.
 *
 * The playlist is read once per sitting, apart from the opening reads, so it
 * never holds the film up. One that is gone or refused, or no longer holds the
 * item, answers `null` too: the title plays as if opened by itself.
 *
 * It writes the **Playlist cursor**: onto a title once its first **Watch tick**
 * is stored, onto the target of every move, and to nothing at the end. A tick
 * stored before the read lands is written when it does. A move decides, so a
 * tick of the title left that is stored after it writes nothing.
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

  // Held as an object the handlers below close over, so a late answer for a
  // title already left finds its own visit, not the one after it.
  const { key } = useLocation();
  const visitRef = useRef<Visit>({ key, watched: false, decided: false });
  if (visitRef.current.key !== key) {
    visitRef.current = { key, watched: false, decided: false };
  }
  const visit = visitRef.current;

  const detail =
    read !== null && read.playlistId === playlistId ? read.detail : null;
  const index =
    detail === null
      ? -1
      : detail.queue.findIndex(
          (entry) =>
            entry.itemKey === place?.itemKey && isSame(entry.playable, playable)
        );
  const current = detail?.queue[index];

  const writeWatched = () => {
    if (
      playlistId === null ||
      current === undefined ||
      !visit.watched ||
      visit.decided
    ) {
      return;
    }
    visit.decided = true;
    writeCursor(playlistId, playlistCursorOf(current));
  };
  const onWatched = () => {
    visit.watched = true;
    writeWatched();
  };

  // The read has landed on a title already watched. A move made at that same
  // moment, by a file that had ended, comes first: it is the player's effect,
  // and a child's runs before its parent's.
  const latestWrite = useRef(writeWatched);
  latestWrite.current = writeWatched;
  const found = current !== undefined;
  useEffect(() => {
    if (found) {
      latestWrite.current();
    }
  }, [found]);

  if (place === null) {
    return null;
  }
  const decide = (cursor: PlaylistCursor | null) => {
    visit.decided = true;
    writeCursor(place.playlistId, cursor);
  };
  const onFinished = () => decide(null);
  const landing = playlistPath(place.playlistId);
  if (read === null || read.playlistId !== place.playlistId) {
    return {
      name: null,
      label: null,
      previous: null,
      next: undefined,
      landing,
      onWatched,
      onFinished,
    };
  }
  if (detail === null || index === -1) {
    return null;
  }
  const { playlist, queue } = detail;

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
      play: () => {
        decide(playlistCursorOf(entry));
        navigate(playlistPlayPath(place.playlistId, entry), {
          replace: true,
          state,
        });
      },
    };
  };

  return {
    name: playlist.name,
    label: `${playlist.name} · ${index + 1} of ${queue.length}`,
    previous: neighbour(queue[index - 1]),
    next: neighbour(queue[index + 1]),
    landing,
    onWatched,
    onFinished,
  };
}
