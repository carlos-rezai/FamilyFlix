// @vitest-environment node
//
// 94, Library sync, Phase 19 (issue #931): a film plays without a stutter while
// a large library syncs.
//
// A synced folder has a **Library sheet** of its own with a row per title, so
// the next sync matches every row against every folder on the thread that
// sends the film. Each folder's name is therefore folded into its **Folder
// key** a fixed number of times, not once per row.
//
// Counted, not timed: how often the matcher reads the folders' names.

import { describe, expect, it } from 'vitest';

import { matchRows } from './matchRows';
import type { FilmScan } from '../../media/readTitleFolder/readTitleFolder';
import type { SheetRow } from '../readSheet/readSheet';

const keyOf = (n: number): string => `Film ${n} (2001)`;

function row(n: number): SheetRow {
  return {
    type: 'Movie',
    folder: keyOf(n),
    folderPath: keyOf(n),
    season: null,
    episode: null,
    title: `Film ${n}`,
    year: 2001,
    endYear: 2001,
    airDate: null,
    runtime: null,
    genres: [],
    director: null,
    cast: [],
    synopsis: null,
    rating: null,
    tmdbScore: null,
    tmdbId: null,
    watched: false,
    inProgress: false,
    favorite: false,
    videoQuality: null,
    video: null,
    subtitles: [],
    poster: null,
    backdrop: null,
    still: null,
  };
}

/** How often each folder's name is read, matching `titles` rows and folders. */
function readsPerFolder(titles: number): number {
  let reads = 0;
  const numbers = Array.from({ length: titles }, (_, at) => at + 1);
  const folders = numbers.map(
    (n): FilmScan => ({
      dir: `/library/${keyOf(n)}`,
      get name() {
        reads += 1;
        return keyOf(n);
      },
      videos: [`/library/${keyOf(n)}/film.mkv`],
      poster: null,
      backdrop: null,
      subtitles: [],
    })
  );

  const { matched } = matchRows(numbers.map(row), folders);

  expect(matched).toHaveLength(titles);
  return reads / titles;
}

describe('matchRows: a sheet with a row for every folder', () => {
  it('reads each folder’s name no oftener for 200 titles than for 10', () => {
    expect(readsPerFolder(200)).toBeLessThanOrEqual(readsPerFolder(10));
  });
});
