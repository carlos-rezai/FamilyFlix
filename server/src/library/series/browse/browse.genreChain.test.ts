// @vitest-environment node
//
// 80, Second genre, Phase 3: "Series alike" (issue #753).
//
// The series browse gains phase 2's **Genre chain** clause: a series is kept
// when its **Genre order** begins with the chain's names, in order, by rank and
// never by stored position. Driven through the series Genre read, whose
// `second` makes the chain `[name, second]`. `listNextSeriesGenres` answers
// what a series **Then pill** offers: the genres at the next rank among the
// series in the chain, counted. Real SQLite through the `LibraryStorage` seam;
// the gap case uses a file so a second handle can spread one series' positions.

import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../..';
import { openDatabase } from '../../../db';
import {
  closeTracked,
  freshStorage,
  track,
} from '../../../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../../../test-support/sandboxRoot/sandboxRoot';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(() => {
  vi.useRealTimers();
  closeTracked();
});

type NewSeriesInput = Parameters<LibraryStorage['addSeries']>[0];

/** The three orders the issue names, one series each. */
function seedHorrorComedy(storage: LibraryStorage): void {
  storage.addSeries({
    title: 'Fright Hall',
    genres: ['Horror', 'Comedy', 'Drama'],
  });
  storage.addSeries({ title: 'Scary Street', genres: ['Comedy', 'Horror'] });
  storage.addSeries({
    title: 'The Others Inn',
    genres: ['Drama', 'Horror', 'Comedy'],
  });
}

const titlesOf = (payload: { series: { title: string }[] }): string[] =>
  payload.series.map((series) => series.title);

describe('series browse: the Genre chain', () => {
  it('Horror then Comedy keeps a series filed Horror, Comedy, Drama only', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);

    const payload = storage.getSeriesGenre('Horror', {
      sort: 'a-z',
      second: 'Comedy',
    });

    expect(titlesOf(payload)).toEqual(['Fright Hall']);
  });

  it('keeps a series whose positions have a gap: rank, not position', () => {
    const dbPath = join(sandboxRoot('familyflix-series-chain-'), 'lib.db');
    const storage = track(createSqliteStorage(dbPath));
    const gapped = storage.addSeries({
      title: 'Gap Show',
      genres: ['Horror', 'Comedy'],
    });
    storage.addSeries({ title: 'Scary Street', genres: ['Comedy', 'Horror'] });
    const db = track(openDatabase(dbPath));
    db.prepare(
      'UPDATE series_genres SET position = position * 5 + 3 WHERE series_id = ?'
    ).run(gapped.id);

    const payload = storage.getSeriesGenre('Horror', {
      sort: 'a-z',
      second: 'Comedy',
    });

    expect(titlesOf(payload)).toEqual(['Gap Show']);
  });

  it('ANDs with the search', () => {
    const storage = freshStorage();
    storage.addSeries({ title: 'Vampire Flat', genres: ['Horror', 'Comedy'] });
    storage.addSeries({ title: 'Zombie Pub', genres: ['Horror', 'Comedy'] });
    storage.addSeries({ title: 'Vampire Sea', genres: ['Horror', 'Drama'] });

    const payload = storage.getSeriesGenre('Horror', {
      sort: 'a-z',
      search: 'vampire',
      second: 'Comedy',
    });

    expect(titlesOf(payload)).toEqual(['Vampire Flat']);
  });

  it('sorts as asked', () => {
    const storage = freshStorage();
    const shows: NewSeriesInput[] = [
      { title: 'Alpha', year: 1990, genres: ['Horror', 'Comedy'] },
      { title: 'Beta', year: 2020, genres: ['Horror', 'Comedy'] },
      { title: 'Gamma', year: 2005, genres: ['Horror', 'Comedy'] },
      { title: 'Delta', year: 2010, genres: ['Comedy', 'Horror'] },
    ];
    for (const show of shows) {
      storage.addSeries(show);
    }

    expect(
      titlesOf(
        storage.getSeriesGenre('Horror', { sort: 'a-z', second: 'Comedy' })
      )
    ).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(
      titlesOf(
        storage.getSeriesGenre('Horror', { sort: 'year', second: 'Comedy' })
      )
    ).toEqual(['Beta', 'Gamma', 'Alpha']);
  });
});

describe('series browse: listNextSeriesGenres', () => {
  it('counts the genres at the next rank, busiest first then A to Z, with the chain total', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addSeries({ title: 'Pub Ghosts', genres: ['Horror', 'Comedy'] });
    storage.addSeries({ title: 'Night Sea', genres: ['Horror', 'Drama'] });
    storage.addSeries({ title: 'Deep Space', genres: ['Horror', 'Action'] });
    storage.addSeries({ title: 'Cellar', genres: ['Horror'] });

    const next = storage.listNextSeriesGenres(['Horror']);

    expect(next.total).toBe(5);
    expect(next.genres.map((g) => [g.name, g.count])).toEqual([
      ['Comedy', 2],
      ['Action', 1],
      ['Drama', 1],
    ]);
    expect(next.genres.every((g) => typeof g.id === 'string' && g.id)).toBe(
      true
    );
  });

  it('reads the rank after a longer chain', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addSeries({ title: 'Pub Ghosts', genres: ['Horror', 'Comedy'] });

    const next = storage.listNextSeriesGenres(['Horror', 'Comedy']);

    expect(next).toEqual({
      total: 2,
      genres: [expect.objectContaining({ name: 'Drama', count: 1 })],
    });
  });

  it('counts series only, never films', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addMovie({
      title: 'Fright Night',
      videoPath: 'Fright Night/fright-night.mkv',
      genres: ['Horror', 'Comedy'],
    });

    const next = storage.listNextSeriesGenres(['Horror']);

    expect(next).toEqual({
      total: 1,
      genres: [expect.objectContaining({ name: 'Comedy', count: 1 })],
    });
  });

  it('answers an empty list and 0 for a chain no series begins with', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);

    expect(storage.listNextSeriesGenres(['Western'])).toEqual({
      total: 0,
      genres: [],
    });
    expect(storage.listNextSeriesGenres(['Comedy', 'Drama'])).toEqual({
      total: 0,
      genres: [],
    });
  });
});
