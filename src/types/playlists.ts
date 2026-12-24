import type { EpisodeRef, Playable } from './series';

/**
 * One **Playlist item**: a movie, a whole series or a single season, in a
 * playlist at most once. `playlistItemKey` names it.
 */
export type PlaylistItemRef =
  | { kind: 'movie'; movieId: string }
  | { kind: 'series'; seriesId: string }
  | { kind: 'season'; seriesId: string; season: number };

/**
 * The **Playlist cursor**: which entry of the **Playlist queue** a playlist is
 * on. It holds no seconds; those are the title's own **Resume position**.
 */
export interface PlaylistCursor {
  itemKey: string;
  /** `null` for a movie. */
  episodeId: string | null;
}

/** A **Playlist** as stored. */
export interface Playlist {
  id: string;
  name: string;
  loop: boolean;
  /** In playing order, a season with no episodes left included. */
  items: PlaylistItemRef[];
  /** `null` until it is played. */
  cursor: PlaylistCursor | null;
  lastPlayedAt: string | null;
  continueRemovedAt: string | null;
  createdAt: string;
}

/** What makes a playlist: its trimmed name and its items in order. */
export interface NewPlaylist {
  name: string;
  items: PlaylistItemRef[];
}

/** A title's art: a **Poster collage**'s tile, a row's picture. */
export interface PlaylistArt {
  /** What `gradientFromId` reads: the movie's id, or the series'. */
  titleId: string;
  /** A season's own **Season poster**, else its series'. */
  posterPath: string | null;
  backdropPath: string | null;
}

/** A playlist as the tab's card and the **Playlist page** read it. */
export interface PlaylistSummary {
  playlist: Playlist;
  /** The titles shown: a season with no episodes left is not. */
  titleCount: number;
  /** The known runtimes added up; `null` when none is known. */
  runtimeMinutes: number | null;
  /** The first four titles', in playing order. */
  collage: PlaylistArt[];
}

/** A **Playlist item** as the **Playlist page** lists it. */
export interface PlaylistItem {
  /** `playlistItemKey`'s. */
  key: string;
  ref: PlaylistItemRef;
  /** The movie's, or its series'. */
  title: string;
  /** The movie's, or its series'. */
  year: number | null;
  /** `null` but for a whole series. */
  seasonCount: number | null;
  /** `null` for a movie. */
  episodeCount: number | null;
  /** The known runtimes added up; `null` when none is known. */
  runtimeMinutes: number | null;
  art: PlaylistArt;
}

/** One film or episode of the **Playlist queue**. */
export interface QueueEntry {
  /** The key of the item that holds it, so an episode in two is told apart. */
  itemKey: string;
  playable: Playable;
  /** The movie's title, or its series'. */
  title: string;
  /** `null` for a movie. */
  episode: EpisodeRef | null;
  resumePositionSeconds: number;
  runtimeMinutes: number | null;
  /** Its item's. */
  art: PlaylistArt;
}

/** One playlist in full: what the **Playlist page** and the player read. */
export interface PlaylistDetail extends PlaylistSummary {
  /** In playing order, but for a season with no episodes left. */
  items: PlaylistItem[];
  /** The **Playlist queue**, worked out on every read. */
  queue: QueueEntry[];
}

/**
 * A started playlist, as the **Continue Watching row**'s card reads it. Shaped
 * for the row: which entry it is on, and how far into the queue that is.
 */
export interface PlaylistContinueEntry {
  id: string;
  name: string;
  /** The first four titles', in playing order. */
  collage: PlaylistArt[];
  /** The entry the **Playlist cursor** is on: what a press plays. */
  current: QueueEntry;
  /** Its place in the **Playlist queue**, from 1. */
  position: number;
  /** How many entries the queue has. */
  total: number;
}

/** What writing a playlist's items answers: it as it was, and as it is. */
export interface PlaylistItemsAnswer {
  before: Playlist;
  detail: PlaylistDetail;
}
