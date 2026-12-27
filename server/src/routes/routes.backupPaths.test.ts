// @vitest-environment node
//
// 67, Export paths, Phase 2 (issue #645): the maintainer's case over the wire.
//
// Titles recorded at `Movies/<title>` under one **Library folder**, their art
// in managed storage and their Title folders on disk holding the videos alone.
// The library is backed up (`POST /api/backup`), Factory reset
// (`POST /api/reset`), the inner `Movies/` folder linked as a Library folder
// (`POST /api/library-folders`) and the Backup's sheet uploaded from its
// `_meta/` folder (`POST /api/sync`, Link). Every title is back, no
// **Problem** is raised, and every poster is set: each path cell is found
// under the run's **Sheet root**, the Backup folder.
//
// Through a real listener and a real `fetch` over a real `:memory:` library,
// `routes.backupSourceFolders.test.ts`'s seam.

import express from 'express';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSync } from '../sync/createSync/createSync';
import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { createImporter } from '../import-backup/createImporter/createImporter';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import type { ComponentSlot } from '../playback/componentSlot/componentSlot';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';
import type { CurrentSync } from '@/types';

const NAME = 'familyflix-collection_17-11-2026';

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

/**
 * A **Component slot** with nothing uploaded: the reset's remove answers
 * `nothing-uploaded`, which leaves the erase standing.
 */
const emptySlot = (): ComponentSlot => ({
  current: () => null,
  info: () => null,
  receive: () => {
    throw new Error('this suite uploads no component');
  },
  remove: () => ({ ok: false, reason: 'nothing-uploaded' }),
});

/** Write `bytes` at `path`, its folders made on the way. */
function put(path: string, bytes: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

/** A fresh library over an empty media directory, served on a free port. */
function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  dir: string;
  media: string;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const dir = sandboxRoot('familyflix-backup-paths-api-');
  const media = join(dir, 'media');
  mkdirSync(media);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, emptySlot(), folderPathIn(storage));
  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  const enrichment = createEnrichment({
    storage,
    client: offlineTmdb(),
    media: mediaDomain,
    playback,
    layoutFill: createLayoutFill({
      storage,
      media: mediaDomain,
      librarySheet: idleLibrarySheet(),
    }),
  });
  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      importer,
      enrichment,
      createLayoutFill({
        storage,
        media: mediaDomain,
        librarySheet: idleLibrarySheet(),
      }),
      idleFrameFill(),
      idleRelocate(),
      idleClipSweep(),
      createSync({ storage, importer, enrichment })
    )
  );

  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { storage, baseUrl: `http://127.0.0.1:${port}`, dir, media };
}

/** The two films: their Title folders under `Movies/`, their art stored. */
const FILMS = [
  { title: 'Amelie', year: 2001, slug: 'amelie-2001', genre: 'Romance' },
  { title: 'Die Hard', year: 1988, slug: 'die-hard-1988', genre: 'Action' },
] as const;

/**
 * One Library folder, `Library/`, recording each film at
 * `Movies/<Title (Year)>`: its video alone on disk there, its poster and
 * backdrop in managed storage. Answers the inner `Movies/` folder.
 */
function addLibrary(
  storage: LibraryStorage,
  dir: string,
  media: string
): string {
  const library = join(dir, 'Library');
  const movies = join(library, 'Movies');
  const folder = storage.addLibraryFolder(library);
  for (const { title, year, slug, genre } of FILMS) {
    const titleFolder = `${title} (${year})`;
    put(join(movies, titleFolder, `${slug}.mp4`), 'video bytes');
    put(join(media, slug, 'poster.jpg'), `${title} poster`);
    put(join(media, slug, 'backdrop.jpg'), `${title} backdrop`);
    const movie = storage.addMovie(
      newMovie({
        title,
        year,
        genres: [genre],
        videoPath: `${slug}/${slug}.mp4`,
        posterPath: `${slug}/poster.jpg`,
        backdropPath: `${slug}/backdrop.jpg`,
      })
    );
    expect(
      storage.setSourceFolder(movie.id, folder.id, `Movies/${titleFolder}`)
    ).toBe(true);
  }
  return movies;
}

const post = (baseUrl: string, path: string, body?: object) =>
  fetch(`${baseUrl}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/**
 * The maintainer's case up to review: back up, Factory reset, link the inner
 * folder, upload the Backup's sheet from its `_meta/` folder in Link.
 */
async function backedUpResetAndUploaded(): Promise<{
  storage: LibraryStorage;
  run: CurrentSync;
}> {
  const { storage, baseUrl, dir, media } = freshApi();
  const movies = addLibrary(storage, dir, media);
  const destination = join(dir, 'Backups');
  mkdirSync(destination);

  expect(
    (
      await post(baseUrl, '/backup', {
        name: NAME,
        format: 'csv',
        destination,
        images: true,
        subtitles: true,
      })
    ).status
  ).toBe(201);
  expect((await post(baseUrl, '/reset')).status).toBe(204);
  expect(storage.listMovies({ sort: 'a-z' })).toEqual([]);
  expect(
    (await post(baseUrl, '/library-folders', { path: movies })).status
  ).toBe(201);
  const run = await syncToEnd(
    baseUrl,
    join(destination, NAME, '_meta', 'familyflix-library.csv')
  );
  return { storage, run };
}

describe('POST /api/sync: a Backup of a nested library, uploaded after a Factory reset', () => {
  it('brings every title back with no Problem', async () => {
    const { storage, run } = await backedUpResetAndUploaded();

    expect(run.problems).toEqual([]);
    expect(
      storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title)
    ).toEqual(['Amelie', 'Die Hard']);
  });

  it('sets every poster from the Backup folder', async () => {
    const { storage } = await backedUpResetAndUploaded();

    expect(
      storage.listMovies({ sort: 'a-z' }).map((movie) => ({
        title: movie.title,
        poster: movie.posterPath !== null,
        backdrop: movie.backdropPath !== null,
      }))
    ).toEqual([
      { title: 'Amelie', poster: true, backdrop: true },
      { title: 'Die Hard', poster: true, backdrop: true },
    ]);
  });
});
