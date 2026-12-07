import { execFile } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { fakeTmdbServer } from '../test-support/fakeTmdbServer/fakeTmdbServer';
import { stubFolderDialog } from '../test-support/stubFolderDialog/stubFolderDialog';

const DIE_HARD_ID = 562;
const AMELIE_ID = 194;
const HARBOR_ID = 9101;
const TIDEWATER_ID = 9001;
const TIDEWATER_OTHER_ID = 9002;

/** A key of TMDB's shape: 32 hex digits. */
const TMDB_KEY = '0123456789abcdef0123456789abcdef';

/**
 * A tiny real JPEG, written by the bundled FFmpeg to its stdout: every art
 * path the script names answers these bytes.
 */
function tinyJpeg(ffmpeg: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    execFile(
      ffmpeg,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=steelblue:s=200x300',
        '-frames:v',
        '1',
        '-c:v',
        'mjpeg',
        '-f',
        'image2pipe',
        '-',
      ],
      { encoding: 'buffer' },
      (error, stdout) => (error ? reject(error) : resolve(stdout))
    );
  });
}

const movieResult = (
  id: number,
  title: string,
  year: number,
  language = 'en'
) => ({
  id,
  title,
  original_title: title,
  release_date: `${year}-07-15`,
  genre_ids: [18],
  original_language: language,
  poster_path: `/movie-${id}.jpg`,
  vote_average: 7.5,
});

const movieDetail = (id: number, title: string, year: number) => ({
  id,
  title,
  original_title: title,
  overview: `${title}, as TMDB tells it.`,
  release_date: `${year}-07-15`,
  runtime: 120,
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 7.5,
  poster_path: `/movie-${id}.jpg`,
  backdrop_path: `/movie-${id}-backdrop.jpg`,
  credits: {
    cast: [{ name: 'A. Lead', order: 0 }],
    crew: [{ name: 'A. Director', job: 'Director' }],
  },
});

const tvResult = (
  id: number,
  name: string,
  year: number,
  language: string,
  genre: number
) => ({
  id,
  name,
  original_name: name,
  first_air_date: `${year}-03-01`,
  genre_ids: [genre],
  original_language: language,
  poster_path: `/tv-${id}.jpg`,
  vote_average: 8,
});

const tvDetail = (id: number, name: string, year: number) => ({
  id,
  name,
  original_name: name,
  overview: `${name}, as TMDB tells it.`,
  first_air_date: `${year}-03-01`,
  last_air_date: `${year}-05-01`,
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 8,
  poster_path: `/tv-${id}.jpg`,
  backdrop_path: `/tv-${id}-backdrop.jpg`,
  created_by: [{ name: 'A. Creator' }],
  credits: {
    cast: [{ name: 'A. Lead', order: 0 }],
    crew: [{ name: 'A. Director', job: 'Director' }],
  },
});

const seasonOne = (id: number, year: number, names: string[]) => ({
  season_number: 1,
  poster_path: `/tv-${id}-s01.jpg`,
  episodes: names.map((name, index) => ({
    episode_number: index + 1,
    name,
    air_date: `${year}-03-0${index + 1}`,
    runtime: 50,
    still_path: `/tv-${id}-s01e0${index + 1}.jpg`,
  })),
});

const ART_PATHS = [
  `/movie-${DIE_HARD_ID}.jpg`,
  `/movie-${DIE_HARD_ID}-backdrop.jpg`,
  `/movie-${AMELIE_ID}.jpg`,
  `/movie-${AMELIE_ID}-backdrop.jpg`,
  ...[HARBOR_ID, TIDEWATER_ID, TIDEWATER_OTHER_ID].flatMap((id) => [
    `/tv-${id}.jpg`,
    `/tv-${id}-backdrop.jpg`,
    `/tv-${id}-s01.jpg`,
    `/tv-${id}-s01e01.jpg`,
    `/tv-${id}-s01e02.jpg`,
  ]),
];

/**
 * The TMDB this library meets: Die Hard, Amelie and Harbor & Vine Confident,
 * one result each of the same name and year; Tidewater two shows of the same
 * name and year, told apart only by their language, so it is a Decision.
 */
function knowsTheLibrary(jpeg: Buffer) {
  return fakeTmdbServer({
    searchMovie: {
      'Die Hard': { results: [movieResult(DIE_HARD_ID, 'Die Hard', 1988)] },
      Amelie: { results: [movieResult(AMELIE_ID, 'Amelie', 2001, 'fr')] },
    },
    searchTv: {
      'Harbor & Vine': {
        results: [tvResult(HARBOR_ID, 'Harbor & Vine', 2021, 'en', 18)],
      },
      Tidewater: {
        results: [
          tvResult(TIDEWATER_ID, 'Tidewater', 2018, 'en', 18),
          tvResult(TIDEWATER_OTHER_ID, 'Tidewater', 2018, 'da', 99),
        ],
      },
    },
    movie: {
      [DIE_HARD_ID]: movieDetail(DIE_HARD_ID, 'Die Hard', 1988),
      [AMELIE_ID]: movieDetail(AMELIE_ID, 'Amelie', 2001),
    },
    tv: {
      [HARBOR_ID]: tvDetail(HARBOR_ID, 'Harbor & Vine', 2021),
      [TIDEWATER_ID]: tvDetail(TIDEWATER_ID, 'Tidewater', 2018),
      [TIDEWATER_OTHER_ID]: tvDetail(TIDEWATER_OTHER_ID, 'Tidewater', 2018),
    },
    season: {
      [`${HARBOR_ID}/1`]: seasonOne(HARBOR_ID, 2021, [
        'Pilot',
        'The Night Market',
      ]),
      [`${TIDEWATER_ID}/1`]: seasonOne(TIDEWATER_ID, 2018, [
        'Low Water',
        'The Crossing',
      ]),
      [`${TIDEWATER_OTHER_ID}/1`]: seasonOne(TIDEWATER_OTHER_ID, 2018, [
        'Low Water',
        'The Crossing',
      ]),
    },
    art: Object.fromEntries(ART_PATHS.map((path) => [path, jpeg])),
  });
}

/** Settings → Library folders: both fixtures linked, scanned and finished. */
async function linkAndScan(
  window: Page,
  electronApp: Parameters<typeof stubFolderDialog>[0],
  folders: string[]
): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await expect(
    window.getByRole('heading', { name: 'Library folders' })
  ).toBeVisible();

  await stubFolderDialog(electronApp, folders);
  await window.getByRole('button', { name: 'Browse…' }).click();
  for (const folder of folders) {
    await expect(window.getByText(folder)).toBeVisible();
  }

  await window.getByRole('button', { name: 'Scan new folders' }).click();
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();
}

/** A title's Poster card on the home, the first where it shows twice. */
const posterCard = (window: Page, title: string): Locator =>
  window.getByRole('button', { name: title, exact: true }).first();

/**
 * The card's art is a loaded picture, not the **Default poster**: the
 * `Artwork` draws an `<img>` only for a url that has not failed (its alt is
 * empty, so it has no accessible name), and the Wordmark otherwise.
 */
async function expectArtLoaded(card: Locator): Promise<void> {
  await card.scrollIntoViewIfNeeded();
  const image = card.locator('img');
  await expect(image).toHaveCount(1);
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) =>
        element.complete ? element.naturalWidth : 0
      )
    )
    .toBeGreaterThan(0);
}

/**
 * The **Reset round trip** through the window: a library Synced against the
 * Fake TMDB server, Tidewater's Decision settled, a Factory reset, the
 * Library folders linked and scanned again from their **Library sheets**.
 * Every title comes back with its poster, and Tidewater its Season poster.
 */
test('a Synced library comes back whole after a Factory reset', async ({
  launch,
  sandbox,
}) => {
  const { movies, series } = sandbox.libraryFolders;
  // Tidewater's Season poster is to be TMDB's, so the sandbox copy starts
  // without the fixture's own.
  await rm(
    join(series, 'Tidewater (2018)', 'Season 01', 'Images', 'poster.jpg')
  );
  const jpeg = await tinyJpeg(sandbox.env.FAMILYFLIX_FFMPEG_PATH);
  const server = await knowsTheLibrary(jpeg);

  try {
    const { electronApp, window } = await launch({ tmdbOrigin: server.origin });
    await expect(
      window.getByRole('status', { name: 'Opening FamilyFlix' })
    ).toBeHidden();
    await expect(window.getByText('Your library is empty')).toBeVisible();

    await linkAndScan(window, electronApp, [movies, series]);
    await expect(posterCard(window, 'Die Hard')).toBeVisible();

    // Settings → Network: the key accepted, and TMDB reachable.
    await window.getByRole('button', { name: 'Settings' }).click();
    await window.getByLabel('TMDB API key').fill(TMDB_KEY);
    await window.getByRole('button', { name: 'Test connection' }).click();
    await expect(window.getByText('Connected to TMDB.')).toBeVisible();
    await expect(window.getByText('Connected', { exact: true })).toBeVisible();

    // Sync everything that is missing.
    await window
      .getByRole('button', { name: /^Sync metadata & posters/ })
      .click();
    await window.getByRole('button', { name: 'Start sync' }).click();

    // Review: Tidewater's Decision settled on the English show.
    await expect(window.getByText('need your decision')).toBeVisible();
    await window.getByRole('button', { name: /^Tidewater.*\bEN\b/ }).click();
    await expect(window.getByText('Match saved.')).toBeVisible();
    await expect(window.getByText('All done')).toBeVisible();
    await window.getByRole('button', { name: 'Done', exact: true }).click();

    // Done goes back to Settings; a Factory reset there, onto a Fresh home.
    await expect(
      window.getByRole('heading', { level: 1, name: 'Settings' })
    ).toBeVisible();
    await window.getByRole('button', { name: 'Reset…' }).click();
    await window.getByRole('button', { name: 'Erase everything' }).click();
    await expect(window.getByText('Your library is empty')).toBeVisible();

    // The same folders linked again; their sheets bring the library back.
    await linkAndScan(window, electronApp, [movies, series]);

    for (const title of ['Die Hard', 'Amelie']) {
      await expectArtLoaded(posterCard(window, title));
    }
    await window.getByRole('button', { name: 'Series', exact: true }).click();
    for (const title of ['Harbor & Vine', 'Tidewater']) {
      await expectArtLoaded(posterCard(window, title));
    }

    // Tidewater's Season poster came back with it.
    await posterCard(window, 'Tidewater').click();
    await expect(
      window.getByRole('heading', { level: 1, name: 'Tidewater' })
    ).toBeVisible();
    await expectArtLoaded(window.getByRole('button', { name: /Season 1/ }));

    // The Sync asked the fake, never TMDB itself.
    expect(server.calls).toEqual(
      expect.arrayContaining([
        '/3/authentication',
        '/3/search/movie',
        '/3/search/tv',
        `/3/tv/${TIDEWATER_ID}/season/1`,
        `/t/p/original/tv-${TIDEWATER_ID}-s01.jpg`,
      ])
    );
  } finally {
    await server.close();
  }
});
