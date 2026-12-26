import { useNavigate, useParams } from 'react-router-dom';

import {
  CircleToggle,
  CreditsRow,
  DetailBackdrop,
  ExpandableText,
} from '@/components';
import {
  Artwork,
  Button,
  CheckIcon,
  Chip,
  HeartIcon,
  HeartOutlineIcon,
  PageColumn,
} from '@/primitives';
import { AddToPlaylist } from '@/features/playlists/AddToPlaylist/AddToPlaylist';
import { useBackdropClip } from '@/hooks/useBackdropClip/useBackdropClip';
import { useDecodedArt } from '@/hooks/useDecodedArt/useDecodedArt';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { moviePath } from '@/utils';
import { EditMenu } from '../EditMenu/EditMenu';
import { LoadingDetail } from '../LoadingDetail/LoadingDetail';
import { MetaLine } from '../MetaLine/MetaLine';
import { useMovieDetail } from '../useMovieDetail/useMovieDetail';
import {
  PosterColumn,
  PosterFrame,
  TopTag,
  PosterTitle,
  Main,
  Title,
  Genres,
  ActionRow,
  SynopsisWrap,
  DetailMessage,
} from './MovieDetail.styles';

/** The synopsis measure, from `page.MoviePage.dc.html`. */
const SYNOPSIS_LINES = 4;
const SYNOPSIS_FONT_SIZE = 17;
const SYNOPSIS_MAX_WIDTH = 560;

/** The two circles' icons, at the sizes the prototype draws them. */
const CHECK_SIZE = 24;
const HEART_SIZE = 23;

/**
 * The toggles' tips, straight from the prototype. The label *is* the state and
 * names the next click, so a parent using a screen reader is told which way the
 * circle goes rather than only that a button is there.
 */
const WATCHED_TIP = {
  on: 'Watched, click to unmark',
  off: 'Mark as watched',
} as const;

const FAVORITE_TIP = {
  on: 'In Favorites, click to remove',
  off: 'Add to Favorites',
} as const;

/**
 * The movie detail screen — one movie in full, loaded by the id in the URL: the
 * backdrop under its scrim, the poster, the title, the meta line, the genre
 * chips, the clamped synopsis, and the credits.
 *
 * It renders what `detailView` gives it and asks no display questions of its
 * own: the only conditionals here are "does this segment exist", each one
 * reading a `null` the mapper decided. The exception is the meta line's
 * separators, which are interleaved between the surviving segments because the
 * stars sit in the middle of the line and no single string could hold them.
 *
 * The action row's navigating half writes nothing: Play opens the player's URL
 * and the ⋯ menu opens the add screen, because only the player owns playback
 * state. Its writing half is the two circles beside Play, each of which shows
 * its new value at once and hands the save to the hook — as does the meta
 * line's rating picker, the page's third write and the only one off the row.
 * The **Playlist button** after them reads and saves for itself.
 *
 * The backdrop is drawn once decoded (`useDecodedArt`): the gradient alone
 * until then, then the whole picture, never in bands; one warmed from its card
 * is in the first paint. Its **Backdrop clip** plays over it when
 * `useBackdropClip` says so.
 */
export function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const detail = useMovieDetail(id ?? '');
  const poster = useImageFallback(
    detail.status === 'ready' ? detail.movie.posterUrl : null
  );
  const backdropUrl = useDecodedArt(
    detail.status === 'ready' ? detail.movie.backdropUrl : null
  );
  const clipUrl = useBackdropClip(
    detail.status === 'ready' ? detail.movie.backdropClipUrl : null
  );

  if (detail.status === 'loading') {
    return <LoadingDetail />;
  }
  // A movie that is gone gets a way back to the library and no Retry —
  // reloading a 404 is a button that can never work.
  if (detail.status === 'not-found') {
    return (
      <DetailMessage
        title="That movie isn’t here"
        body="It may have been removed from your library."
        action={<Button label="Back to library" to="/" variant="secondary" />}
      />
    );
  }
  // A movie that failed to load gets the opposite affordance: Retry, no link.
  if (detail.status === 'error') {
    return (
      <DetailMessage
        title="Couldn’t load this movie"
        body="Something went wrong reading it."
        action={
          <Button label="Retry" variant="secondary" onClick={detail.retry} />
        }
      />
    );
  }

  const { movie } = detail;
  const posterUrl = poster.url;

  return (
    <>
      <DetailBackdrop
        url={backdropUrl}
        g1={movie.g1}
        g2={movie.g2}
        clipUrl={clipUrl}
      />

      <EditMenu
        movieId={movie.id}
        title={movie.title}
        deleteFacts={movie.deleteFacts}
      />

      <PageColumn hero layer row>
        <PosterColumn>
          <PosterFrame>
            <Artwork
              poster
              image
              url={posterUrl}
              g1={movie.g1}
              g2={movie.g2}
              onError={poster.onError}
            />
            {/* Overlays caption the Default poster only — a real poster is
                never covered by text that duplicates the heading beside it. */}
            {posterUrl ? null : (
              <>
                {movie.topTag === null ? null : <TopTag>{movie.topTag}</TopTag>}
                <PosterTitle>{movie.title}</PosterTitle>
              </>
            )}
          </PosterFrame>
        </PosterColumn>

        <Main>
          <Title>{movie.title}</Title>

          <MetaLine
            year={movie.year}
            runtimeLabel={movie.runtimeLabel}
            ratingPercent={movie.ratingPercent}
            tmdbPercent={movie.tmdbPercent}
            isWatched={movie.isWatched}
            onRate={detail.rate}
          />

          <Genres>
            {movie.genres.map((genre) => (
              <Chip key={genre} label={genre} size="sm" />
            ))}
          </Genres>

          <ActionRow>
            {/* Opening the player's URL is the whole of it: playback state is
                written by the player and by nothing else. */}
            <Button
              label={movie.playLabel}
              variant="primary"
              size="lg"
              icon="play"
              onClick={() => navigate(`${moviePath(movie.id)}/play`)}
            />

            {/* Both circles fill on the click rather than on the save: a toggle
                that waits for a round trip reads as a click that didn't land.
                The hook puts them back if the save is refused. */}
            <CircleToggle
              on={movie.isWatched}
              label={movie.isWatched ? WATCHED_TIP.on : WATCHED_TIP.off}
              onClick={detail.toggleWatched}
            >
              <CheckIcon size={CHECK_SIZE} />
            </CircleToggle>

            <CircleToggle
              on={movie.isFavorite}
              label={movie.isFavorite ? FAVORITE_TIP.on : FAVORITE_TIP.off}
              onClick={detail.toggleFavorite}
            >
              {movie.isFavorite ? (
                <HeartIcon size={HEART_SIZE} />
              ) : (
                <HeartOutlineIcon size={HEART_SIZE} />
              )}
            </CircleToggle>

            <AddToPlaylist
              item={{ kind: 'movie', movieId: movie.id }}
              title={movie.title}
            />
          </ActionRow>

          {movie.synopsis === null ? null : (
            <SynopsisWrap>
              <ExpandableText
                text={movie.synopsis}
                lines={SYNOPSIS_LINES}
                fontSize={SYNOPSIS_FONT_SIZE}
                maxWidth={SYNOPSIS_MAX_WIDTH}
              />
            </SynopsisWrap>
          )}

          <CreditsRow
            leadLabel="Director"
            lead={movie.director}
            castText={movie.castText}
            hasCredits={movie.hasCredits}
          />
        </Main>
      </PageColumn>
    </>
  );
}
