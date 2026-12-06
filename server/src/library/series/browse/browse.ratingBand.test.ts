// @vitest-environment node
//
// Rating bands, phase 2 (issue #779): the series browse filters by a **Rating
// band**, as the movie browse does, on a real in-memory database. The top
// band, `from` alone, is a 10 and nothing else; an **Unrated** series is in
// no band.

import { describe, expect, it } from 'vitest';

import type { LibraryQuery } from '@/types';
import type { LibraryStorage } from '../..';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

function addRated(
  storage: LibraryStorage,
  title: string,
  rating?: number
): string {
  const series = storage.addSeries(
    rating === undefined ? { title } : { title, rating }
  );
  storage.addEpisode(series.id, {
    season: 1,
    number: 1,
    videoPath: `${title}/season-01/e1.mp4`,
  });
  return series.id;
}

function addScored(
  storage: LibraryStorage,
  title: string,
  tmdbScore: number
): void {
  storage.enrichSeries(addRated(storage, title), { tmdbScore });
}

/**
 * A TMDB 5.9 and 6.0 either side of a band's edge, a TMDB 10, a household
 * `0` (only a sheet can store one), a household 5 and a series with neither.
 */
function seedEdges(storage: LibraryStorage): void {
  addScored(storage, 'Just Under', 5.9);
  addScored(storage, 'On The Edge', 6);
  addScored(storage, 'Perfect', 10);
  addRated(storage, 'Nought', 0);
  addRated(storage, 'Household Five', 5);
  addRated(storage, 'Blank');
}

function inBand(
  storage: LibraryStorage,
  from: number,
  below?: number
): string[] {
  const query: LibraryQuery = {
    sort: 'a-z',
    ratingBand: below === undefined ? { from } : { from, below },
  };
  return storage.getSeriesHome(query).series.map((series) => series.title);
}

describe('series browse: by Rating band, TMDB ratings on', () => {
  function onShelf(): LibraryStorage {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    seedEdges(storage);
    return storage;
  }

  it('puts a 5.9 in 4-6 and not 6-8, and a 6.0 the other way', () => {
    const storage = onShelf();

    expect(inBand(storage, 4, 6)).toEqual(['Household Five', 'Just Under']);
    expect(inBand(storage, 6, 8)).toEqual(['On The Edge']);
  });

  it('puts an Unrated series in no band', () => {
    const storage = onShelf();

    for (const [from, below] of [
      [0, 2],
      [2, 4],
      [4, 6],
      [6, 8],
      [8, 10],
    ]) {
      expect(inBand(storage, from, below)).not.toContain('Blank');
    }
    expect(inBand(storage, 10)).not.toContain('Blank');
  });

  it('puts a 10 in the top band alone, and not in 8-10', () => {
    const storage = onShelf();

    expect(inBand(storage, 10)).toEqual(['Perfect']);
    expect(inBand(storage, 8, 10)).toEqual([]);
  });

  it('puts a household 0 in 0-2', () => {
    const storage = onShelf();

    expect(inBand(storage, 0, 2)).toEqual(['Nought']);
  });
});

describe('series browse: by Rating band, TMDB ratings off', () => {
  it('bands the household’s ratings alone', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(false);
    seedEdges(storage);

    expect(inBand(storage, 4, 6)).toEqual(['Household Five']);
    expect(inBand(storage, 6, 8)).toEqual([]);
    expect(inBand(storage, 10)).toEqual([]);
    expect(inBand(storage, 0, 2)).toEqual(['Nought']);
  });
});
