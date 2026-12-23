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
  /** In playing order. */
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

/** A playlist as the tab's card and the **Playlist page** read it. */
export interface PlaylistSummary {
  playlist: Playlist;
  titleCount: number;
}

/** A **Playlist item** as the **Playlist page** lists it. */
export interface PlaylistItem {
  /** `playlistItemKey`'s. */
  key: string;
  /** The movie's, or its series'. */
  title: string;
}

/** One playlist in full: what the **Playlist page** reads. */
export interface PlaylistDetail extends PlaylistSummary {
  /** In playing order. */
  items: PlaylistItem[];
}

/** What writing a playlist's items answers: it as it was, and as it is. */
export interface PlaylistItemsAnswer {
  before: Playlist;
  detail: PlaylistDetail;
}
