// @vitest-environment node
//
// 41 — Link or copy, Slice 2: "the recorded folder" (issue #341).
//
// The routes over the recorded **Media folder**: it is never on the wire, and a
// **Delete** removes that recorded folder through `Media.removeTitleFolder`,
// rather than a folder it reads off the title's video.
//
// The Delete tests store the video in a different managed folder from the
// recorded one on purpose: the two agree for every title this slice adds, so
// only a title whose video lies elsewhere — as a **Linked video** will — tells
// the two readings apart. Over a real listener, a real `:memory:` library and a
// sandboxed media root.

import express from 'express';
import { existsSync, mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia, type Media } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { copiedFilm } from '../test-support/copiedTitle/copiedTitle';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import type { Movie } from '@/types';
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

/** A fresh library behind a listening API, composed the way `main.ts` does. */
function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  media: string;
  mediaDomain: Media;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-media-folder-'), 'media');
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
  return { storage, baseUrl: `http://127.0.0.1:${port}`, media, mediaDomain };
}

const bytes = (text: string) => Readable.from([Buffer.from(text)]);

describe('the Media folder on the wire', () => {
  it('never puts the Media folder on the wire', async () => {
    const { storage, baseUrl, media } = freshApi();

    const { id, videoPath } = await copiedFilm(
      { storage, media },
      { video: 'lantern.mp4' },
      { title: 'The Lantern Keeper', year: 2019 }
    );
    const body = new FormData();
    body.append('title', 'The Lantern Keeper');
    body.append('videoPath', videoPath);

    const response = await fetch(`${baseUrl}/api/movies/${id}`, {
      method: 'PATCH',
      body,
    });
    const movie = (await response.json()) as Movie;
    const read = await fetch(`${baseUrl}/api/movies/${movie.id}`);

    expect(response.status).toBe(200);
    expect(movie).not.toHaveProperty('mediaFolder');
    expect(await read.json()).not.toHaveProperty('mediaFolder');
  });
});

describe('a Delete removes the recorded Media folder', () => {
  it('removes a film’s recorded folder, not the one its video lies in', async () => {
    const { storage, baseUrl, media, mediaDomain } = freshApi();
    const recorded = mediaDomain.reserveFolder('The Lantern Keeper', 2019);
    const posterPath = await mediaDomain.storeUpload(
      recorded,
      'poster.jpg',
      bytes('poster')
    );
    const elsewhere = mediaDomain.reserveFolder('Elsewhere', null);
    const videoPath = await mediaDomain.storeUpload(
      elsewhere,
      'lantern.mp4',
      bytes('video')
    );
    const movie = storage.addMovie({
      title: 'The Lantern Keeper',
      year: 2019,
      videoPath,
      posterPath,
      mediaFolder: 'the-lantern-keeper-2019',
    });

    const response = await fetch(`${baseUrl}/api/movies/${movie.id}`, {
      method: 'DELETE',
    });

    expect(response.status).toBe(204);
    expect(existsSync(join(media, 'the-lantern-keeper-2019'))).toBe(false);
  });

  it('removes a series’ recorded folder, not the one its episodes lie in', async () => {
    const { storage, baseUrl, media, mediaDomain } = freshApi();
    const recorded = mediaDomain.reserveFolder('Harbor and Vine', 2019);
    const posterPath = await mediaDomain.storeUpload(
      recorded,
      'poster.jpg',
      bytes('poster')
    );
    const elsewhere = mediaDomain.reserveFolder('Elsewhere', null);
    const videoPath = await mediaDomain.storeUpload(
      mediaDomain.seasonFolder(elsewhere, 1),
      'S01E01.mp4',
      bytes('video')
    );
    const series = storage.addSeries(
      {
        title: 'Harbor and Vine',
        year: 2019,
        posterPath,
        mediaFolder: 'harbor-and-vine-2019',
      },
      [{ season: 1, number: 1, videoPath }]
    );

    const response = await fetch(`${baseUrl}/api/series/${series.id}`, {
      method: 'DELETE',
    });

    expect(response.status).toBe(204);
    expect(existsSync(join(media, 'harbor-and-vine-2019'))).toBe(false);
  });
});
