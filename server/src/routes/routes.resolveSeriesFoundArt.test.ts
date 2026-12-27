// @vitest-environment node
//
// 94, Library sync, Phase 14 (issue #926): a **Series Resolve**'s found art.

import express from 'express';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { createSync } from '../sync/createSync/createSync';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import {
  filedToResolve,
  postResolve,
} from '../test-support/filedToResolve/filedToResolve';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import type { Series } from '@/types';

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

/** A picked show: one episode, its poster and its backdrop. */
interface PickedShow {
  dir: string;
  pilot: string;
  poster: string;
  backdrop: string;
}

/** Build _The Show_ inside `parent`, with its `Images/`. */
function buildShow(parent: string): PickedShow {
  const dir = join(parent, 'The Show (2019)');
  mkdirSync(join(dir, 'Season 01'), { recursive: true });
  mkdirSync(join(dir, 'Images'), { recursive: true });
  const show: PickedShow = {
    dir,
    pilot: join(dir, 'Season 01', 'The.Show.S01E01.Pilot.mp4'),
    poster: join(dir, 'Images', 'poster.jpg'),
    backdrop: join(dir, 'Images', 'backdrop.jpg'),
  };
  writeFileSync(show.pilot, 'pilot bytes');
  writeFileSync(show.poster, 'poster bytes');
  writeFileSync(show.backdrop, 'backdrop bytes');
  return show;
}

/** A fresh library behind a listening API, composed the way `main.ts` does. */
function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  media: string;
  show: PickedShow;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-add-series-found-art-');
  const media = join(root, 'media');
  const shows = join(root, 'Shows');
  mkdirSync(media);
  mkdirSync(shows);
  storage.addLibraryFolder(shows);
  const show = buildShow(shows);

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
  filedToResolve(storage, 'unplaced');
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
  return { storage, baseUrl: `http://127.0.0.1:${port}`, media, show };
}

type Part = [name: string, value: string];

const FIELDS: Part[] = [
  ['title', 'The Show'],
  ['year', '2019'],
  ['creator', ''],
  ['description', ''],
  ['rating', ''],
];

/** The pilot's found row. */
const pilotRow = (show: PickedShow): Part => [
  'episode',
  JSON.stringify({
    season: 1,
    number: 1,
    title: 'Pilot',
    subtitleLanguages: [],
    videoPath: show.pilot,
    storedSubtitles: [],
  }),
];

function postSeries(baseUrl: string, parts: Part[]): Promise<Response> {
  const body = new FormData();
  for (const [name, value] of parts) {
    body.append(name, value);
  }
  return postResolve(baseUrl, body);
}

/** The show's files are all where they were, byte for byte. */
function expectShowUntouched(show: PickedShow) {
  expect(readFileSync(show.pilot).toString()).toBe('pilot bytes');
  expect(readFileSync(show.poster).toString()).toBe('poster bytes');
  expect(readFileSync(show.backdrop).toString()).toBe('backdrop bytes');
}

describe('a Series Resolve: found art', () => {
  it('copies the found poster and backdrop into a reserved Media folder', async () => {
    const { storage, baseUrl, media, show } = freshApi();

    const response = await postSeries(baseUrl, [
      ...FIELDS,
      ['posterPath', show.poster],
      ['backdropPath', show.backdrop],
      pilotRow(show),
    ]);

    expect(response.status).toBe(201);
    const series = (await response.json()) as Series;
    const folder = storage.mediaFolderOf('series', series.id);
    expect(folder).not.toBeNull();
    expect(series.posterPath).toBe(`${folder}/poster.jpg`);
    expect(series.backdropPath).toBe(`${folder}/backdrop.jpg`);
    expect(
      readFileSync(join(media, series.posterPath as string)).toString()
    ).toBe('poster bytes');
    expect(
      readFileSync(join(media, series.backdropPath as string)).toString()
    ).toBe('backdrop bytes');
    expectShowUntouched(show);
  });

  it('keeps a linked show’s videos where they lie while copying its art', async () => {
    const { storage, baseUrl, media, show } = freshApi();

    const response = await postSeries(baseUrl, [
      ...FIELDS,
      ['posterPath', show.poster],
      pilotRow(show),
    ]);

    expect(response.status).toBe(201);
    const series = (await response.json()) as Series;
    const [pilot] = storage.listEpisodes(series.id);
    expect(pilot.videoFolderId).not.toBeNull();
    expect(series.posterPath).not.toBeNull();
    expect(existsSync(join(media, series.posterPath as string))).toBe(true);
  });
});

describe('a Series Resolve: a found image it will not take', () => {
  it.each([
    ['a relative poster', 'posterPath', 'Images/poster.jpg'],
    ['a relative backdrop', 'backdropPath', 'Images/backdrop.jpg'],
  ])(
    'answers 400 for %s, writing no row and leaving no folder',
    async (_name, field, value) => {
      const { storage, baseUrl, media, show } = freshApi();

      const response = await postSeries(baseUrl, [
        ...FIELDS,
        [field, value],
        pilotRow(show),
      ]);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: 'That file is not under a library folder.',
      });
      expect(storage.getSeriesHome().series).toEqual([]);
      expect(readdirSync(media)).toEqual([]);
      expectShowUntouched(show);
    }
  );
});

describe('a Series Resolve: a found file it will not take', () => {
  const refused = async (
    { storage, baseUrl, media, show }: ReturnType<typeof freshApi>,
    parts: Part[],
    error: string
  ) => {
    const response = await postSeries(baseUrl, [...FIELDS, ...parts]);

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error },
    });
    expect(storage.getSeriesHome().series).toEqual([]);
    expect(readdirSync(media)).toEqual([]);
    expectShowUntouched(show);
  };

  it.each(['posterPath', 'backdropPath'])(
    'refuses a %s that is not an image',
    async (field) => {
      const api = freshApi();
      const page = join(api.show.dir, 'Images', 'poster.html');
      writeFileSync(page, 'a page');

      await refused(
        api,
        [[field, page], pilotRow(api.show)],
        'Not an image file: "poster.html".'
      );
    }
  );

  it('refuses an episode whose video is not there any more', async () => {
    const api = freshApi();
    const gone = join(api.show.dir, 'Season 01', 'The.Show.S01E02.mp4');

    await refused(
      api,
      [pilotRow({ ...api.show, pilot: gone })],
      'The video "The.Show.S01E02.mp4" is not there any more.'
    );
  });
});

describe('a Series Resolve: a found image that cannot be copied', () => {
  it('fails the save and takes the Media folder back', async () => {
    const { storage, baseUrl, media, show } = freshApi();

    const response = await postSeries(baseUrl, [
      ...FIELDS,
      ['posterPath', show.poster],
      ['backdropPath', join(show.dir, 'Images', 'gone-backdrop.jpg')],
      pilotRow(show),
    ]);

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 500,
      body: { error: 'Could not resolve the problem' },
    });
    expect(storage.getSeriesHome().series).toEqual([]);
    expect(readdirSync(media)).toEqual([]);
    expectShowUntouched(show);
  });
});
