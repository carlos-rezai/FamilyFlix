import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import type { PlaylistContinueEntry } from '@/types';
import { playlistPlayPath } from '@/utils';
import type { ContinueCarouselItem } from '../CardCarousel/CardCarousel';
import { playlistContinueView } from '../playlistContinueView/playlistContinueView';

/**
 * The started playlists' cards in the **Continue Watching row**, for all four
 * bodies: the entries a body last read (`undefined` before a read lands), in
 * the order read. A press plays the title the card names, in its playlist.
 */
export function usePlaylistContinueCards(
  entries: PlaylistContinueEntry[] | undefined
): ContinueCarouselItem[] {
  const navigate = useNavigate();

  return useMemo(
    () =>
      entries?.map((entry) => ({
        movie: playlistContinueView(entry),
        onOpen: () => navigate(playlistPlayPath(entry.id, entry.current)),
      })) ?? [],
    [entries, navigate]
  );
}
