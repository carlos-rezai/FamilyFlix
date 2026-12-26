// @vitest-environment node
//
// 80, Second genre, Phase 2 (issue #752): `GET /api/genre/:name?second=` and
// `GET /api/genre/:name/next`, the movie Genre page's **Then pill** reads.
//
// `genreQueryOr400` reads `second` as a plain string: an empty one is no pick,
// and only an unknown sort is a 400. The `next` route answers
// `GenreListPayload`: the **Next genres** after the chain, with its total. A
// stale genre is an empty 200, never a 404. Over a real listener and a real
// `:memory:` library, `routes.seriesGenre`'s harness.

import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';

const storages: LibraryStorage[] = [];
const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** A fresh library behind a listening API. */
function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-second-genre-'), 'media');
  mkdirSync(media);
  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), () => null);

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      createImporter({
        storage,
        media: mediaDomain,
        playback,
        librarySheet: idleLibrarySheet(),
        layoutFill: idleLayoutFill(),
        frameFill: idleFrameFill(),
      }),
      createEnrichment({
        storage,
        client: offlineTmdb(),
        media: mediaDomain,
        playback,
        layoutFill: createLayoutFill({
          storage,
          media: mediaDomain,
          librarySheet: idleLibrarySheet(),
        }),
      }),
      createLayoutFill({
        storage,
        media: mediaDomain,
        librarySheet: idleLibrarySheet(),
      }),
      idleFrameFill(),
      idleRelocate(),
      idleClipSweep(),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, storage };
}

/** The three orders the issue names, one film each. */
function seedHorrorComedy(storage: LibraryStorage): void {
  storage.addMovie({
    title: 'Fright Night',
    videoPath: 'Fright Night/fright-night.mkv',
    genres: ['Horror', 'Comedy', 'Drama'],
  });
  storage.addMovie({
    title: 'Scary Movie',
    videoPath: 'Scary Movie/scary-movie.mkv',
    genres: ['Comedy', 'Horror'],
  });
  storage.addMovie({
    title: 'The Others',
    videoPath: 'The Others/the-others.mkv',
    genres: ['Drama', 'Horror', 'Comedy'],
  });
}

/** The movie Genre payload's shape as the wire carries it. */
interface GenreBody {
  genre: string;
  total: number;
  movies: { title: string }[];
}

/** The `next` route's shape as the wire carries it. */
interface NextBody {
  total: number;
  genres: { id: string; name: string; count: number }[];
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  expect(response.status).toBe(200);
  return (await response.json()) as T;
}

describe('GET /api/genre/:name with ?second=', () => {
  it('narrows the titles to the chain and keeps the Genre total; an empty one is no pick', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedy(storage);

    const body = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z&second=Comedy`
    );

    expect(body.genre).toBe('Horror');
    expect(body.total).toBe(3);
    expect(body.movies.map((m) => m.title)).toEqual(['Fright Night']);

    // An empty second is no pick.
    const unpicked = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z&second=`
    );
    expect(unpicked.movies.map((m) => m.title)).toEqual([
      'Fright Night',
      'Scary Movie',
      'The Others',
    ]);
  });

  it('answers a stale second with an empty 200, and still 400s an unknown sort', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedy(storage);

    const stale = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z&second=Western`
    );
    expect(stale).toEqual({ genre: 'Horror', total: 3, movies: [] });

    const unknownSort = await fetch(
      `${baseUrl}/api/genre/Horror?sort=sideways&second=Comedy`
    );
    expect(unknownSort.status).toBe(400);
  });
});

describe('GET /api/genre/:name/next', () => {
  it('answers GenreListPayload: the Next genres and the chain total', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedy(storage);
    storage.addMovie({
      title: 'Shaun of the Dead',
      videoPath: 'Shaun/shaun.mkv',
      genres: ['Horror', 'Comedy'],
    });
    storage.addMovie({
      title: 'Nosferatu',
      videoPath: 'Nosferatu/nosferatu.mkv',
      genres: ['Horror', 'Drama'],
    });

    const body = await getJson<NextBody>(`${baseUrl}/api/genre/Horror/next`);

    expect(Object.keys(body).sort()).toEqual(['genres', 'total']);
    expect(body.total).toBe(3);
    expect(body.genres.map((g) => [g.name, g.count])).toEqual([
      ['Comedy', 2],
      ['Drama', 1],
    ]);
  });

  it('answers a stale genre with an empty payload, never a 404', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedy(storage);

    const body = await getJson<NextBody>(`${baseUrl}/api/genre/Western/next`);

    expect(body).toEqual({ total: 0, genres: [] });
  });
});

// 80, Second genre, Phase 3 (issue #753): the series routes alike.
// `GET /api/series/genre/:name?second=` narrows the series, and
// `GET /api/series/genre/:name/next` answers `GenreListPayload` counted in
// series only.

/** The three orders the issue names, one series each, and a film beside. */
function seedHorrorComedySeries(storage: LibraryStorage): void {
  storage.addSeries({
    title: 'Fright Hall',
    genres: ['Horror', 'Comedy', 'Drama'],
  });
  storage.addSeries({ title: 'Scary Street', genres: ['Comedy', 'Horror'] });
  storage.addSeries({
    title: 'The Others Inn',
    genres: ['Drama', 'Horror', 'Comedy'],
  });
  // A film in the chain, which no series read may count.
  storage.addMovie({
    title: 'Fright Night',
    videoPath: 'Fright Night/fright-night.mkv',
    genres: ['Horror', 'Action'],
  });
}

/** The series Genre payload's shape as the wire carries it. */
interface SeriesGenreBody {
  genre: string;
  total: number;
  series: { title: string }[];
}

describe('GET /api/series/genre/:name with ?second=', () => {
  it('narrows the series to the chain and keeps the Genre total; an empty one is no pick', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedySeries(storage);

    const body = await getJson<SeriesGenreBody>(
      `${baseUrl}/api/series/genre/Horror?sort=a-z&second=Comedy`
    );

    expect(body.genre).toBe('Horror');
    expect(body.total).toBe(3);
    expect(body.series.map((s) => s.title)).toEqual(['Fright Hall']);

    const unpicked = await getJson<SeriesGenreBody>(
      `${baseUrl}/api/series/genre/Horror?sort=a-z&second=`
    );
    expect(unpicked.series.map((s) => s.title)).toEqual([
      'Fright Hall',
      'Scary Street',
      'The Others Inn',
    ]);
  });
});

describe('GET /api/series/genre/:name/next', () => {
  it('answers GenreListPayload: the Next genres and the chain total, in series only', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedySeries(storage);
    storage.addSeries({ title: 'Pub Ghosts', genres: ['Horror', 'Comedy'] });
    storage.addSeries({ title: 'Night Sea', genres: ['Horror', 'Drama'] });

    const body = await getJson<NextBody>(
      `${baseUrl}/api/series/genre/Horror/next`
    );

    expect(Object.keys(body).sort()).toEqual(['genres', 'total']);
    expect(body.total).toBe(3);
    expect(body.genres.map((g) => [g.name, g.count])).toEqual([
      ['Comedy', 2],
      ['Drama', 1],
    ]);
  });

  it('answers a stale genre with an empty payload, never a 404', async () => {
    const { baseUrl, storage } = freshApi();
    seedHorrorComedySeries(storage);

    const body = await getJson<NextBody>(
      `${baseUrl}/api/series/genre/Western/next`
    );

    expect(body).toEqual({ total: 0, genres: [] });
  });
});

// 80, Second genre, Phase 4 (issue #754): the **Third genre**. `?third=`
// narrows further through both Genre routes, a third without a second is
// dropped, and both `next` routes with `?second=` answer the third's options
// with that chain's total.

/** The chain Horror, Comedy, with three different thirds, one film each. */
function seedThirds(storage: LibraryStorage): void {
  seedHorrorComedy(storage);
  storage.addMovie({
    title: 'Shaun of the Dead',
    videoPath: 'Shaun/shaun.mkv',
    genres: ['Horror', 'Comedy'],
  });
  storage.addMovie({
    title: 'Evil Dead II',
    videoPath: 'Evil Dead II/evil-dead-ii.mkv',
    genres: ['Horror', 'Comedy', 'Action'],
  });
  storage.addMovie({
    title: 'Army of Darkness',
    videoPath: 'Army of Darkness/army.mkv',
    genres: ['Horror', 'Comedy', 'Action'],
  });
}

/** The series alike, and a film in the chain no series read may count. */
function seedSeriesThirds(storage: LibraryStorage): void {
  seedHorrorComedySeries(storage);
  storage.addSeries({ title: 'Pub Ghosts', genres: ['Horror', 'Comedy'] });
  storage.addSeries({
    title: 'Dead Shift',
    genres: ['Horror', 'Comedy', 'Action'],
  });
  storage.addSeries({
    title: 'Night Crew',
    genres: ['Horror', 'Comedy', 'Action'],
  });
  storage.addMovie({
    title: 'Fright Night Part 2',
    videoPath: 'Fright Night Part 2/fn2.mkv',
    genres: ['Horror', 'Comedy', 'Drama'],
  });
}

describe('GET /api/genre/:name with ?third=', () => {
  it('narrows the titles further, keeps the Genre total, and drops a lone third', async () => {
    const { baseUrl, storage } = freshApi();
    seedThirds(storage);

    const body = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z&second=Comedy&third=Action`
    );

    expect(body.total).toBe(6);
    expect(body.movies.map((m) => m.title)).toEqual([
      'Army of Darkness',
      'Evil Dead II',
    ]);

    // A third without a second is dropped: the whole Genre, as with none.
    const lone = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z&third=Action`
    );
    const whole = await getJson<GenreBody>(
      `${baseUrl}/api/genre/Horror?sort=a-z`
    );

    expect(lone).toEqual(whole);
    expect(lone.movies).toHaveLength(6);
  });
});

describe('GET /api/genre/:name/next with ?second=', () => {
  it("answers the third's options and that chain's total", async () => {
    const { baseUrl, storage } = freshApi();
    seedThirds(storage);

    const body = await getJson<NextBody>(
      `${baseUrl}/api/genre/Horror/next?second=Comedy`
    );

    expect(body.total).toBe(4);
    expect(body.genres.map((g) => [g.name, g.count])).toEqual([
      ['Action', 2],
      ['Drama', 1],
    ]);
  });
});

describe('GET /api/series/genre/:name with ?third=', () => {
  it('narrows the series further, keeps the Genre total, and drops a lone third', async () => {
    const { baseUrl, storage } = freshApi();
    seedSeriesThirds(storage);

    const body = await getJson<SeriesGenreBody>(
      `${baseUrl}/api/series/genre/Horror?sort=a-z&second=Comedy&third=Action`
    );

    expect(body.total).toBe(6);
    expect(body.series.map((s) => s.title)).toEqual([
      'Dead Shift',
      'Night Crew',
    ]);

    // A third without a second is dropped: the whole Genre, as with none.
    const lone = await getJson<SeriesGenreBody>(
      `${baseUrl}/api/series/genre/Horror?sort=a-z&third=Action`
    );
    const whole = await getJson<SeriesGenreBody>(
      `${baseUrl}/api/series/genre/Horror?sort=a-z`
    );

    expect(lone).toEqual(whole);
    expect(lone.series).toHaveLength(6);
  });
});

describe('GET /api/series/genre/:name/next with ?second=', () => {
  it("answers the third's options and that chain's total, in series only", async () => {
    const { baseUrl, storage } = freshApi();
    seedSeriesThirds(storage);

    const body = await getJson<NextBody>(
      `${baseUrl}/api/series/genre/Horror/next?second=Comedy`
    );

    expect(body.total).toBe(4);
    expect(body.genres.map((g) => [g.name, g.count])).toEqual([
      ['Action', 2],
      ['Drama', 1],
    ]);
  });
});
