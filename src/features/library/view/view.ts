import type { CardPreferences, Movie, PosterCardMovie } from '@/types';
import {
  gradientFromId,
  imageUrl,
  shownRating,
  toRatingPercent,
  toProgressPercent,
} from '@/utils';

/**
 * Maps a canonical `Movie` record to the `PosterCardMovie` a `PosterCard`
 * renders. The pure seam between the domain model and the tile: it resolves the
 * poster path to an image-route URL (or `null` → the Default poster), always
 * computes deterministic gradient stops from the id, scales the rating and
 * resume position to percents, and carries the watched / favorite flags through
 * (`isFavorite` → `favorite`).
 *
 * An unrated movie stays unrated: `rating` comes through as `null` rather than
 * as a zero score, because those are different facts and the tile prints them
 * differently.
 *
 * The rating is the **Shown rating** under `tmdbRatings` — the household
 * Rating, else TMDB's while the preference is on — with its `ratingSource`.
 * `quality` is the movie's `videoQuality` while `qualityTags` is on, `null`
 * while it is off. `scoreScale` is `'percent'` while `halfStarBands` is on,
 * `'points'` while it is off.
 */
export function view(
  movie: Movie,
  { tmdbRatings, qualityTags, halfStarBands }: CardPreferences
): PosterCardMovie {
  const { g1, g2 } = gradientFromId(movie.id);
  const shown = shownRating(movie.rating, movie.tmdbScore, tmdbRatings);
  return {
    id: movie.id,
    title: movie.title,
    posterUrl: imageUrl(movie.posterPath),
    g1,
    g2,
    rating: toRatingPercent(shown?.points ?? null),
    ratingSource: shown?.source ?? null,
    watched: movie.watched,
    progress: toProgressPercent(
      movie.resumePositionSeconds,
      movie.runtimeMinutes
    ),
    favorite: movie.isFavorite,
    quality: qualityTags ? movie.videoQuality : null,
    backdropUrl: imageUrl(movie.backdropPath),
    scoreScale: halfStarBands ? 'percent' : 'points',
  };
}
