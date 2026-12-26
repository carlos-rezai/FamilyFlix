// @vitest-environment node
//
// 94, Library sync, Phase 4 (issue #914): the sync's routes.
//
// - `POST /api/sync { source: 'folders' }`: `201` with the first snapshot,
//   `400` with no folder listed or a source it doesn't know, `409` while a
//   sync, an old scan or an old import runs;
// - `GET /api/sync/current` and `GET /api/sync/last`: `200`, the run or `null`;
// - the old scan and the old import answer `409` during a sync, and so does
//   `POST /api/reset`, which erases nothing.
//
// - the presses on a run's Problems, under `/api/sync/problems/` (issue
//   #916): `dismiss` and `import-guessed` answer the run, the others `204`,
//   and an id that is not there is a `404`.
//
// A real listener over a real `:memory:` library, composed as `main.ts` does.

import express from 'express';
import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import type { TmdbClient } from '../enrichment/tmdbClient/tmdbClient';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia, type Media } from '../media/createMedia/createMedia';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSync } from '../sync/createSync/createSync';
import { fakeTmdb, TMDB_KEY } from '../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { heldCopy } from '../test-support/heldCopy/heldCopy';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { libraryFixture } from '../test-support/libraryFixture/libraryFixture';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import type { Relocate } from '../import-export/createRelocate/createRelocate';
import type { CurrentSync, ImportRun } from '@/types';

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

interface Api {
  baseUrl: string;
  storage: LibraryStorage;
  /** The film fixture's folder, not listed yet, and the sheet beside it. */
  films: string;
  sheet: string;
}

function freshApi(
  seam: (real: Media) => Media = (real) => real,
  relocateOver: (storage: LibraryStorage) => Relocate = idleRelocate,
  syncClient: TmdbClient = offlineTmdb()
): Api {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  const sandbox = sandboxRoot('familyflix-sync-api-');
  const mediaPath = join(sandbox, 'media');
  mkdirSync(mediaPath);
  const { root, sheet } = libraryFixture(sandbox);

  const media = createMedia(mediaPath, unfittedArt());
  // A reset takes an uploaded component back, which the fixed slot refuses.
  const slot = { ...fixedSlot(null), remove: () => ({ ok: true }) as const };
  const playback = createPlayback(mediaPath, slot, () => null);
  const layoutFill = idleLayoutFill();
  const importer = createImporter({
    storage,
    media: seam(media),
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill,
    frameFill: idleFrameFill(),
  });

  // Two of them: the routes' own, for a Fetch details, and the sync's.
  const enrichmentOf = (client: TmdbClient) =>
    createEnrichment({
      storage,
      client,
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
      enrichmentOf(offlineTmdb()),
      layoutFill,
      idleFrameFill(),
      relocateOver(storage),
      idleClipSweep(),
      createSync({ storage, importer, enrichment: enrichmentOf(syncClient) })
    )
  );
  const server = app.listen(0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, storage, films: root, sheet };
}

const post = (api: Api, path: string, body: unknown = {}) =>
  fetch(`${api.baseUrl}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

async function read<T>(api: Api, path: string): Promise<T> {
  const response = await fetch(`${api.baseUrl}/api${path}`);
  expect(response.status).toBe(200);
  return (await response.json()) as T;
}

const startSync = (api: Api) => post(api, '/sync', { source: 'folders' });
const startScan = (api: Api) =>
  post(api, '/library-folders/scan', {
    enrich: false,
    mode: 'link',
    scope: 'all',
  });
const startImport = (api: Api) =>
  post(api, '/import', { sheetPath: api.sheet, enrich: false, mode: 'link' });

async function until(ended: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await ended())) {
    if (Date.now() > deadline) {
      throw new Error('the run never ended');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const untilSynced = (api: Api) =>
  until(
    async () =>
      (await read<CurrentSync | null>(api, '/sync/current'))?.phase ===
      'finished'
  );
const untilReview = (api: Api) =>
  until(
    async () =>
      (await read<ImportRun>(api, '/import/current')).phase === 'review'
  );

/** A refusal: its status, and a sentence to draw. */
async function expectRefused(
  response: Response,
  status: number
): Promise<void> {
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({
    error: expect.stringMatching(/^\S.*\.$/),
  });
}

describe('POST /api/sync', () => {
  it('answers 201 with the first snapshot, and the run goes on by itself', async () => {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);

    const response = await startSync(api);

    expect(response.status).toBe(201);
    const first = (await response.json()) as CurrentSync;
    expect(first).toMatchObject({
      source: 'folders',
      phase: 'first',
      total: null,
    });
    await untilSynced(api);
    const current = await read<CurrentSync>(api, '/sync/current');
    expect(current).toMatchObject({ id: first.id, added: 2, done: 2 });
    expect(await read(api, '/sync/last')).toEqual(current);
  });

  it('answers 400 with a sentence when no folder is listed', async () => {
    const api = freshApi();

    await expectRefused(await startSync(api), 400);

    expect(await read(api, '/sync/current')).toBeNull();
  });

  it.each([{}, { source: 'elsewhere' }])(
    'answers 400 for a body it cannot read: %j',
    async (body) => {
      const api = freshApi();
      api.storage.addLibraryFolder(api.films);

      expect((await post(api, '/sync', body)).status).toBe(400);
      expect(await read(api, '/sync/current')).toBeNull();
    }
  );
});

describe('POST /api/sync: a drive that came back under another letter', () => {
  it('is looked for first, so the run reads its folder where it is now', async () => {
    const films: string[] = [];
    const api = freshApi(undefined, (storage) => ({
      lookForMoved: async () => {
        const [folder] = storage.libraryFolders();
        storage.relocateLibraryFolder(folder.id, films[0]);
      },
    }));
    films.push(api.films);
    api.storage.addLibraryFolder(`${api.films}-before`);

    await startSync(api);
    await untilSynced(api);

    expect(await read(api, '/sync/current')).toMatchObject({
      added: 2,
      unreachable: [],
    });
  });

  it('is not looked for while a run is live', async () => {
    const hold = heldCopy('poster.png');
    let looks = 0;
    const api = freshApi(hold.seam, () => ({
      lookForMoved: async () => {
        looks += 1;
      },
    }));
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    expect((await startSync(api)).status).toBe(409);

    expect(looks).toBe(1);
    hold.release();
    await untilSynced(api);
  });
});

describe('GET /api/sync/current and /api/sync/last', () => {
  it('answer null when nothing has run', async () => {
    const api = freshApi();

    expect(await read(api, '/sync/current')).toBeNull();
    expect(await read(api, '/sync/last')).toBeNull();
  });
});

describe('one run at a time, whichever way it was started', () => {
  it.each([
    ['a sync', startSync],
    ['an old scan', startScan],
    ['an old import', startImport],
  ])('refuses %s during a sync with 409', async (_name, start) => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    expect((await startSync(api)).status).toBe(201);
    await hold.reached;

    await expectRefused(await start(api), 409);

    hold.release();
    await untilSynced(api);
    expect(await read(api, '/sync/current')).toMatchObject({ added: 2 });
  });

  it.each([
    ['an old scan', startScan],
    ['an old import', startImport],
  ])('refuses a sync during %s with 409', async (_name, start) => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    expect((await start(api)).status).toBe(201);
    await hold.reached;

    await expectRefused(await startSync(api), 409);

    expect(await read(api, '/sync/current')).toBeNull();
    hold.release();
    await untilReview(api);
  });
});

describe('the busy sentence names the run that is live', () => {
  const STARTS = [startSync, startScan, startImport];

  it.each([
    ['A sync is already running.', startSync],
    ['A folder scan is already running.', startScan],
    ['An import is already running.', startImport],
  ])('%s', async (error, live) => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await live(api);
    await hold.reached;

    for (const start of STARTS) {
      expect(await (await start(api)).json()).toMatchObject({ error });
    }

    hold.release();
    await untilReview(api);
  });
});

describe('POST /api/import/current/cancel during a sync', () => {
  it('ends the sync too, so another can start', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    const cancelled = post(api, '/import/current/cancel');
    hold.release();
    expect((await cancelled).status).toBe(204);

    expect(await read(api, '/sync/current')).toBeNull();
    expect(await read(api, '/sync/last')).toBeNull();
    expect((await startSync(api)).status).toBe(201);
    await untilSynced(api);
  });
});

describe('POST /api/reset during a sync', () => {
  it('answers 409 and erases nothing, and is taken once the sync ends', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    const refused = await post(api, '/reset');

    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({
      error: 'A sync is running. Stop it before erasing everything.',
    });
    expect(api.storage.libraryFolders()).toHaveLength(1);
    hold.release();
    await untilSynced(api);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);
    expect((await post(api, '/reset')).status).toBe(204);
    // What the sync was about is erased, so it is forgotten.
    expect(await read(api, '/sync/current')).toBeNull();
    expect(await read(api, '/sync/last')).toBeNull();
  });
});

describe('while a sync fetches details, its walk through', () => {
  it('refuses every other start and a reset, as during the walk', async () => {
    const tmdb = fakeTmdb();
    const api = freshApi(undefined, undefined, tmdb);
    api.storage.setTmdbKey(TMDB_KEY);
    api.storage.addLibraryFolder(api.films);
    const held = tmdb.hold('searchMovie');
    await startSync(api);
    await held.reached;
    expect(await read(api, '/sync/current')).toMatchObject({ phase: 'second' });

    for (const start of [startSync, startScan, startImport]) {
      const refused = await start(api);
      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({
        error: 'A sync is already running.',
      });
    }
    expect((await post(api, '/reset')).status).toBe(409);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);

    held.release();
    await untilSynced(api);
    expect((await post(api, '/reset')).status).toBe(204);
  });
});

describe('the presses under /api/sync/problems', () => {
  /** A finished sync whose one Problem is _Amelie_, its video gone. */
  async function apiInReview() {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await untilSynced(api);
    rmSync(join(api.films, 'Amelie (2001)'), { recursive: true });
    const { id: before } = await read<CurrentSync>(api, '/sync/current');
    await startSync(api);
    await until(async () => {
      const run = await read<CurrentSync | null>(api, '/sync/current');
      return run?.id !== before && run?.phase === 'finished';
    });
    const { problems } = await read<CurrentSync>(api, '/sync/current');
    expect(problems).toHaveLength(1);
    return { api, id: problems[0].id };
  }

  it('dismiss answers the run without the Problems it named, passing over one not there', async () => {
    const { api, id } = await apiInReview();

    const response = await post(api, '/sync/problems/dismiss', {
      ids: ['gone', id],
    });

    expect(response.status).toBe(200);
    const run = await response.json();
    expect(run).toMatchObject({ raised: 1, problems: [] });
    expect(await read(api, '/sync/current')).toEqual(run);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);
  });

  it('take-out answers 204, the film out and the Problem settled', async () => {
    const { api, id } = await apiInReview();

    expect((await post(api, `/sync/problems/${id}/take-out`)).status).toBe(204);

    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(1);
    expect(await read(api, '/sync/last')).toMatchObject({ problems: [] });
  });

  it.each([
    ['take-out', {}],
    ['apply', { choices: { year: 'sheet' } }],
    ['pick', { folder: 'E:\\Movies\\Heat' }],
    ['import', {}],
  ])(
    '%s answers 404 with a sentence for one not there',
    async (press, body) => {
      const { api } = await apiInReview();

      const response = await post(api, `/sync/problems/gone/${press}`, body);

      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        error: expect.any(String),
      });
    }
  );

  it('import-guessed answers the run, passing over what is no guess', async () => {
    const { api, id } = await apiInReview();

    const response = await post(api, '/sync/problems/import-guessed', {
      ids: [id],
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ problems: [{ id }] });
  });

  it.each(['dismiss', 'import-guessed'])(
    '%s answers 400 for a body with no ids, and 404 with no run',
    async (press) => {
      const api = freshApi();

      await expectRefused(await post(api, `/sync/problems/${press}`), 400);
      const response = await post(api, `/sync/problems/${press}`, {
        ids: ['gone'],
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        error: expect.any(String),
      });
    }
  );
});
