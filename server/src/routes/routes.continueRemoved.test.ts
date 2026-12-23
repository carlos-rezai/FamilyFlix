// @vitest-environment node
//
// 87, Continue edit, Phase 2 (issue #816):
// `POST /api/movies/:id/continue-removed`, a **Single-signal write**: body
// `{ value: boolean }`, answer `{ value }`. `true` takes the film out of the
// Continue Watching row, `false` puts it back. Over a real listener and a real
// `:memory:` library, `routes.movieGrid`'s harness.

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
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { newMovie } from '../test-support/newMovie/newMovie';
import type { HomePayload } from '@/types';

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

  const media = join(sandboxRoot('familyflix-continue-removed-'), 'media');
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
      idleFrameFill()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, storage };
}

function post(baseUrl: string, id: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}/api/movies/${id}/continue-removed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function continueTitles(baseUrl: string): Promise<string[]> {
  const response = await fetch(`${baseUrl}/api/home`);
  const home = (await response.json()) as HomePayload;
  return home.continueWatching.map((movie) => movie.title);
}

describe('POST /api/movies/:id/continue-removed', () => {
  it('takes the film out of the row and puts it back, echoing each value', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);

    const removed = await post(baseUrl, id, { value: true });
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ value: true });
    expect(await continueTitles(baseUrl)).toEqual([]);

    const restored = await post(baseUrl, id, { value: false });
    expect(restored.status).toBe(200);
    expect(await restored.json()).toEqual({ value: false });
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);
  });

  it('accepts a film that is not In-progress', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie());

    const response = await post(baseUrl, id, { value: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value: true });
  });

  it.each([
    ['a string', { value: 'true' }],
    ['a number', { value: 1 }],
    ['null', { value: null }],
    ['nothing', {}],
  ])('answers 400 to %s, and removes nothing', async (_name, body) => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));

    const response = await post(baseUrl, id, body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);
  });

  it('answers a JSON 404 to an id the library does not hold', async () => {
    const { baseUrl } = freshApi();

    const response = await post(baseUrl, 'nobody', { value: true });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it('answers a JSON 404 to a series’ id', async () => {
    const { baseUrl, storage } = freshApi();
    const series = storage.addSeries({ title: 'Harbor & Vine' });

    const response = await post(baseUrl, series.id, { value: true });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });
});
