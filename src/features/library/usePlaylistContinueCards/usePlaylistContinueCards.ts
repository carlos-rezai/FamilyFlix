import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import type { PlaylistContinueEntry } from '@/types';
import { playlistPlayPath } from '@/utils';
import { savePlaylistContinueRemoved } from '../api/api';
import type { ContinueCarouselItem } from '../CardCarousel/CardCarousel';
import { playlistContinueView } from '../playlistContinueView/playlistContinueView';
import { useContinueRemoval } from '../useContinueRemoval/useContinueRemoval';

/** A playlist's Continue card carries the playlist's own id. */
const ownId = (cardId: string) => cardId;

/**
 * The started playlists' cards in the **Continue Watching row**, for all four
 * bodies: the entries a body last read (`undefined` before a read lands), in
 * the order read. A press plays the title the card names, in its playlist; a
 * removal goes through the playlist's own route. The removal, its notice and
 * its reload are {@link useContinueRemoval}'s.
 */
export function usePlaylistContinueCards(
  entries: PlaylistContinueEntry[] | undefined,
  reload: () => void
): ContinueCarouselItem[] {
  const navigate = useNavigate();
  const views = useMemo(
    () => entries?.map(playlistContinueView) ?? [],
    [entries]
  );
  const { cards, remove } = useContinueRemoval({
    cards: views,
    titleIdOf: ownId,
    save: savePlaylistContinueRemoved,
    reload,
  });

  const open = (cardId: string) => {
    const entry = entries?.find(({ id }) => id === cardId);
    if (entry !== undefined) {
      navigate(playlistPlayPath(entry.id, entry.current));
    }
  };

  return cards.map((movie) => ({
    movie,
    onOpen: () => open(movie.id),
    onRemove: () => remove(movie.id),
  }));
}
