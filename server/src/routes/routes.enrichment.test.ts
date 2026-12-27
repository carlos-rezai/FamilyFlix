// @vitest-environment node
//
// 23 — Enrichment, Phase 2: "the tracer — Just this movie" (issue #204).
//
// The **Current enrichment run**'s first two routes, through a real listener
// over a real `:memory:` library and a sandbox media root. The `enrichment/`
// domain is injected as the router's sixth argument, over a
// `createTmdbClient` whose own `fetch` is a fake TMDB — search, detail with
// credits, and image bytes — so nothing here goes online and no route learns
// there is a TMDB.
//
// - `POST /api/enrichment { scope, movieId?, fields }` → `201 EnrichmentRun`.
// - `GET /api/enrichment/current` → the run, or `404` when none is held.
//
// The tracer end to end: a film from the library comes back with its
// synopsis, credits, poster and backdrop, and every request that went to
// TMDB's API asked for `en-US`.

import express from 'express';
import { existsSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import type { EnrichField, EnrichmentRun } from '@/types';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createTmdbClient } from '../enrichment/tmdbClient/tmdbClient';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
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

type Fetch = typeof fetch;

const KEY = '0123456789abcdef0123456789abcdef';

const ALL_FIELDS: EnrichField[] = [
  'synopsis',
  'poster',
  'backdrop',
  'runtime',
  'year',
  'genres',
  'director',
  'cast',
  'originalTitle',
  'tmdbScore',
];

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

/** A fake TMDB that knows one film, behind the client's injected `fetch`. */
function fakeTmdb() {
  return vi.fn<Fetch>((input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === 'https://image.tmdb.org') {
      return Promise.resolve(
        new Response(new TextEncoder().encode(`bytes of ${url.pathname}`), {
          status: 200,
        })
      );
    }
    if (url.pathname === '/3/search/movie') {
      return Promise.resolve(
        json({
          page: 1,
          total_results: 1,
          results: [
            {
              id: 550123,
              title: 'The Lantern Keeper',
              original_title: 'Le Gardien du phare',
              release_date: '2019-06-14',
              genre_ids: [18],
              original_language: 'fr',
              poster_path: '/lantern-poster.jpg',
              vote_average: 7.4,
            },
          ],
        })
      );
    }
    if (url.pathname === '/3/movie/550123') {
      return Promise.resolve(
        json({
          id: 550123,
          title: 'The Lantern Keeper',
          original_title: 'Le Gardien du phare',
          overview: 'A keeper tends a light nobody needs any more.',
          release_date: '2019-06-14',
          runtime: 112,
          genres: [{ id: 18, name: 'Drama' }],
          vote_average: 7.456,
          poster_path: '/lantern-poster.jpg',
          backdrop_path: '/lantern-backdrop.jpg',
          credits: {
            cast: [{ name: 'Ada Brennan', order: 0 }],
            crew: [{ name: 'Paul Verhoek', job: 'Director' }],
          },
        })
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
}

/** A library with a key and one film, behind a listening API. */
async function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  storage.setTmdbKey(KEY);

  const media = sandboxRoot('familyflix-enrich-api-');
  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), () => null);
  const tmdbFetch = fakeTmdb();
  const enrichment = createEnrichment({
    storage,
    client: createTmdbClient(tmdbFetch),
    media: mediaDomain,
    playback,
    layoutFill: createLayoutFill({
      storage,
      media: mediaDomain,
      librarySheet: idleLibrarySheet(),
    }),
  });

  const folder = mediaDomain.reserveFolder('The Lantern Keeper', 2019);
  const videoPath = await mediaDomain.storeUpload(
    folder,
    'lantern.mp4',
    Readable.from([Buffer.from('video bytes')])
  );
  const movieId = storage.addMovie({
    title: 'The Lantern Keeper',
    year: 2019,
    videoPath,
  }).id;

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
      enrichment,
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
  return {
    storage,
    media,
    movieId,
    tmdbFetch,
    baseUrl: `http://127.0.0.1:${port}`,
  };
}

const startSync = (baseUrl: string, movieId: string) =>
  fetch(`${baseUrl}/api/enrichment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scope: 'single',
      movieId,
      fields: ALL_FIELDS,
    }),
  });

/** Poll the current run the way the screen does, until it reaches review. */
async function reviewedRun(baseUrl: string): Promise<EnrichmentRun> {
  return vi.waitFor(async () => {
    const response = await fetch(`${baseUrl}/api/enrichment/current`);
    expect(response.status).toBe(200);
    const run = (await response.json()) as EnrichmentRun;
    expect(run.phase).toBe('review');
    return run;
  });
}

describe('GET /api/enrichment/current', () => {
  it('answers 404 when no Sync has been started', async () => {
    const { baseUrl } = await freshApi();

    const response = await fetch(`${baseUrl}/api/enrichment/current`);

    expect(response.status).toBe(404);
  });
});

describe('POST /api/enrichment — a single-title Sync', () => {
  it('answers 201 with the run, its scope and total known up front', async () => {
    const { baseUrl, movieId } = await freshApi();

    const response = await startSync(baseUrl, movieId);

    expect(response.status).toBe(201);
    const run = (await response.json()) as EnrichmentRun;
    expect(run.scope).toBe('single');
    expect(run.total).toBe(1);
    expect(typeof run.id).toBe('string');
    expect(['running', 'review']).toContain(run.phase);
  });

  it('holds the run it started as the current one', async () => {
    const { baseUrl, movieId } = await freshApi();

    const started = (await (
      await startSync(baseUrl, movieId)
    ).json()) as EnrichmentRun;
    const current = await fetch(`${baseUrl}/api/enrichment/current`);

    expect(current.status).toBe(200);
    expect(((await current.json()) as EnrichmentRun).id).toBe(started.id);
  });

  it('reaches review with the film enriched, its art in its Movie folder', async () => {
    const { baseUrl, movieId, storage, media } = await freshApi();

    await startSync(baseUrl, movieId);
    const run = await reviewedRun(baseUrl);

    expect(run.enriched).toBe(1);
    expect(run.decisions).toEqual([]);
    const movie = storage.getMovie(movieId);
    expect(movie?.tmdbId).toBe(550123);
    expect(movie?.synopsis).toBe(
      'A keeper tends a light nobody needs any more.'
    );
    expect(movie?.director).toBe('Paul Verhoek');
    expect(movie?.cast).toEqual(['Ada Brennan']);
    expect(movie?.posterPath).toBe('the-lantern-keeper-2019/poster.jpg');
    expect(movie?.backdropPath).toBe('the-lantern-keeper-2019/backdrop.jpg');
    expect(
      existsSync(join(media, 'the-lantern-keeper-2019', 'poster.jpg'))
    ).toBe(true);
    expect(
      existsSync(join(media, 'the-lantern-keeper-2019', 'backdrop.jpg'))
    ).toBe(true);
  });

  it('asks TMDB’s API for en-US on every request', async () => {
    const { baseUrl, movieId, tmdbFetch } = await freshApi();

    await startSync(baseUrl, movieId);
    await reviewedRun(baseUrl);

    const apiRequests = tmdbFetch.mock.calls
      .map(
        ([input]) =>
          new URL(input instanceof Request ? input.url : String(input))
      )
      .filter((url) => url.origin === 'https://api.themoviedb.org');
    expect(apiRequests.length).toBeGreaterThan(0);
    for (const url of apiRequests) {
      expect(url.searchParams.get('language'), url.pathname).toBe('en-US');
    }
  });
});

// 23 — Enrichment, Phase 3: "the whole library" (issue #205).
//
// - `POST /api/enrichment` takes the two library scopes, `missing` and `all`,
//   with no `movieId`.
// - A second start while one runs answers `409`.
// - `POST /api/enrichment/current/cancel` → `204`: the run is dropped
//   (`GET /api/enrichment/current` answers `404` after it), and every row it
//   already wrote stays.

const startLibrarySync = (baseUrl: string, scope: 'missing' | 'all') =>
  fetch(`${baseUrl}/api/enrichment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scope,
      fields: ALL_FIELDS,
    }),
  });

/** Hold TMDB's next search unanswered until the test lets it go. */
function holdNextSearch(tmdbFetch: ReturnType<typeof fakeTmdb>) {
  let release: () => void = () => undefined;
  const answered = new Promise<Response>((resolve) => {
    release = () => resolve(new Response('{}', { status: 404 }));
  });
  const real = tmdbFetch.getMockImplementation();
  tmdbFetch.mockImplementation((input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname === '/3/search/movie') {
      tmdbFetch.mockImplementation(real ?? (() => answered));
      return answered;
    }
    return real ? real(input, init) : answered;
  });
  return release;
}

describe('POST /api/enrichment — a body it refuses', () => {
  const post = (baseUrl: string, body: unknown) =>
    fetch(`${baseUrl}/api/enrichment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('answers 400 with the body’s refusal, starting nothing', async () => {
    const { baseUrl } = await freshApi();

    const response = await post(baseUrl, {
      scope: 'some',
      fields: ALL_FIELDS,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Unknown scope' });
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });

  it('answers 400 for a movie the library does not hold', async () => {
    const { baseUrl } = await freshApi();

    const response = await startSync(baseUrl, 'no-such-id');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'No such title' });
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });
});

describe('POST /api/enrichment — the whole library', () => {
  it('answers 201 for Only what’s missing, the film without details in it', async () => {
    const { baseUrl } = await freshApi();

    const response = await startLibrarySync(baseUrl, 'missing');

    expect(response.status).toBe(201);
    const run = (await response.json()) as EnrichmentRun;
    expect(run.scope).toBe('missing');
    expect(run.total).toBe(1);
  });

  it('answers 201 for Everything, and reaches review with the film enriched', async () => {
    const { baseUrl, movieId, storage } = await freshApi();

    const response = await startLibrarySync(baseUrl, 'all');
    const run = await reviewedRun(baseUrl);

    expect(response.status).toBe(201);
    expect(run.scope).toBe('all');
    expect(run.enriched).toBe(1);
    expect(storage.getMovie(movieId)?.tmdbId).toBe(550123);
  });

  it('answers 409 to a second start while one runs', async () => {
    const { baseUrl, movieId, tmdbFetch } = await freshApi();
    const release = holdNextSearch(tmdbFetch);

    const first = await startSync(baseUrl, movieId);
    const second = await startSync(baseUrl, movieId);
    release();

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(await second.json()).toEqual({
      error: 'Details are already being fetched',
    });
  });
});

describe('POST /api/enrichment/current/cancel', () => {
  it('answers 204 and drops the run', async () => {
    const { baseUrl, tmdbFetch } = await freshApi();
    const release = holdNextSearch(tmdbFetch);
    await startLibrarySync(baseUrl, 'all');

    const response = await fetch(`${baseUrl}/api/enrichment/current/cancel`, {
      method: 'POST',
    });
    release();

    expect(response.status).toBe(204);
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });

  it('answers 204 with no run held', async () => {
    const { baseUrl } = await freshApi();

    const response = await fetch(`${baseUrl}/api/enrichment/current/cancel`, {
      method: 'POST',
    });

    expect(response.status).toBe(204);
  });

  it('drops a finished run too, keeping what it wrote', async () => {
    const { baseUrl, movieId, storage } = await freshApi();
    await startLibrarySync(baseUrl, 'all');
    await reviewedRun(baseUrl);

    const response = await fetch(`${baseUrl}/api/enrichment/current/cancel`, {
      method: 'POST',
    });

    expect(response.status).toBe(204);
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
    expect(storage.getMovie(movieId)?.tmdbId).toBe(550123);
  });

  it('lets a new start begin after it', async () => {
    const { baseUrl, tmdbFetch } = await freshApi();
    const release = holdNextSearch(tmdbFetch);
    await startLibrarySync(baseUrl, 'all');

    await fetch(`${baseUrl}/api/enrichment/current/cancel`, { method: 'POST' });
    release();
    const again = await startLibrarySync(baseUrl, 'all');

    expect(again.status).toBe(201);
  });
});

// 38 — Title editing (issue #305): a single-title Sync for a series.
// `POST /api/enrichment` takes `seriesId` beside `movieId`: a held series
// answers `201` with a run carrying its `seriesId`; a series the library does
// not hold is `400`, and a body naming both ids is `400` too — each starting
// nothing.
describe('POST /api/enrichment — a single-title Sync for a series', () => {
  const post = (baseUrl: string, body: Record<string, unknown>) =>
    fetch(`${baseUrl}/api/enrichment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: 'single',
        fields: ALL_FIELDS,
        ...body,
      }),
    });

  it('answers 201 with a run over the one series, carrying its seriesId', async () => {
    const { baseUrl, storage } = await freshApi();
    const seriesId = storage.addSeries({ title: 'The Hollow Coast' }).id;

    const response = await post(baseUrl, { seriesId });

    expect(response.status).toBe(201);
    const run = (await response.json()) as EnrichmentRun;
    expect(run.scope).toBe('single');
    expect(run.total).toBe(1);
    expect(run.seriesId).toBe(seriesId);
    expect(run.movieId).toBeUndefined();
  });

  it('answers 400 for a series the library does not hold, starting nothing', async () => {
    const { baseUrl } = await freshApi();

    const response = await post(baseUrl, { seriesId: 'no-such-series' });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'No such title' });
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });

  it('answers 400 for a body naming both a movie and a series, starting nothing', async () => {
    const { baseUrl, movieId, storage } = await freshApi();
    const seriesId = storage.addSeries({ title: 'The Hollow Coast' }).id;

    const response = await post(baseUrl, { movieId, seriesId });

    expect(response.status).toBe(400);
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });
});
