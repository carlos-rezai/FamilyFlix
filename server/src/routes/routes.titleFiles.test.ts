// @vitest-environment node
//
// 85, Library tree, Phase 4 (issue #797): `GET /api/library-tree/movies/:id`
// and `/series/:id` → `TitleFiles`, what a Title folder opens onto in the
// **Library tree**, `media/titleFiles`' answer: a movie's videos and poster, a
// series' poster and its Season folders with their episode videos. `404` for an
// id that kind does not hold.
//
// Over a real listener, a real `:memory:` library, a sandboxed media root and
// a sandboxed Library folder, `routes.libraryTree`' harness.

import express from 'express';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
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

/** A file at a path under a root, its directories made. */
function place(root: string, relative: string): void {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, 'bytes');
}

/**
 * A fresh library behind a listening API, a managed media root and one listed
 * Library folder, `Movies/`, empty until a test fills it.
 */
function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-title-files-route-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;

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
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    storage,
    root,
    media,
    library,
    folderId,
  };
}

type Api = ReturnType<typeof freshApi>;

/** One files read: its status, and its body as JSON when it is some. */
async function read(api: Api, path: string) {
  const response = await fetch(`${api.baseUrl}/api/library-tree/${path}`);
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    // Not JSON: kept as text.
  }
  return { status: response.status, body };
}

describe('GET /api/library-tree/movies/:id', () => {
  it('answers a linked film’s video as it lies, then its poster', async () => {
    const api = freshApi();
    place(api.library, 'Heat (1995)/Heat.1995.mkv');
    const heat = api.storage.addMovie({
      title: 'Heat',
      videoPath: 'Heat (1995)/Heat.1995.mkv',
      videoFolderId: api.folderId,
      mediaFolder: 'heat-1995',
      posterPath: 'heat-1995/poster.jpg',
      backdropPath: 'heat-1995/backdrop.jpg',
    });
    api.storage.setSourceFolder(heat.id, api.folderId, 'Heat (1995)');

    expect(await read(api, `movies/${heat.id}`)).toEqual({
      status: 200,
      body: {
        files: [
          { name: 'Heat.1995.mkv', kind: 'video' },
          { name: 'poster.jpg', kind: 'image' },
        ],
        seasons: [],
      },
    });
  });

  it('answers 404 for an id the library does not hold as a movie', async () => {
    const api = freshApi();
    const bluey = api.storage.addSeries({
      title: 'Bluey',
      mediaFolder: 'bluey',
    });

    expect(await read(api, 'movies/no-such-id')).toEqual({
      status: 404,
      body: { error: expect.any(String) },
    });
    expect(await read(api, `movies/${bluey.id}`)).toEqual({
      status: 404,
      body: { error: expect.any(String) },
    });
  });
});

describe('GET /api/library-tree/series/:id', () => {
  it('answers its poster, then its Season folders with their episodes', async () => {
    const api = freshApi();
    place(api.library, 'Tidewater (2018)/S1/Tidewater.S01E01.mkv');
    const show = api.storage.addSeries(
      {
        title: 'Tidewater',
        mediaFolder: 'tidewater',
        posterPath: 'tidewater/poster.jpg',
      },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'Tidewater (2018)/S1/Tidewater.S01E01.mkv',
          videoFolderId: api.folderId,
        },
        {
          season: 2,
          number: 1,
          videoPath: 'tidewater/Season 02/Tidewater - S02E01.mkv',
        },
      ]
    );

    expect(await read(api, `series/${show.id}`)).toEqual({
      status: 200,
      body: {
        files: [{ name: 'poster.jpg', kind: 'image' }],
        seasons: [
          {
            number: 1,
            folder: 'S1',
            files: [{ name: 'Tidewater.S01E01.mkv', kind: 'video' }],
          },
          {
            number: 2,
            folder: 'Season 02',
            files: [{ name: 'Tidewater - S02E01.mkv', kind: 'video' }],
          },
        ],
      },
    });
  });

  it('answers 404 for an id the library does not hold as a series', async () => {
    const api = freshApi();
    const heat = api.storage.addMovie({
      title: 'Heat',
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
    });

    expect(await read(api, 'series/no-such-id')).toEqual({
      status: 404,
      body: { error: expect.any(String) },
    });
    expect(await read(api, `series/${heat.id}`)).toEqual({
      status: 404,
      body: { error: expect.any(String) },
    });
  });
});
