// @vitest-environment node
//
// 47 — Manage library, Phase 3: "Clear details" (issue #409); 85, Library tree,
// Phase 5 (issue #798): `POST /api/library-tree/clear-details`, body a
// `TitlePick` (`{ movieIds, seriesIds }`) → `200 LibraryTree`: every picked
// title cleared by the bulk **Clear details** domain unit, **row first, then
// bytes, best-effort**, and the **Library tree** answered as it now stands. One
// title's Clear is a one-title Pick. Everything else under a title's Media
// folder (the video, the subtitles) stays. `POST /api/movies/:id/clear-details`
// and `POST /api/series/:id/clear-details` are retired: gone, `404`, clearing
// nothing.
//
// Over a real listener, a real `:memory:` library and a sandboxed media root,
// `routes.libraryTree`' harness.

import express from 'express';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-backup/createImporter/createImporter';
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
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';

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

function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-clear-details-');
  const media = join(root, 'media');
  mkdirSync(media);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );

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
  return { baseUrl: `http://127.0.0.1:${port}`, storage, media };
}

type Api = ReturnType<typeof freshApi>;

/** A file at a path under the media root, its directories made. */
function place(api: Api, relative: string): void {
  const file = join(api.media, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, 'bytes');
}

const held = (api: Api, relative: string) =>
  existsSync(join(api.media, relative));

/** A copied film a Fetch details has filled, every file on disk. */
function matchedFilm(api: Api) {
  for (const file of [
    'coco-2017/coco.mkv',
    'coco-2017/coco.en.srt',
    'coco-2017/poster.jpg',
    'coco-2017/backdrop.jpg',
  ]) {
    place(api, file);
  }
  const film = api.storage.addMovie({
    title: 'Coco',
    videoPath: 'coco-2017/coco.mkv',
    mediaFolder: 'coco-2017',
    subtitles: [{ path: 'coco-2017/coco.en.srt', language: 'English' }],
  });
  api.storage.enrichMovie(film.id, {
    tmdbId: 354912,
    year: 2017,
    synopsis: 'A boy in the Land of the Dead.',
    posterPath: 'coco-2017/poster.jpg',
    backdropPath: 'coco-2017/backdrop.jpg',
  });
  return film;
}

/**
 * A copied show a Fetch details has filled: its art, a Season poster and a
 * Still.
 */
function matchedShow(api: Api) {
  for (const file of [
    'bluey/season-01/e01.mkv',
    'bluey/poster.jpg',
    'bluey/backdrop.jpg',
    'bluey/S01-poster.jpg',
    'bluey/season-01/e01.jpg',
  ]) {
    place(api, file);
  }
  const show = api.storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' }, [
    { season: 1, number: 1, videoPath: 'bluey/season-01/e01.mkv' },
  ]);
  api.storage.enrichSeries(show.id, {
    tmdbId: 82728,
    year: 2018,
    endYear: 2024,
    posterPath: 'bluey/poster.jpg',
    backdropPath: 'bluey/backdrop.jpg',
  });
  api.storage.setSeasonPoster(show.id, 1, 'bluey/S01-poster.jpg');
  const [episode] = api.storage.listEpisodes(show.id);
  api.storage.enrichEpisode(episode!.id, {
    title: 'Magic Xylophone',
    stillPath: 'bluey/season-01/e01.jpg',
    stillSource: 'tmdb',
  });
  return show;
}

interface Pick {
  movieIds?: string[];
  seriesIds?: string[];
}

const clear = (api: Api, pick: Pick) =>
  fetch(`${api.baseUrl}/api/library-tree/clear-details`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ movieIds: [], seriesIds: [], ...pick }),
  });

/** A body sent as it is, a Pick or not. */
const clearBody = (api: Api, body: unknown) =>
  fetch(`${api.baseUrl}/api/library-tree/clear-details`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const retiredClear = (api: Api, kind: 'movies' | 'series', id: string) =>
  fetch(`${api.baseUrl}/api/${kind}/${encodeURIComponent(id)}/clear-details`, {
    method: 'POST',
  });

interface WireTitle {
  kind: string;
  id: string;
  title: string;
  year: number | null;
  endYear?: number | null;
  details: string;
}

interface WireTree {
  folders: unknown[];
  titles: WireTitle[];
}

const readTree = async (api: Api) =>
  (await (await fetch(`${api.baseUrl}/api/library-tree`)).json()) as WireTree;

describe('POST /api/library-tree/clear-details — one film', () => {
  it('answers 200 with the Library tree, the film’s details none', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    const response = await clear(api, { movieIds: [film.id] });

    expect(response.status).toBe(200);
    const body = (await response.json()) as WireTree;
    expect(body.titles).toHaveLength(1);
    expect(body.titles[0]).toMatchObject({
      kind: 'movie',
      id: film.id,
      title: 'Coco',
      year: null,
      details: 'none',
    });
  });

  it('answers the tree the read would draw now', async () => {
    const api = freshApi();
    const film = matchedFilm(api);
    matchedShow(api);

    const answer = (await (
      await clear(api, { movieIds: [film.id] })
    ).json()) as WireTree;

    expect(answer).toEqual(await readTree(api));
  });

  it('clears the film’s row', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    await clear(api, { movieIds: [film.id] });

    const cleared = api.storage.getMovie(film.id)!;
    expect(cleared.tmdbId).toBeNull();
    expect(cleared.synopsis).toBeNull();
    expect(cleared.posterPath).toBeNull();
  });

  it('removes the let-go poster and backdrop from managed storage', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    await clear(api, { movieIds: [film.id] });

    expect(held(api, 'coco-2017/poster.jpg')).toBe(false);
    expect(held(api, 'coco-2017/backdrop.jpg')).toBe(false);
  });

  it('keeps the video and the subtitles on disk', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    await clear(api, { movieIds: [film.id] });

    expect(held(api, 'coco-2017/coco.mkv')).toBe(true);
    expect(held(api, 'coco-2017/coco.en.srt')).toBe(true);
  });

  it('still answers 200 when a let-go file is already gone: best-effort', async () => {
    const api = freshApi();
    const film = matchedFilm(api);
    api.storage.enrichMovie(film.id, { posterPath: 'coco-2017/missing.jpg' });

    const response = await clear(api, { movieIds: [film.id] });

    expect(response.status).toBe(200);
    expect(api.storage.getMovie(film.id)?.posterPath).toBeNull();
  });

  it('leaves a series named under movieIds as it was', async () => {
    const api = freshApi();
    const show = matchedShow(api);

    await clear(api, { movieIds: [show.id] });

    expect(api.storage.getSeries(show.id)?.tmdbId).toBe(82728);
  });
});

describe('POST /api/library-tree/clear-details — one series', () => {
  it('answers 200 with the Library tree, the show’s details none', async () => {
    const api = freshApi();
    const show = matchedShow(api);

    const response = await clear(api, { seriesIds: [show.id] });

    expect(response.status).toBe(200);
    const body = (await response.json()) as WireTree;
    expect(body.titles[0]).toMatchObject({
      kind: 'series',
      id: show.id,
      title: 'Bluey',
      year: null,
      endYear: null,
      details: 'none',
    });
  });

  it('removes the show’s art, its Season poster and its Still from managed storage', async () => {
    const api = freshApi();
    const show = matchedShow(api);

    await clear(api, { seriesIds: [show.id] });

    for (const file of [
      'bluey/poster.jpg',
      'bluey/backdrop.jpg',
      'bluey/S01-poster.jpg',
      'bluey/season-01/e01.jpg',
    ]) {
      expect(held(api, file)).toBe(false);
    }
  });

  it('keeps the episode’s video on disk', async () => {
    const api = freshApi();
    const show = matchedShow(api);

    await clear(api, { seriesIds: [show.id] });

    expect(held(api, 'bluey/season-01/e01.mkv')).toBe(true);
  });

  it('leaves a film named under seriesIds as it was', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    await clear(api, { seriesIds: [film.id] });

    expect(api.storage.getMovie(film.id)?.tmdbId).toBe(354912);
  });
});

describe('POST /api/library-tree/clear-details — a pick of both kinds', () => {
  it('clears every picked title in one request', async () => {
    const api = freshApi();
    const film = matchedFilm(api);
    const show = matchedShow(api);

    const response = await clear(api, {
      movieIds: [film.id],
      seriesIds: [show.id],
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as WireTree;
    expect(body.titles.map((title) => [title.title, title.details])).toEqual([
      ['Bluey', 'none'],
      ['Coco', 'none'],
    ]);
  });
});

describe('POST /api/library-tree/clear-details — a body that isn’t a Pick', () => {
  it('refuses an id list that isn’t one, clearing nothing', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    const response = await clearBody(api, { movieIds: film.id, seriesIds: 7 });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'A pick names its movies and series',
    });
    expect(api.storage.getMovie(film.id)?.tmdbId).not.toBeNull();
    expect(held(api, 'coco-2017/poster.jpg')).toBe(true);
  });

  it('refuses an empty Pick, clearing nothing', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    const response = await clear(api, {});

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'A pick names a title' });
    expect(api.storage.getMovie(film.id)?.tmdbId).not.toBeNull();
  });
});

describe('the per-id clear-details routes — retired', () => {
  it('POST /api/movies/:id/clear-details is gone: 404, the film untouched', async () => {
    const api = freshApi();
    const film = matchedFilm(api);

    const response = await retiredClear(api, 'movies', film.id);

    expect(response.status).toBe(404);
    expect(api.storage.getMovie(film.id)?.tmdbId).toBe(354912);
    expect(held(api, 'coco-2017/poster.jpg')).toBe(true);
  });

  it('POST /api/series/:id/clear-details is gone: 404, the show untouched', async () => {
    const api = freshApi();
    const show = matchedShow(api);

    const response = await retiredClear(api, 'series', show.id);

    expect(response.status).toBe(404);
    expect(api.storage.getSeries(show.id)?.tmdbId).toBe(82728);
    expect(held(api, 'bluey/poster.jpg')).toBe(true);
  });
});
