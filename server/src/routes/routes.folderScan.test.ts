// @vitest-environment node
//
// 30 — Library folders, Phase 2: "the Folder scan" (issue #269).
//
// `POST /api/library-folders/scan { enrich }` starts a **Folder scan** over
// every listed **Library folder**:
//
// - `201 ImportRun` — the run's first snapshot, `source: 'folders'`, the
//   `enrich` flag carried as a sheet import's is;
// - `400` with no folders listed;
// - `409` while a **Current run** is scanning or importing; a run in review
//   is let go, as _Finish_ would have.
//
// A real listener, a real `fetch`, real directories on disk, over a real
// `:memory:` library, composed the way `main.ts` is.

import express from 'express';
import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia, type Media } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { heldCopy } from '../test-support/heldCopy/heldCopy';
import { libraryFixture } from '../test-support/libraryFixture/libraryFixture';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import type { ImportRun } from '@/types';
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

interface Api {
  baseUrl: string;
  /** A sandbox the test makes the family's folders in. */
  disk: string;
}

function freshApi({
  media: mediaSeam = (real) => real,
}: { media?: (real: Media) => Media } = {}): Api {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const sandbox = sandboxRoot('familyflix-folder-scan-api-');
  const media = join(sandbox, 'media');
  mkdirSync(media);
  const disk = join(sandbox, 'disk');
  mkdirSync(disk);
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
        media: mediaSeam(mediaDomain),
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
  return { baseUrl: `http://127.0.0.1:${port}`, disk };
}

/** A directory under the sandbox's disk, made and listed. */
async function listFolder(api: Api, name: string): Promise<string> {
  const path = join(api.disk, name);
  mkdirSync(path, { recursive: true });
  return listPath(api, path);
}

/** A directory already on disk, listed. */
async function listPath(api: Api, path: string): Promise<string> {
  const response = await fetch(`${api.baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  expect(response.status).toBe(201);
  return path;
}

const scan = (
  api: Api,
  body: unknown = { enrich: false, mode: 'link', scope: 'all' }
) =>
  fetch(`${api.baseUrl}/api/library-folders/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Wait for the Current run to reach review, so nothing is closed under it. */
async function untilReview(api: Api): Promise<void> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const response = await fetch(`${api.baseUrl}/api/import/current`);
    if (response.status === 200) {
      const run = (await response.json()) as ImportRun;
      if (run.phase === 'review') {
        return;
      }
    }
    if (Date.now() > deadline) {
      throw new Error('the run never reached review');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('POST /api/library-folders/scan', () => {
  it('answers 201 with the run’s first snapshot, its source folders', async () => {
    const api = freshApi();
    await listFolder(api, 'Movies');

    const response = await scan(api);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      id: expect.any(String),
      source: 'folders',
      enrich: false,
    });
    await untilReview(api);
  });

  it('carries enrich on the run', async () => {
    const api = freshApi();
    await listFolder(api, 'Movies');

    const response = await scan(api, {
      enrich: true,
      mode: 'link',
      scope: 'all',
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ enrich: true });
    await untilReview(api);
  });

  it('answers 400 with a sentence when no folder is listed', async () => {
    const api = freshApi();

    const response = await scan(api);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/^\S.*\.$/),
    });
    expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(404);
  });

  it('answers 409 while a run is still importing', async () => {
    const hold = heldCopy('Amelie.mp4');
    const api = freshApi({ media: hold.seam });
    const { root } = libraryFixture(api.disk);
    await listPath(api, root);
    // Copy, so the run holds on the video's copy-in (#343).
    const first = await scan(api, {
      enrich: false,
      mode: 'copy',
      scope: 'all',
    });
    expect(first.status).toBe(201);
    await hold.reached;

    const second = await scan(api);

    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ error: expect.any(String) });
    hold.release();
    await untilReview(api);
  });

  it('answers 201 over a run in review, letting it go', async () => {
    const api = freshApi();
    await listFolder(api, 'Movies');
    const first = (await (await scan(api)).json()) as ImportRun;
    await untilReview(api);

    const second = await scan(api);

    expect(second.status).toBe(201);
    expect(((await second.json()) as ImportRun).id).not.toBe(first.id);
    await untilReview(api);
  });
});

// 41 — Link or copy, Slice 3: "a linked film plays" (issue #343).
//
// The scan's body is `{ enrich, mode }`, read by `importBody`: `mode` is one
// of `link` and `copy`, carried on the run as `ImportRun.mode`, and a missing
// or unknown one is a `400` with a sentence — no run is started.
describe('POST /api/library-folders/scan — the Import mode', () => {
  it.each(['link', 'copy'] as const)(
    'carries mode %s on the run',
    async (mode) => {
      const api = freshApi();
      await listFolder(api, 'Movies');

      const response = await scan(api, { enrich: false, mode, scope: 'all' });

      const run: unknown = await response.json();
      await untilReview(api);
      expect(response.status).toBe(201);
      expect(run).toMatchObject({ mode });
    }
  );

  it.each([
    ['a missing mode', { enrich: false, scope: 'all' }],
    ['an unknown mode', { enrich: false, mode: 'move', scope: 'all' }],
  ])(
    'answers 400 with a sentence for %s, starting nothing',
    async (_name, body) => {
      const api = freshApi();
      await listFolder(api, 'Movies');

      const response = await scan(api, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        error: expect.stringMatching(/^[A-Z][^\n]*\.$/),
      });
      expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(
        404
      );
    }
  );
});

// 54, Scan new folders, Phase 4 (issue #495): the **Scan scope**. The body is
// `{ enrich, mode, scope }`. `scope: 'all'` walks every listed folder, as the
// scan always has; `scope: 'new'` walks only the **New folders**, one
// `Scanning   <path>` line each, and with none is a `400` _No new folders to
// scan._ starting nothing. A missing or unknown scope is a `400` _Scope must
// be new or all._, starting nothing.
describe('POST /api/library-folders/scan: the Scan scope', () => {
  /** The paths the run's log says it walked, in order. */
  async function walked(api: Api): Promise<string[]> {
    const run = (await (
      await fetch(`${api.baseUrl}/api/import/current`)
    ).json()) as ImportRun;
    return run.log
      .filter((line) => line.text.startsWith('Scanning'))
      .map((line) => line.text.replace(/^Scanning\s+/, ''));
  }

  /** Two folders scanned by a run over every folder, then a third, new. */
  async function twoScannedOneNew(api: Api) {
    await listFolder(api, 'Films');
    await listFolder(api, 'Shows');
    expect((await scan(api)).status).toBe(201);
    await untilReview(api);
    return { cartoons: await listFolder(api, 'Cartoons') };
  }

  it('walks only the New folders for scope new', async () => {
    const api = freshApi();
    const { cartoons } = await twoScannedOneNew(api);

    const response = await scan(api, {
      enrich: false,
      mode: 'link',
      scope: 'new',
    });

    expect(response.status).toBe(201);
    await untilReview(api);
    expect(await walked(api)).toEqual([cartoons]);
  });

  it('answers 400 No new folders to scan. with none new, starting nothing', async () => {
    const api = freshApi();
    await listFolder(api, 'Films');
    const first = (await (await scan(api)).json()) as ImportRun;
    await untilReview(api);

    const response = await scan(api, {
      enrich: false,
      mode: 'link',
      scope: 'new',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'No new folders to scan.',
    });
    const current = (await (
      await fetch(`${api.baseUrl}/api/import/current`)
    ).json()) as ImportRun;
    expect(current.id).toBe(first.id);
  });

  it.each([
    ['a missing scope', { enrich: false, mode: 'link' }],
    ['an unknown scope', { enrich: false, mode: 'link', scope: 'added' }],
  ])(
    'answers 400 Scope must be new or all. for %s, starting nothing',
    async (_name, body) => {
      const api = freshApi();
      await listFolder(api, 'Movies');

      const response = await scan(api, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: 'Scope must be new or all.',
      });
      expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(
        404
      );
    }
  );
});
