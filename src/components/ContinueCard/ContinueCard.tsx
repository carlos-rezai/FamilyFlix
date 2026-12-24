import type { KeyboardEvent, MouseEvent, Ref } from 'react';

import { CloseIcon, PlayIcon, ProgressBar } from '@/primitives';
import type { ContinueCardMovie } from '@/types';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { openOnKey, stopActivationKey } from '@/utils';
import { PlaylistTag } from '../PlaylistTag/PlaylistTag';
import { PosterCollage } from '../PosterCollage/PosterCollage';
import {
  Root,
  Tile,
  Art,
  Scrim,
  TagCorner,
  TextWrap,
  Title,
  ResumeLabel,
  TrackWrap,
  PlayBadge,
  RemoveButton,
} from './ContinueCard.styles';

export interface ContinueCardProps {
  movie: ContinueCardMovie;
  /** Open the movie (resume playback from its saved position). */
  onOpen: () => void;
  /**
   * Whether its row is in **Continue edit**: the card is inert but for
   * _Remove_.
   */
  editing?: boolean;
  /**
   * Take the title out of the row. Only raised while `editing`; without it the
   * card has no _Remove_.
   */
  onRemove?: () => void;
  /** _Remove_ itself, for the row to focus. */
  removeRef?: Ref<HTMLButtonElement>;
}

/**
 * The wide 16:10 resume tile for the Continue Watching row — the film's poster,
 * or the **Default poster**, under a dark scrim, the title and its finished
 * resume label, a 4px accent progress track pinned to the bottom edge, and a
 * play badge top-right. No favorite control. Presentational: the label and
 * percent arrive ready-made on the `ContinueCardMovie`.
 *
 * A started playlist's card draws its **Poster collage** in the poster's place,
 * with no Wordmark, and wears the **Playlist tag**.
 *
 * The root is a `div` with the button role, a tab stop and `openOnKey`, as
 * `PosterCard`'s is, because a `<button>` can't hold another button. It is
 * labelled with the movie's title rather than by its contents: read as content
 * it would announce as "Comet Season Resume · 1:13 of 1:55", and the resume
 * label is progress information for the eye, not part of what the control is
 * called.
 *
 * While `editing`, the root drops all of that and never opens, and _Remove_, in
 * the play badge's place, is the card's only control.
 */
export function ContinueCard({
  movie,
  onOpen,
  editing = false,
  onRemove,
  removeRef,
}: ContinueCardProps) {
  const { url: posterUrl, onError } = useImageFallback(movie.posterUrl);

  const handleRemove = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onRemove?.();
  };

  const handleRemoveKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    stopActivationKey(event);
    // The next card's Remove takes the focus under a key still held, and each
    // repeat would click it: one press removes one title.
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault();
    }
  };

  const opening = editing
    ? {}
    : {
        role: 'button',
        tabIndex: 0,
        'aria-label': movie.title,
        onClick: onOpen,
        onKeyDown: openOnKey(onOpen),
      };

  return (
    <Root {...opening} $editing={editing}>
      <Tile $editing={editing}>
        {movie.playlist ? (
          <PosterCollage tiles={movie.collage ?? []} />
        ) : (
          <Art
            url={posterUrl}
            poster
            image
            g1={movie.g1}
            g2={movie.g2}
            onError={onError}
          />
        )}
        <Scrim />
        {movie.playlist && (
          <TagCorner>
            <PlaylistTag />
          </TagCorner>
        )}
        <TextWrap>
          <Title>{movie.title}</Title>
          <ResumeLabel>{movie.resumeLabel}</ResumeLabel>
        </TextWrap>
        <TrackWrap>
          <ProgressBar percent={movie.progress} height={4} track={false} />
        </TrackWrap>
        {editing && onRemove && (
          <RemoveButton
            ref={removeRef}
            label={`Remove “${movie.title}” from Continue Watching`}
            title="Remove from Continue Watching"
            size={40}
            onClick={handleRemove}
            onKeyDown={handleRemoveKey}
          >
            <CloseIcon size={18} />
          </RemoveButton>
        )}
        {!editing && (
          <PlayBadge>
            <PlayIcon size={16} />
          </PlayBadge>
        )}
      </Tile>
    </Root>
  );
}
