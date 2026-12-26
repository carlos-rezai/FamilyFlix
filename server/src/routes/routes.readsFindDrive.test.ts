// @vitest-environment node
//
// 90, Drive handover, Phase 7 (issue #871): the lists and the runs find it too.
//
// The **Library folders** list, the **Library tree**, and the start of a sheet
// import and of a **Folder scan** each make the look first when a listed folder
// is **Unreachable**, so each reads the folder where its drive is now. Still
// out of reach, it is said to be so and skipped as ever; with every folder
// reachable no look is made; and a refused start is refused as before.
//
// `routes.playFindsDrive`'s harness, the look's candidate path injected: no
// test can change a drive letter.

import express from 'express';
import { cpSync, mkdirSync, renameSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { createRelocate } from '../import-export/createRelocate/createRelocate';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia, type Media } from '../media/createMedia/createMedia';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { heldCopy } from '../test-support/heldCopy/heldCopy';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { createSync } from '../sync/createSync/createSync';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import { libraryFixture } from '../test-support/libraryFixture/libraryFixture';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import type { ImportRun } from '@/types';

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

/** The fixture film the library already holds, linked: the look's proof. */
const LINKED_FILM = 'Die Hard (1988)/Die.Hard.1988.1080p.mp4';

/**
 * A fresh library behind a listening API, listing one folder, `D/root`, with
 * Die Hard linked in it. Nothing is on either drive until `plugIn`. The look is
 * the real one, a `D` folder's one candidate the same path on `E`, and
 * `looks()` counts the times it asks where a folder may be now.
 */
function freshApi({
  media: mediaSeam = (real) => real,
}: { media?: (real: Media) => Media } = {}) {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const disk = sandboxRoot('familyflix-reads-look-api-');
  const mediaPath = join(disk, 'media');
  mkdirSync(mediaPath);
  // The sheet lies apart from both drives, so a run can always read it.
  const { sheet } = libraryFixture(join(disk, 'desk'), 'library.csv');
  const library = join(disk, 'D', 'root');
  const moved = join(disk, 'E', 'root');
  const folderId = storage.addLibraryFolder(library).id;
  storage.addMovie({
    title: 'Die Hard',
    year: 1988,
    videoPath: LINKED_FILM,
    videoFolderId: folderId,
    mediaFolder: 'die-hard-1988',
  });

  const media = createMedia(mediaPath, unfittedArt());
  const playback = createPlayback(
    mediaPath,
    fixedSlot(null),
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );
  const layoutFill = createLayoutFill({
    storage,
    media,
    librarySheet: idleLibrarySheet(),
  });

  let looks = 0;
  const relocate = createRelocate({
    storage,
    mediaPath,
    candidatePaths: (path) => {
      looks += 1;
      const onD = join(disk, 'D');
      return path.startsWith(onD)
        ? [join(disk, 'E', path.slice(onD.length))]
        : [];
    },
  });

  const importer = createImporter({
    storage,
    media: mediaSeam(media),
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  const enrichment = createEnrichment({
    storage,
    client: offlineTmdb(),
    media,
    playback,
    layoutFill,
  });

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      mediaPath,
      playback,
      media,
      importer,
      enrichment,
      layoutFill,
      idleFrameFill(),
      relocate,
      idleClipSweep(),
      createSync({ storage, importer, enrichment })
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return {
    storage,
    baseUrl: `http://127.0.0.1:${port}`,
    disk,
    sheet,
    library,
    moved,
    folderId,
    looks: () => looks,
  };
}

type Api = ReturnType<typeof freshApi>;

/** The family's drive, both fixture films on it, under a letter. */
function plugIn(api: Api, letter: 'D' | 'E'): void {
  libraryFixture(join(api.disk, letter));
}

const post = (api: Api, path: string, body: unknown): Promise<Response> =>
  fetch(`${api.baseUrl}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

interface WireFolder {
  id: string | null;
  path: string;
  reachable: boolean;
}

/** The maintainer's folders as a list answers them, its Managed root aside. */
async function readFolders(
  api: Api,
  list: 'list' | 'tree'
): Promise<WireFolder[]> {
  const response = await fetch(
    `${api.baseUrl}/api/${list === 'list' ? 'library-folders' : 'library-tree'}`
  );
  expect(response.status).toBe(200);
  const body: unknown = await response.json();
  const folders =
    list === 'list'
      ? (body as WireFolder[])
      : (body as { folders: WireFolder[] }).folders;
  return folders
    .filter(({ id }) => id !== null)
    .map(({ id, path, reachable }) => ({ id, path, reachable }));
}

describe.each([
  ['Library folders list', 'list'],
  ['Library tree', 'tree'],
] as const)('the %s', (_name, list) => {
  it('answers the new path, reachable, on the first read after the drive is back', async () => {
    const api = freshApi();
    expect(await readFolders(api, list)).toEqual([
      { id: api.folderId, path: api.library, reachable: false },
    ]);
    plugIn(api, 'E');

    expect(await readFolders(api, list)).toEqual([
      { id: api.folderId, path: api.moved, reachable: true },
    ]);
  });

  it('still says a drive not plugged in is out of reach, after one look', async () => {
    const api = freshApi();

    expect(await readFolders(api, list)).toEqual([
      { id: api.folderId, path: api.library, reachable: false },
    ]);
    expect(api.looks()).toBe(1);
  });

  it('makes no look with every folder reachable', async () => {
    const api = freshApi();
    plugIn(api, 'D');

    expect(await readFolders(api, list)).toEqual([
      { id: api.folderId, path: api.library, reachable: true },
    ]);
    expect(api.looks()).toBe(0);
  });
});

type Start = (api: Api, mode?: 'link' | 'copy') => Promise<Response>;

const scanOf =
  (scope: 'new' | 'all'): Start =>
  (api, mode = 'link') =>
    post(api, '/library-folders/scan', { enrich: false, mode, scope });

const sheetImport: Start = (api, mode = 'link') =>
  post(api, '/import', { sheetPath: api.sheet, enrich: false, mode });

/** The Current run once it reaches review. */
async function untilReview(api: Api): Promise<ImportRun> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const response = await fetch(`${api.baseUrl}/api/import/current`);
    if (response.status === 200) {
      const run = (await response.json()) as ImportRun;
      if (run.phase === 'review') {
        return run;
      }
    }
    if (Date.now() > deadline) {
      throw new Error('the run never reached review');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** The run's lines about its folders: each walked, and each skipped. */
const folderLines = (run: ImportRun): string[] =>
  run.log
    .map(({ text }) => text)
    .filter((text) => /^(Scanning|⚠ Can't reach) /.test(text));

const filmCount = (api: Api): number =>
  api.storage.listMovies({ sort: 'a-z' }).length;

describe.each([
  ['a Folder scan of all folders', scanOf('all')],
  ['a Folder scan of new folders', scanOf('new')],
  ['a sheet import', sheetImport],
] as const)('%s', (_name, start) => {
  it('walks a folder its own look found, under its new path', async () => {
    const api = freshApi();
    plugIn(api, 'E');

    expect((await start(api)).status).toBe(201);
    const run = await untilReview(api);

    expect(folderLines(run)).toEqual([`Scanning   ${api.moved}`]);
    // Die Hard was held; Amelie came in from the folder's new place.
    expect(filmCount(api)).toBe(2);
    expect(
      api.storage.libraryFolders().map(({ id, path }) => ({ id, path }))
    ).toEqual([{ id: api.folderId, path: api.moved }]);
  });

  it('skips a drive not plugged in as today, after one look', async () => {
    const api = freshApi();

    expect((await start(api)).status).toBe(201);
    const run = await untilReview(api);

    expect(folderLines(run)).toContain(`⚠ Can't reach ${api.library}, skipped`);
    expect(filmCount(api)).toBe(1);
    expect(api.looks()).toBe(1);
  });

  it('makes no look with every folder reachable', async () => {
    const api = freshApi();
    plugIn(api, 'D');

    expect((await start(api)).status).toBe(201);
    const run = await untilReview(api);

    expect(folderLines(run)).toEqual([`Scanning   ${api.library}`]);
    expect(filmCount(api)).toBe(2);
    expect(api.looks()).toBe(0);
  });

  it('is refused with a 409 while a run is importing, a folder out of reach', async () => {
    const hold = heldCopy('Amelie.mp4');
    const api = freshApi({ media: hold.seam });
    plugIn(api, 'D');
    expect((await start(api, 'copy')).status).toBe(201);
    await hold.reached;
    api.storage.addLibraryFolder(join(api.disk, 'F', 'Shows'));

    const refused = await start(api);

    hold.release();
    await untilReview(api);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: expect.any(String) });
  });
});

describe('a Library sync', () => {
  it('skips a drive not plugged in, after one look', async () => {
    const api = freshApi();

    const run = await syncToEnd(api.baseUrl);

    expect(run).toMatchObject({ added: 0, unreachable: [api.library] });
    expect(filmCount(api)).toBe(1);
    expect(api.looks()).toBe(1);
  });

  it('makes no look with every folder reachable', async () => {
    const api = freshApi();
    plugIn(api, 'D');

    const run = await syncToEnd(api.baseUrl);

    expect(run).toMatchObject({ added: 1, unreachable: [] });
    expect(filmCount(api)).toBe(2);
    expect(api.looks()).toBe(0);
  });
});

describe('a start refused with a folder out of reach', () => {
  it('is the scan’s 400 with no new folder, even one the look would find', async () => {
    const api = freshApi();
    api.storage.markScanned([api.folderId], '2026-12-24T12:00:00.000Z');
    plugIn(api, 'E');

    const response = await scanOf('new')(api);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'No new folders to scan.' });
    expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(404);
  });

  it('is the import’s 400 on the sheet field for a sheet that is not there', async () => {
    const api = freshApi();
    plugIn(api, 'E');

    const response = await post(api, '/import', {
      sheetPath: join(api.disk, 'missing.csv'),
      enrich: false,
      mode: 'link',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'That spreadsheet could not be found.',
      field: 'sheet',
    });
    expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(404);
  });
});

describe('a Library tree read while a run is copying', () => {
  it('Relocates another folder the run has walked, and the run ends as ever', async () => {
    const hold = heldCopy('Amelie.mp4');
    const api = freshApi({ media: hold.seam });
    plugIn(api, 'D');
    const more = join(api.disk, 'D', 'more');
    const moreMoved = join(api.disk, 'E', 'more');
    const film = 'Heat (1995)/heat.mp4';
    mkdirSync(dirname(join(more, film)), { recursive: true });
    cpSync(join(api.library, LINKED_FILM), join(more, film));
    const moreId = api.storage.addLibraryFolder(more).id;
    const heatId = api.storage.addMovie({
      title: 'Heat',
      year: 1995,
      videoPath: film,
      videoFolderId: moreId,
      mediaFolder: 'heat-1995',
    }).id;
    api.storage.markScanned([moreId], '2026-12-24T12:00:00.000Z');

    expect((await sheetImport(api, 'copy')).status).toBe(201);
    await hold.reached;
    mkdirSync(join(api.disk, 'E'));
    renameSync(more, moreMoved);
    const folders = await readFolders(api, 'tree');
    hold.release();
    const run = await untilReview(api);

    expect(folders).toEqual([
      { id: api.folderId, path: api.library, reachable: true },
      { id: moreId, path: moreMoved, reachable: true },
    ]);
    expect(folderLines(run)).toEqual([
      `Scanning   ${api.library}`,
      `Scanning   ${more}`,
    ]);
    expect(run.problems).toEqual([]);
    expect(api.storage.libraryFolders()[1]).toMatchObject({
      id: moreId,
      path: moreMoved,
      scannedAt: expect.any(String),
    });
    expect(api.storage.getMovie(heatId)).toMatchObject({
      videoPath: film,
      videoFolderId: moreId,
    });
    // Die Hard and Heat were held; Amelie came in from the first folder.
    expect(filmCount(api)).toBe(3);
  });
});
