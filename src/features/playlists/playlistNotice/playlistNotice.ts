import type { PlaylistItem } from '@/types';

/** A **Playlist item** as a notice names it: a season, _Harbor & Vine · Season 2_. */
export const playlistItemName = ({ ref, title }: PlaylistItem): string =>
  ref.kind === 'season' ? `${title} · Season ${ref.season}` : title;

/** What a notice says of a title put in a playlist. */
export const addedNotice = (title: string, playlistName: string): string =>
  `Added “${title}” to “${playlistName}”.`;

/** What a notice says of a playlist deleted. */
export const deletedNotice = (playlistName: string): string =>
  `Deleted “${playlistName}”.`;

/** What a notice says of a title taken out of a playlist. */
export const removedNotice = (title: string, playlistName: string): string =>
  `Removed “${title}” from “${playlistName}”.`;
