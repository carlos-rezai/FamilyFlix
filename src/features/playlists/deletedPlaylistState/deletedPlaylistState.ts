import type { Playlist } from '@/types';

/** What a delete from the **Playlist page** leaves in the location state. */
interface DeletedPlaylistState {
  deletedPlaylist: Playlist;
}

/** The state to go to the Playlists tab with, the playlist as it was. */
export const deletedPlaylistState = (
  before: Playlist
): DeletedPlaylistState => ({ deletedPlaylist: before });

/** The playlist just deleted, off a location's state; `null` without one. */
export const deletedPlaylistOf = (state: unknown): Playlist | null =>
  (state as Partial<DeletedPlaylistState> | null)?.deletedPlaylist ?? null;
