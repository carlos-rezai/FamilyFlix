import type { Playlist, PlaylistItem } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';

/** A **Playlist** as stored: _Friday family night_, empty and never played. */
export function makePlaylist(overrides: Partial<Playlist> = {}): Playlist {
  return {
    id: 'p1',
    name: 'Friday family night',
    loop: false,
    items: [],
    cursor: null,
    lastPlayedAt: null,
    continueRemovedAt: null,
    createdAt: '2026-12-01T20:00:00.000Z',
    ...overrides,
  };
}

/**
 * One playlist as `GET /api/playlists` lists it, of `titleCount` movies with
 * no known runtime and no art.
 */
export function playlistSummaryJson(id: string, name: string, titleCount = 0) {
  const movieIds = Array.from({ length: titleCount }, (_, i) => `m${i + 1}`);
  return {
    playlist: makePlaylist({
      id,
      name,
      items: movieIds.map((movieId) => ({ kind: 'movie', movieId })),
    }),
    titleCount,
    runtimeMinutes: null,
    collage: movieIds.slice(0, 4).map((titleId) => ({
      titleId,
      posterPath: null,
      backdropPath: null,
    })),
  };
}

/**
 * A playlist as `GET /api/playlists/:id` answers it, its items titled by
 * `titles` in turn: all of a row but its title is unknown, save what `facts`
 * says of it in the same order, and the queue is left empty. Its length is
 * unknown whatever the rows'.
 */
export function playlistDetailJson(
  playlist: Playlist,
  titles: string[],
  facts: Array<Partial<PlaylistItem>> = []
) {
  const items = playlist.items.map((ref, i) => ({
    key: playlistItemKey(ref),
    ref,
    title: titles[i],
    year: null,
    seasonCount: null,
    episodeCount: null,
    runtimeMinutes: null,
    art: {
      titleId: ref.kind === 'movie' ? ref.movieId : ref.seriesId,
      posterPath: null,
      backdropPath: null,
    },
    ...facts[i],
  }));
  return {
    playlist,
    titleCount: items.length,
    runtimeMinutes: null,
    collage: items.slice(0, 4).map(({ art }) => art),
    items,
    queue: [],
  };
}

/** An empty playlist as `GET /api/playlists/:id` answers it. */
export function emptyPlaylistDetailJson(id: string, name: string) {
  return { ...playlistSummaryJson(id, name), items: [], queue: [] };
}
