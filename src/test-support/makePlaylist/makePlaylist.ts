import type { Playlist } from '@/types';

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

/** An empty playlist as `GET /api/playlists/:id` answers it. */
export function emptyPlaylistDetailJson(id: string, name: string) {
  return { ...playlistSummaryJson(id, name), items: [], queue: [] };
}
