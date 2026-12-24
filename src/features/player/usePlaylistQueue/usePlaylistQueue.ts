import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import type { PostOptions } from '@/api/postJson/postJson';
import type {
  Playable,
  PlaylistCursor,
  PlaylistDetail,
  QueueEntry,
} from '@/types';
import {
  parsePlaylistPlace,
  playlistCursorOf,
  playlistPath,
  playlistPlayPath,
} from '@/utils';
import { savePlaylistCursor } from '../api/api';
import { drawnFromEntry, type Neighbour } from '../neighbour/neighbour';
import type { PlayerListRow } from '../playerList/playerList';
import { titleLine } from '../titleLine/titleLine';

/** The playlist a title is played in, as the player reads it. */
export interface PlaylistQueue {
  /** The playlist's name; `null` until the read lands. */
  name: string | null;
  /** _Friday family night · 3 of 9_; `null` until the read lands. */
  label: string | null;
  /** `null` at the queue's start without **Loop**, and until the read lands. */
  previous: Neighbour | null;
  /**
   * `null` at the queue's end without **Loop**, `undefined` until the read
   * lands.
   */
  next: Neighbour | null | undefined;
  /**
   * The whole queue in playing order, for the **Player list**; empty until the
   * read lands. The same array until the place in it changes.
   */
  rows: PlayerListRow[];
  /** The player's **Landing** in a playlist: the **Playlist page**. */
  landing: string;
  /**
   * The title is being watched: its first **Watch tick** is stored, or was sent
   * as the family left. The cursor comes onto it, once.
   */
  onWatched: (options?: PostOptions) => void;
  /**
   * The title is finished: its file ended with no move to follow, or it was
   * left past the **Finish threshold**. The cursor goes onto the next entry, or
   * clears after the last without **Loop**, unless a move has decided it. Left
   * before the read lands, what follows isn't known, and it stays on this one.
   */
  onFinished: (options?: PostOptions) => void;
}

/** The rows until there is a queue. One array, so the answer holds still. */
const NO_ROWS: PlayerListRow[] = [];

/** One title's stay in the player, from one move to the next. */
interface Visit {
  /** The history entry it is on. */
  key: string;
  /** It is being watched, so the cursor belongs on it. */
  watched: boolean;
  /** The cursor has been written onto it. */
  reached: boolean;
  /** The cursor has been written past it, by a move or its finish. */
  decided: boolean;
}

const newVisit = (key: string): Visit => ({
  key,
  watched: false,
  reached: false,
  decided: false,
});

/** What a **Sideways move** in a playlist leaves in the location state. */
export interface PlaylistMoveState {
  /** The move is onto the title already playing: open it at its beginning. */
  fromStart: true;
}

/**
 * The entry at `index`, one step past either end at most: with **Loop** on the
 * two ends meet, so a queue of one leads onto itself.
 */
function entryAt(
  { playlist, queue }: PlaylistDetail,
  index: number
): QueueEntry | undefined {
  return playlist.loop
    ? queue[(index + queue.length) % queue.length]
    : queue[index];
}

/**
 * Best-effort, as every write the player makes: never the film's to wait on.
 */
function writeCursor(
  playlistId: string,
  cursor: PlaylistCursor | null,
  options?: PostOptions
): void {
  savePlaylistCursor(playlistId, cursor, options).catch(() => undefined);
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
 * is stored, onto the target of every move, and onto the next entry, or to
 * nothing, when a title is finished without one. A tick stored before the read
 * lands is written when it does, or as the title is left, whichever is first. A
 * move decides, so neither the way out nor a tick of the title left that is
 * stored after it writes anything.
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
  const visitRef = useRef<Visit>(newVisit(key));
  if (visitRef.current.key !== key) {
    visitRef.current = newVisit(key);
  }
  const visit = visitRef.current;

  const landed = read !== null && read.playlistId === playlistId;
  const detail = landed ? read.detail : null;
  const index =
    detail === null
      ? -1
      : detail.queue.findIndex(
          (entry) =>
            entry.itemKey === place?.itemKey && isSame(entry.playable, playable)
        );
  const current = detail?.queue[index];

  // Read through a ref when a row is chosen: the rows outlive the render that
  // made them, and a move must decide the visit it is made from.
  const latestMove = useRef<(entry: QueueEntry) => void>(() => undefined);
  const rows = useMemo(
    () =>
      detail === null || index === -1
        ? NO_ROWS
        : detail.queue.map((entry, at) => ({
            // Its place, since an episode in two items is in the queue twice.
            key: String(at),
            label: titleLine(entry.title, entry.episode),
            playing: at === index,
            play: () => latestMove.current(entry),
          })),
    [detail, index]
  );

  const writeWatched = (options?: PostOptions) => {
    // The way out can't wait for the read, so it takes the address's word that
    // the playlist holds the title. `keepalive` is asked for there alone.
    const known =
      current !== undefined || (!landed && options?.keepalive === true);
    if (
      place === null ||
      !known ||
      !visit.watched ||
      visit.reached ||
      visit.decided
    ) {
      return;
    }
    visit.reached = true;
    writeCursor(
      place.playlistId,
      playlistCursorOf({ itemKey: place.itemKey, playable }),
      options
    );
  };
  const onWatched = (options?: PostOptions) => {
    visit.watched = true;
    writeWatched(options);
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

  // Left before the read landed, by a title whose tick was already stored.
  useEffect(() => () => latestWrite.current({ keepalive: true }), []);

  if (place === null) {
    return null;
  }
  const decide = (cursor: PlaylistCursor | null, options?: PostOptions) => {
    visit.decided = true;
    writeCursor(place.playlistId, cursor, options);
  };
  const onFinished = (options?: PostOptions) => {
    // Until the read lands what follows isn't known, and `null` would clear it:
    // a title left by then keeps the cursor.
    if (detail === null || current === undefined) {
      if (options?.keepalive) {
        onWatched(options);
      }
      return;
    }
    if (visit.decided) {
      return;
    }
    const after = entryAt(detail, index + 1);
    decide(after === undefined ? null : playlistCursorOf(after), options);
  };
  const landing = playlistPath(place.playlistId);
  if (!landed) {
    return {
      name: null,
      label: null,
      previous: null,
      next: undefined,
      rows,
      landing,
      onWatched,
      onFinished,
    };
  }
  if (detail === null || index === -1) {
    return null;
  }
  const { playlist, queue } = detail;

  // The one move, a **Neighbour**'s and a row's alike: the cursor, then the
  // `replace`.
  const moveTo = (entry: QueueEntry) => {
    const state: PlaylistMoveState | undefined = isSame(
      entry.playable,
      playable
    )
      ? { fromStart: true }
      : undefined;
    decide(playlistCursorOf(entry));
    navigate(playlistPlayPath(place.playlistId, entry), {
      replace: true,
      state,
    });
  };
  latestMove.current = moveTo;

  const neighbour = (entry: QueueEntry | undefined): Neighbour | null =>
    entry === undefined
      ? null
      : { ...drawnFromEntry(entry), play: () => moveTo(entry) };

  return {
    name: playlist.name,
    label: `${playlist.name} · ${index + 1} of ${queue.length}`,
    previous: neighbour(entryAt(detail, index - 1)),
    next: neighbour(entryAt(detail, index + 1)),
    rows,
    landing,
    onWatched,
    onFinished,
  };
}
