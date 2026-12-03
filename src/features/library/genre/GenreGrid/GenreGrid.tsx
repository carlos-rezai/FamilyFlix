import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import { moviePath, seriesPath } from '@/utils';
import { LibraryGrid } from '../../LibraryGrid/LibraryGrid';
import { useGenreTitles } from '../GenreTitles/GenreTitles';
import { genreChainLabel } from '../genreChainLabel/genreChainLabel';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { SkeletonGrid } from '../../SkeletonGrid/SkeletonGrid';

/**
 * The body half of the genre screen: every movie in the genre, uncapped, in the
 * order the route returned them. The server owns the narrowing and the order,
 * so nothing here re-sorts or re-filters a payload already held.
 *
 * It renders the load states around `LibraryGrid` rather than inside it — the
 * grid stays the presentational unit a search-results page and Favorites can
 * reuse, and this is where knowing what a genre is belongs.
 *
 * The two ways of coming back with nothing are deliberately worded apart. A
 * genre that holds nothing is a shelf with nothing on it, and it offers no
 * action because there is nothing to retry. A search that matched nothing is a
 * populated shelf and a term that missed, so it says so and quotes the term
 * back — the only way to spot a typo in it. Which one it is comes from the
 * genre's **unfiltered** total: `0` means the shelf itself is bare, whatever
 * else is narrowing it, so a search running over an empty genre is never
 * blamed for a miss it did not cause.
 *
 * The term it quotes comes from the settled query the titles were loaded for,
 * handed over by the provider — the same value the request was built from, so
 * the message can never quote a term the request ignored.
 */
export function GenreGrid() {
  const { status, tab, genre, query, total, titles, retry, toggleFavorite } =
    useGenreTitles();
  const kind = tab === 'series' ? 'series' : 'movies';
  const navigate = useNavigate();

  if (status === 'loading') {
    return <SkeletonGrid label={`Loading ${genre}`} />;
  }

  if (status === 'error') {
    return (
      <RetryableFailure
        title="Couldn’t load this genre"
        body={`Something went wrong reading these ${kind}.`}
        onRetry={retry}
      />
    );
  }

  if (titles.length === 0) {
    // A settled query holds a search or holds nothing; there is no empty one to
    // tell apart, because the parser already dropped it.
    const { search, second, third } = query;

    // A **Genre chain** that kept nothing names the chain. The total stays
    // the whole Genre's, so it never decides between these two.
    if (second !== undefined) {
      const chain = genreChainLabel(
        third === undefined ? [genre, second] : [genre, second, third]
      );
      return (
        <LoadMessage
          title="No matches"
          body={
            search !== undefined
              ? `Nothing in ${chain} matches “${search}”.`
              : `No ${kind} are filed as ${chain}.`
          }
        />
      );
    }

    if (total > 0 && search !== undefined) {
      return (
        <LoadMessage
          title="No matches"
          body={`Nothing in ${genre} matches “${search}”.`}
        />
      );
    }

    return (
      <LoadMessage
        title="Nothing here"
        body={`There are no ${kind} in ${genre}.`}
      />
    );
  }

  return (
    <LibraryGrid
      movies={titles}
      // An id is data on its way into a URL; each path encodes it.
      onOpenMovie={(id) =>
        navigate(tab === 'series' ? seriesPath(id) : moviePath(id))
      }
      onToggleFavorite={toggleFavorite}
    />
  );
}
