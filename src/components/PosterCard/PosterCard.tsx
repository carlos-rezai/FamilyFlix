import type { KeyboardEvent, MouseEvent } from 'react';

import {
  Artwork,
  StarRating,
  StatusBadge,
  MetaTag,
  ProgressBar,
  HeartIcon,
  HeartOutlineIcon,
} from '@/primitives';
import type { PosterCardMovie } from '@/types';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { tmdbMarks } from '@/utils';
import {
  Root,
  Poster,
  InnerBorder,
  FavoriteButton,
  TitleOverlay,
  BadgeWrap,
  ProgressWrap,
  MetaWrap,
  TitleBelow,
  StarRow,
} from './PosterCard.styles';

export interface PosterCardProps {
  movie: PosterCardMovie;
  /** Open the movie's detail page. */
  onOpen: () => void;
  /** Toggle the movie's favorite flag (does not open the card). */
  onToggleFavorite: () => void;
  /**
   * Someone is about to open the card: the pointer entered it or it took
   * focus. What to make ready is the caller's business.
   */
  onWarm?: () => void;
}

/**
 * The keys that activate a button, and therefore the keys this card treats as
 * "open me". Anything else is left to bubble — the carousel this card sits in
 * scrolls on arrow keys, and a card that swallowed every keypress would break
 * that.
 */
const ACTIVATION_KEYS = ['Enter', ' '];

/** The heart's square, small enough to sit in the poster corner unobtrusively. */
const FAVORITE_SIZE = 34;

/**
 * The library's primary tile — a 2:3 poster (real art, or the **Default
 * poster** with the title overlaid), a favorite toggle, a watched
 * badge or in-progress bar, and the title + star rating below, with the
 * **Video quality** tag at the Star row's end when there is one. The rating
 * prints as its movie's `scoreScale` says: out of ten (`8.7`), or as a
 * percent (`87%`) under the _Half-star rating filter_, the `TMDB` tag after
 * either when the rating is TMDB's. The card is handed the scale and never
 * reads the switch.
 * Presentational: it renders a `PosterCardMovie` and emits `onOpen` /
 * `onToggleFavorite`, and `onWarm` when the pointer enters it or it takes
 * focus. Its poster is a **Lazy poster**: asked for only as the card nears
 * the viewport, down a grid or along a row.
 *
 * Unlike `ContinueCard`, this one cannot simply become a `<button>`: the
 * favorite heart inside it is already a button, and a button inside a button is
 * invalid markup that browsers resolve unpredictably. So the card takes the
 * explicit path instead — a button role, a tab stop, a label naming the movie,
 * and a hand-written key handler. The two cards being treated differently is
 * the honest reflection of a real difference between them, not an inconsistency
 * to iron out.
 */
export function PosterCard({
  movie,
  onOpen,
  onToggleFavorite,
  onWarm,
}: PosterCardProps) {
  const inProgress = !movie.watched && movie.progress > 0;
  const { url: posterUrl, onError } = useImageFallback(movie.posterUrl);

  const handleOpenKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!ACTIVATION_KEYS.includes(event.key)) {
      return;
    }
    // Space scrolls the page by default, which is the wrong thing to happen
    // when someone is activating a card.
    event.preventDefault();
    onOpen();
  };

  const handleFavorite = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggleFavorite();
  };

  /**
   * The heart sits inside the card's own key handler, so an activation key
   * pressed on it would bubble up and open the movie as well as toggling the
   * favorite. Stopping it here is the keyboard twin of the click handler above
   * — and only for the activation keys, so anything the carousel might want
   * still passes through. The browser still synthesises the heart's own click,
   * which is what actually toggles the flag.
   */
  const handleFavoriteKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (ACTIVATION_KEYS.includes(event.key)) {
      event.stopPropagation();
    }
  };

  return (
    <Root
      role="button"
      tabIndex={0}
      aria-label={movie.title}
      onClick={onOpen}
      onKeyDown={handleOpenKey}
      onPointerEnter={onWarm}
      onFocus={onWarm}
    >
      <Poster>
        <Artwork
          url={posterUrl}
          poster
          image
          lazy
          g1={movie.g1}
          g2={movie.g2}
          onError={onError}
        />
        <InnerBorder />
        <FavoriteButton
          label="Favorite"
          title="Favorite"
          size={FAVORITE_SIZE}
          pressed={movie.favorite}
          $favorite={movie.favorite}
          onClick={handleFavorite}
          onKeyDown={handleFavoriteKey}
        >
          {movie.favorite ? (
            <HeartIcon size={18} />
          ) : (
            <HeartOutlineIcon size={18} />
          )}
        </FavoriteButton>
        {posterUrl ? null : <TitleOverlay>{movie.title}</TitleOverlay>}
        {movie.watched ? (
          <BadgeWrap>
            <StatusBadge size={30} />
          </BadgeWrap>
        ) : null}
        {inProgress ? (
          <ProgressWrap>
            <ProgressBar percent={movie.progress} height={5} />
          </ProgressWrap>
        ) : null}
      </Poster>
      <MetaWrap>
        <TitleBelow>{movie.title}</TitleBelow>
        <StarRow>
          <StarRating
            rating={movie.rating}
            size={13}
            showValue
            valueScale={movie.scoreScale}
            {...tmdbMarks(movie.ratingSource)}
          />
          {movie.quality === null ? null : <MetaTag label={movie.quality} />}
        </StarRow>
      </MetaWrap>
    </Root>
  );
}
