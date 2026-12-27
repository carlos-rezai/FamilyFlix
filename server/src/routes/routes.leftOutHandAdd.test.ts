// @vitest-environment node
//
// 51, Library audit, Phase 11: "removed episodes stay out" (issue #454).
//
// The **Series edit job** (`PATCH /api/series/:id`) records each removed
// episode's video among the **Left-out videos**: a **Linked video** as it lies,
// a copied one as its **Source folder**'s **Source file**; a rescan leaves it
// out.
//
// End to end over the real router: a real library, a real `Media` over a
// sandbox managed directory, and one listed Library folder.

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
import { createSync } from '../sync/createSync/createSync';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { copiedIn } from '../test-support/copiedIn/copiedIn';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import type {
  Episode,
  LibraryMovieTitle,
  LibrarySeriesTitle,
  LibraryTree,
} from '@/types';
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

/** The bytes of an MP4 that reports its own length (`ftyp`, `moov`/`mvhd`). */
function mp4Of(seconds: number): Buffer {
  const mvhd = Buffer.alloc(100);
  mvhd.writeUInt8(0, 0);
  mvhd.writeUInt32BE(1000, 12);
  mvhd.writeUInt32BE(Math.round(seconds * 1000), 16);

  const box = (type: string, payload: Buffer): Buffer => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(8 + payload.length, 0);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, payload]);
  };

  return Buffer.concat([
    box('ftyp', Buffer.from('isom', 'latin1')),
    box('moov', box('mvhd', mvhd)),
  ]);
}

/** A video at a path under a root, its directories made; its absolute path. */
function place(root: string, relative: string): string {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, mp4Of(2520));
  return file;
}

const PILOT = 'Tidewater (2018)/Season 01/Tidewater.S01E01.mp4';
const SECOND = 'Tidewater (2018)/Season 01/Tidewater.S01E02.mp4';
/** A fresh library behind the router, one Library folder listed. */
async function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-left-out-hand-add-');
  const media = join(root, 'media');
  const library = join(root, 'Library');
  mkdirSync(media);
  mkdirSync(library);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );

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
  const baseUrl = `http://127.0.0.1:${port}`;

  const listed = await fetch(`${baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: library }),
  });
  expect(listed.status).toBe(201);
  const folderId = storage.libraryFolders()[0].id;

  return { baseUrl, storage, library, media, folderId };
}

type Api = Awaited<ReturnType<typeof freshApi>>;

/**
 * The **Library tree**'s titles split by kind, as the retired
 * `GET /api/library-titles` answered them.
 */
async function titles(
  api: Api
): Promise<{ movies: LibraryMovieTitle[]; series: LibrarySeriesTitle[] }> {
  const response = await fetch(`${api.baseUrl}/api/library-tree`);
  expect(response.status).toBe(200);
  const tree = (await response.json()) as LibraryTree;
  return {
    movies: tree.titles.flatMap((t) => (t.kind === 'movie' ? [t] : [])),
    series: tree.titles.flatMap((t) => (t.kind === 'series' ? [t] : [])),
  };
}

async function seriesId(api: Api, title: string): Promise<string> {
  const found = (await titles(api)).series.find((s) => s.title === title);
  if (found === undefined) {
    throw new Error(`the library holds no ${title}`);
  }
  return found.id;
}

const leftOut = (api: Api): string[] =>
  [...api.storage.leftOut(api.folderId)].sort();

type Part = [name: string, value: string | File];

function send(
  api: Api,
  method: 'PATCH',
  path: string,
  parts: Part[]
): Promise<Response> {
  const body = new FormData();
  for (const [name, value] of parts) {
    body.append(name, value);
  }
  return fetch(`${api.baseUrl}/api/${path}`, { method, body });
}

const seriesFields = (title: string, year: string): Part[] => [
  ['title', title],
  ['year', year],
  ['creator', ''],
  ['description', ''],
  ['rating', ''],
];

/** A held episode's `episode` field, its video as the path it has. */
const heldEpisode = (episode: Episode): Part => [
  'episode',
  JSON.stringify({
    id: episode.id,
    season: episode.season,
    number: episode.number,
    title: episode.title ?? '',
    videoPath: episode.videoPath,
    storedSubtitles: [],
    subtitleLanguages: [],
  }),
];

/** The Series edit job's save, keeping only the held episodes numbered. */
async function keepOnly(
  api: Api,
  id: string,
  numbers: readonly number[]
): Promise<void> {
  const held = api.storage.listEpisodes(id);
  const response = await send(api, 'PATCH', `series/${id}`, [
    ...seriesFields('Tidewater', '2018'),
    ...held
      .filter((episode) => numbers.includes(episode.number))
      .map(heldEpisode),
  ]);
  expect(response.status).toBe(200);
}

const episodeNumbers = (api: Api, id: string): number[] =>
  api.storage.listEpisodes(id).map((episode) => episode.number);

describe('an episode removed in the Series edit job stays out', () => {
  it('records a removed linked episode’s video', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    place(api.library, SECOND);
    await syncToEnd(api.baseUrl);

    await keepOnly(api, await seriesId(api, 'Tidewater'), [1]);

    expect(leftOut(api)).toEqual([SECOND]);
  });

  it('records a removed copied episode’s Source file', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    place(api.library, SECOND);
    copiedIn(api, api.storage.libraryFolders()[0], [PILOT, SECOND]);

    await keepOnly(api, await seriesId(api, 'Tidewater'), [1]);

    expect(leftOut(api)).toEqual([SECOND]);
  });

  it('keeps a removed linked episode out of the next sync', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    place(api.library, SECOND);
    await syncToEnd(api.baseUrl);
    const id = await seriesId(api, 'Tidewater');
    await keepOnly(api, id, [1]);

    const run = await syncToEnd(api.baseUrl);

    expect(episodeNumbers(api, id)).toEqual([1]);
    expect(run).toMatchObject({ added: 0, problems: [] });
  });

  it('keeps a removed copied episode out of the next sync', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    place(api.library, SECOND);
    copiedIn(api, api.storage.libraryFolders()[0], [PILOT, SECOND]);
    const id = await seriesId(api, 'Tidewater');
    await keepOnly(api, id, [1]);

    await syncToEnd(api.baseUrl);

    expect(episodeNumbers(api, id)).toEqual([1]);
  });
});
