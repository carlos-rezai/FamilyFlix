// @vitest-environment node
//
// 85, Library tree, Phase 1 (issue #794): `GET /api/library-tree` →
// `LibraryTree`, the **Library tree**'s one read: the roots (each listed
// **Library folder** in the order added with its reach and `scanned`, then
// _Added in FamilyFlix_ when it holds a title) and every **Library title** A to
// Z, grown. It replaces `GET /api/library-titles`, which is gone.
//
// Over a real listener, a real `:memory:` library, a sandboxed media root and
// a sandboxed Library folder, `routes.libraryTitles`' harness.

import express from 'express';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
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

  const root = sandboxRoot('familyflix-library-tree-route-');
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

interface WireFolder {
  id: string | null;
  path: string;
  reachable: boolean;
  scanned: boolean;
}

interface WireTitle {
  kind: string;
  id: string;
  title: string;
  libraryFolderId: string | null;
  folderName: string;
  genres: string[];
  rating: number | null;
  tmdbScore: number | null;
}

async function readTree(
  api: Api
): Promise<{ folders: WireFolder[]; titles: WireTitle[] }> {
  const response = await fetch(`${api.baseUrl}/api/library-tree`);
  expect(response.status).toBe(200);
  return (await response.json()) as {
    folders: WireFolder[];
    titles: WireTitle[];
  };
}

describe('GET /api/library-tree', () => {
  it('answers the listed folder alone on a library with no titles', async () => {
    const api = freshApi();

    const tree = await readTree(api);

    expect(tree).toEqual({
      folders: [
        {
          id: api.folderId,
          path: api.library,
          reachable: true,
          scanned: false,
        },
      ],
      titles: [],
    });
  });

  it('answers the roots, then every title A to Z, each grown', async () => {
    const api = freshApi();
    place(api.library, 'Heat (1995)/Heat.mkv');
    const heat = api.storage.addMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: api.folderId,
      mediaFolder: 'heat-managed',
      genres: ['Crime', 'Drama'],
      rating: 8,
    });
    api.storage.setSourceFolder(heat.id, api.folderId, 'Heat (1995)');
    const bluey = api.storage.addSeries({
      title: 'Bluey',
      mediaFolder: 'bluey-2018',
      tmdbScore: 8.9,
    });

    const tree = await readTree(api);

    expect(tree.folders.map((folder) => [folder.id, folder.path])).toEqual([
      [api.folderId, api.library],
      [null, api.media],
    ]);
    expect(tree.titles).toEqual([
      expect.objectContaining({
        kind: 'series',
        id: bluey.id,
        title: 'Bluey',
        libraryFolderId: null,
        folderName: 'bluey-2018',
        genres: [],
        rating: null,
        tmdbScore: 8.9,
      }),
      expect.objectContaining({
        kind: 'movie',
        id: heat.id,
        title: 'Heat',
        libraryFolderId: api.folderId,
        folderName: 'Heat (1995)',
        genres: ['Crime', 'Drama'],
        rating: 8,
        tmdbScore: null,
      }),
    ]);
  });

  it('reads reach on every call: unplugged, then plugged back in', async () => {
    const api = freshApi();
    const unplugged = join(api.root, 'Unplugged');

    renameSync(api.library, unplugged);
    const away = await readTree(api);
    renameSync(unplugged, api.library);
    const back = await readTree(api);

    expect(away.folders[0]?.reachable).toBe(false);
    expect(back.folders[0]?.reachable).toBe(true);
  });
});

describe('GET /api/library-titles — retired', () => {
  it('is gone: 404', async () => {
    const api = freshApi();

    const response = await fetch(`${api.baseUrl}/api/library-titles`);

    expect(response.status).toBe(404);
  });
});
