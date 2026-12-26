// @vitest-environment node
//
// 23 — Enrichment, Phase 9: "from the import" (issue #212).
//
// `POST /api/import` accepts `enrich`, and the **Current run** carries it as
// `ImportRun.enrich` on every snapshot — the `201`, each `GET current`, and
// the snapshot in review — so a screen that re-attaches to the run still knows
// whether _Finish_ hands off to an Enrichment run. The box is a hand-off, not
// a sync: the import itself makes no TMDB request and starts no enrichment.
//
// The seam is `routes.import.test.ts`'s: a real listener and `fetch` over a
// real `:memory:` library, managed media directory and fixture root, with
// the `enrichment/` domain composed over a TMDB client that counts every
// question it is asked.

import express from 'express';
import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import type { TmdbClient } from '../enrichment/tmdbClient/tmdbClient';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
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

/** Every question of an offline client, wrapped so each one is counted. */
function countingTmdb(): { client: TmdbClient; asked: () => number } {
  const { origin, ...questions } = offlineTmdb();
  const spies = Object.fromEntries(
    Object.entries(questions).map(([name, member]) => [name, vi.fn(member)])
  );
  return {
    client: { origin, ...spies } as unknown as TmdbClient,
    asked: () =>
      Object.values(spies)
        .map((spy) => spy.mock.calls.length)
        .reduce((sum, n) => sum + n, 0),
  };
}

function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const dir = sandboxRoot('familyflix-import-enrich-api-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const { root, sheet } = libraryFixture(dir);
  storage.addLibraryFolder(root);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), () => null);
  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  const tmdb = countingTmdb();

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      importer,
      createEnrichment({
        storage,
        client: tmdb.client,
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
  return { baseUrl: `http://127.0.0.1:${port}`, root, sheet, tmdb };
}

/** A start's body, posted in Copy unless it names a mode of its own (#344). */
function postImport(baseUrl: string, body: object): Promise<Response> {
  return fetch(`${baseUrl}/api/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'copy', ...body }),
  });
}

async function getCurrent(baseUrl: string): Promise<ImportRun | null> {
  const response = await fetch(`${baseUrl}/api/import/current`);
  return response.status === 200
    ? ((await response.json()) as ImportRun)
    : null;
}

async function untilReview(baseUrl: string): Promise<ImportRun> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const run = await getCurrent(baseUrl);
    if (run !== null && run.phase === 'review') {
      return run;
    }
    if (Date.now() > deadline) {
      throw new Error(`the run never reached review: ${JSON.stringify(run)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('POST /api/import — enrich travels on the run', () => {
  it('answers the 201 snapshot with enrich: true when it was asked for', async () => {
    const { baseUrl, sheet } = freshApi();

    const response = await postImport(baseUrl, {
      sheetPath: sheet,
      enrich: true,
    });

    expect(response.status).toBe(201);
    expect(((await response.json()) as ImportRun).enrich).toBe(true);
    // Otherwise the run outlives the test and imports into a closed database.
    await untilReview(baseUrl);
  });

  it('carries enrich: true on every read of the current run, through to review', async () => {
    const { baseUrl, sheet } = freshApi();
    await postImport(baseUrl, {
      sheetPath: sheet,
      enrich: true,
    });

    // A screen arriving now — the re-attach — reads the same flag.
    expect((await getCurrent(baseUrl))?.enrich).toBe(true);
    expect((await untilReview(baseUrl)).enrich).toBe(true);
  });

  it('answers enrich: false when it was not asked for', async () => {
    const { baseUrl, sheet } = freshApi();

    const response = await postImport(baseUrl, {
      sheetPath: sheet,
    });

    expect(((await response.json()) as ImportRun).enrich).toBe(false);
    expect((await untilReview(baseUrl)).enrich).toBe(false);
  });

  it('answers enrich: false when it was sent false', async () => {
    const { baseUrl, sheet } = freshApi();

    const response = await postImport(baseUrl, {
      sheetPath: sheet,
      enrich: false,
    });

    expect(((await response.json()) as ImportRun).enrich).toBe(false);
    // Otherwise the run outlives the test and imports into a closed database.
    await untilReview(baseUrl);
  });
});

describe('POST /api/import — the import itself goes nowhere near TMDB', () => {
  it('asks the TMDB client nothing and starts no enrichment, run through to review', async () => {
    const { baseUrl, sheet, tmdb } = freshApi();

    await postImport(baseUrl, {
      sheetPath: sheet,
      enrich: true,
    });
    const run = await untilReview(baseUrl);

    expect(run.enrich).toBe(true);
    expect(run.done).toBe(2);
    expect(tmdb.asked()).toBe(0);
    expect((await fetch(`${baseUrl}/api/enrichment/current`)).status).toBe(404);
  });
});
