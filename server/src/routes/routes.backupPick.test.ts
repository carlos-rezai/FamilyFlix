// @vitest-environment node
//
// 85, Library tree, Phase 9 (issue #802): `POST /api/backup` through a real
// listener and a real `fetch` over a real `:memory:` library,
// `routes.backupSeries.test.ts`'s seam. A body naming a **Pick**
// (`StartBackup.pick`) narrows what the **Backup** writes:
//
// - only the picked titles, their art and their **Library sheet** rows (a
//   series with its Season and Episode rows), into its own new **Backup
//   folder**, the `201` counting only them; absent, the whole library as
//   today; either way the destination gains only that folder;
// - a sheet of a Pick imports back like any sheet: **Already in library**
//   settles what is held, and nothing is added.

import ExcelJS from 'exceljs';
import express from 'express';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';

import { createSync } from '../sync/createSync/createSync';
import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { createImporter } from '../import-backup/createImporter/createImporter';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { seriesFixture } from '../test-support/seriesFixture/seriesFixture';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { everyTitle } from '../test-support/everyTitle/everyTitle';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';
import { SHEET_COLUMNS } from '@/types';
import type { BackupResult, CurrentSync, TitlePick } from '@/types';

const NAME = 'familyflix-collection_08-10-2026';

/** A UTF-8 BOM at the start of decoded text. */
const LEADING_BOM = new RegExp(`^${String.fromCharCode(0xfeff)}`);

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
  storage: LibraryStorage;
  baseUrl: string;
  dir: string;
  mediaPath: string;
  root: string;
  sheet: string;
}

/** A fresh library over a copy of the importer's series fixture. */
function freshApi(): Api {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const dir = sandboxRoot('familyflix-backup-pick-api-');
  const mediaPath = join(dir, 'media');
  mkdirSync(mediaPath);
  const { root, sheet } = seriesFixture(dir, 'library.csv');

  const media = createMedia(mediaPath, unfittedArt());
  const playback = createPlayback(
    mediaPath,
    fixedSlot(null),
    folderPathIn(storage)
  );
  const importer = createImporter({
    storage,
    media,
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
    layoutFill: createLayoutFill({
      storage,
      media,
      librarySheet: idleLibrarySheet(),
    }),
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
      createLayoutFill({ storage, media, librarySheet: idleLibrarySheet() }),
      idleFrameFill(),
      idleRelocate(),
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
    dir,
    mediaPath,
    root,
    sheet,
  };
}

/** A stored file under the media root, holding `bytes`. */
function store(api: Api, path: string, bytes: string): void {
  const file = join(api.mediaPath, ...path.split('/'));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}

interface Held {
  alien: string;
  heat: string;
  severance: string;
}

/**
 * _Alien_ and _Heat_, each with a stored poster, and _Severance_'s three
 * episodes; their ids.
 */
function addLibrary(api: Api): Held {
  store(api, 'alien-1979/poster.jpg', 'alien poster');
  store(api, 'heat-1995/poster.jpg', 'heat poster');
  const alien = api.storage.addMovie(
    newMovie({
      title: 'Alien',
      year: 1979,
      videoPath: 'alien-1979/alien.mkv',
      posterPath: 'alien-1979/poster.jpg',
    })
  );
  const heat = api.storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'heat-1995/heat.mkv',
      posterPath: 'heat-1995/poster.jpg',
    })
  );
  const severance = api.storage.addSeries({
    title: 'Severance',
    year: 2022,
    creator: 'Dan Erickson',
  });
  for (const [season, number] of [
    [1, 1],
    [1, 2],
    [2, 1],
  ]) {
    api.storage.addEpisode(severance.id, {
      season,
      number,
      videoPath: `severance-2022/season-0${season}/e${number}.mp4`,
    });
  }
  return { alien: alien.id, heat: heat.id, severance: severance.id };
}

/** A directory of its own under the sandbox. */
function folder(dir: string, name: string): string {
  const path = join(dir, name);
  mkdirSync(path, { recursive: true });
  return path;
}

/** Back up a csv with images to `destination`, naming `pick` if given. */
async function backupTo(
  api: Api,
  destination: string,
  pick?: TitlePick,
  name = NAME
): Promise<BackupResult> {
  const response = await fetch(`${api.baseUrl}/api/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format: 'csv',
      destination,
      images: true,
      subtitles: false,
      name,
      ...(pick === undefined ? {} : { pick }),
    }),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as BackupResult;
}

/** The Backup's sheet's Type, Folder, Season and Episode cells, header dropped. */
async function identities(result: BackupResult): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.csv.read(
    Readable.from([
      readFileSync(
        join(result.folder, '_meta', 'familyflix-library.csv'),
        'utf8'
      ).replace(LEADING_BOM, ''),
    ]),
    { map: (value: string) => value }
  );
  const rows: string[][] = [];
  workbook.worksheets[0].eachRow({ includeEmpty: true }, (row) => {
    rows.push(
      SHEET_COLUMNS.slice(0, 4).map((_, index) => {
        const value = row.getCell(index + 1).value;
        return value === null || value === undefined ? '' : String(value);
      })
    );
  });
  return rows.slice(1);
}

const ALIEN_ROWS = [['Movie', 'Alien (1979)', '', '']];
const HEAT_ROWS = [['Movie', 'Heat (1995)', '', '']];
const SEVERANCE_ROWS = [
  ['Series', 'Severance (2022)', '', ''],
  ['Season', 'Severance (2022)', '1', ''],
  ['Episode', 'Severance (2022)', '1', '1'],
  ['Episode', 'Severance (2022)', '1', '2'],
  ['Season', 'Severance (2022)', '2', ''],
  ['Episode', 'Severance (2022)', '2', '1'],
];

describe('POST /api/backup — a Pick', () => {
  it('writes only the picked film, its art and its row, into its own new folder', async () => {
    const api = freshApi();
    const held = addLibrary(api);
    const destination = folder(api.dir, 'Backups');

    const result = await backupTo(api, destination, {
      movieIds: [held.heat],
      seriesIds: [],
    });

    expect(result).toMatchObject({ movieCount: 1, seriesCount: 0 });
    expect(readdirSync(destination)).toEqual([NAME]);
    expect(readdirSync(result.folder).sort()).toEqual(
      ['Heat (1995)', '_meta'].sort()
    );
    expect(await identities(result)).toEqual(HEAT_ROWS);
  });

  it('writes a picked series with its Season and Episode rows', async () => {
    const api = freshApi();
    const held = addLibrary(api);

    const result = await backupTo(api, folder(api.dir, 'Backups'), {
      movieIds: [],
      seriesIds: [held.severance],
    });

    expect(result).toMatchObject({ movieCount: 0, seriesCount: 1 });
    expect(await identities(result)).toEqual(SEVERANCE_ROWS);
  });

  it('writes a Pick of films and series together, A to Z', async () => {
    const api = freshApi();
    const held = addLibrary(api);

    const result = await backupTo(api, folder(api.dir, 'Backups'), {
      movieIds: [held.alien],
      seriesIds: [held.severance],
    });

    expect(result).toMatchObject({ movieCount: 1, seriesCount: 1 });
    expect(await identities(result)).toEqual([
      ...ALIEN_ROWS,
      ...SEVERANCE_ROWS,
    ]);
  });

  it('narrows only a backup that names a Pick: without one, the whole library', async () => {
    const api = freshApi();
    const held = addLibrary(api);
    const destination = folder(api.dir, 'Backups');

    const whole = await backupTo(api, destination, undefined, 'whole');
    const picked = await backupTo(
      api,
      destination,
      { movieIds: [held.alien], seriesIds: [] },
      'picked'
    );

    expect(readdirSync(destination).sort()).toEqual(['picked', 'whole']);
    expect(whole).toMatchObject({ movieCount: 2, seriesCount: 1 });
    expect(await identities(whole)).toEqual([
      ...ALIEN_ROWS,
      ...HEAT_ROWS,
      ...SEVERANCE_ROWS,
    ]);
    expect(await identities(picked)).toEqual(ALIEN_ROWS);
  });
});

// --- a sheet of a Pick, imported back -------------------------------------------

/** The folder listed, and the sheet imported over it to its end. */
async function importSheet(
  baseUrl: string,
  sheetPath: string,
  folder: string
): Promise<CurrentSync> {
  await fetch(`${baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: folder }),
  });
  return syncToEnd(baseUrl, sheetPath);
}

/** Every series the library holds, whole. */
const everySeries = (storage: LibraryStorage) =>
  everyTitle(storage).seriesIds.flatMap((id) => storage.getSeries(id) ?? []);

describe('POST /api/backup — a sheet of a Pick imported back', () => {
  it('holds only the picked show, and adds nothing: Already in library settles it', async () => {
    const api = freshApi();
    await importSheet(api.baseUrl, api.sheet, api.root);
    const series = everySeries(api.storage);
    const episodes = series.map((show) => api.storage.listEpisodes(show.id));
    const tidewater = series.find((show) => show.title === 'Tidewater');
    expect(tidewater).toBeDefined();

    const result = await backupTo(api, folder(api.dir, 'Backups'), {
      movieIds: [],
      seriesIds: [tidewater?.id ?? ''],
    });
    expect(result).toMatchObject({ movieCount: 0, seriesCount: 1 });
    expect(
      new Set((await identities(result)).map(([, folderKey]) => folderKey))
    ).toEqual(new Set(['Tidewater (2018)']));

    const sheetPath = join(result.folder, '_meta', 'familyflix-library.csv');
    const run = await importSheet(api.baseUrl, sheetPath, api.root);

    expect(run).toMatchObject({ added: 0, problems: [] });
    expect(everySeries(api.storage)).toEqual(series);
    expect(series.map((show) => api.storage.listEpisodes(show.id))).toEqual(
      episodes
    );
    expect(api.storage.countMovies()).toBe(0);
  });
});
