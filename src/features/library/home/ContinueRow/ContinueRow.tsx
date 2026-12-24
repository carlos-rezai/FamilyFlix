import { useState } from 'react';

import { RowEditButton } from '@/components';
import type { ContinueCardMovie } from '@/types';
import {
  CardCarousel,
  type ContinueCarouselItem,
} from '../../CardCarousel/CardCarousel';
import { RowSection } from '../RowSection/RowSection';
import { Hint } from './ContinueRow.styles';

const TITLE = 'Continue Watching';

/**
 * Continue Watching is 24px in the prototype — one step above a genre row's
 * 22px, because it is the screen's first and most-used shelf. The difference is
 * the spec, so it is passed explicitly rather than left to a shared default.
 */
const TITLE_SIZE = 24;

export interface ContinueRowProps {
  /** The started playlists' cards, drawn before the titles. */
  playlists?: ContinueCarouselItem[];
  movies: ContinueCardMovie[];
  /** Open one movie's detail page. */
  onOpenMovie?: (id: string) => void;
  /**
   * Take one card's title out of the row. A card's id is not always its
   * title's: an **Episode continue card** carries its episode's.
   */
  onRemove: (cardId: string) => void;
}

/**
 * The Continue Watching shelf at the top of the browse home — the structural
 * twin of `GenreRow`, minus the parts that only a genre has: no count, no
 * "View all", no full page behind it. Both rows now compose the same
 * `RowSection` for their heading and region; all this one adds is the resume
 * tiles and the size its heading is set at. A tile opens the movie's detail
 * page like every other card in the app, rather than dropping straight into the
 * player.
 *
 * It renders nothing at all when nothing is in progress: no heading, no empty
 * shelf. A row with nowhere to resume is not a row.
 *
 * It owns the **Continue edit**, one boolean, and so stays mounted while it
 * draws nothing: a card that comes back finds the row still being edited. A
 * playlist's card can't be removed, so a row of playlists alone has no _Edit_,
 * and the mode ends when the last title leaves them there.
 */
export function ContinueRow({
  playlists = [],
  movies,
  onOpenMovie,
  onRemove,
}: ContinueRowProps) {
  const [editing, setEditing] = useState(false);

  const removable = movies.length > 0;
  if (!removable && playlists.length === 0) {
    return null;
  }
  if (!removable && editing) {
    setEditing(false);
  }

  const items: ContinueCarouselItem[] = [
    ...playlists,
    ...movies.map((movie) => ({
      movie,
      onOpen: () => onOpenMovie?.(movie.id),
      onRemove: () => onRemove(movie.id),
    })),
  ];

  return (
    <RowSection
      title={TITLE}
      titleSize={TITLE_SIZE}
      beside={
        removable ? (
          <>
            <RowEditButton
              editing={editing}
              rowName={TITLE}
              onClick={() => setEditing(!editing)}
            />
            {editing && (
              <Hint role="status">
                Remove titles from this row. Your progress is kept.
              </Hint>
            )}
          </>
        ) : undefined
      }
    >
      <CardCarousel items={items} variant="continue" editing={editing} />
    </RowSection>
  );
}
