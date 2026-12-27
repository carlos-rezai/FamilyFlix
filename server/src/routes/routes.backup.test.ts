// @vitest-environment node
//
// 31 — Export options, Phase 1: "the tracer" (issue #276).
//
// The backup's route pair, through a real listener and a real `fetch` over a
// real `:memory:` library — the seam `routes.test.ts`'s header names and that
// file is too large to take. It took the name `routes.backup.test.ts` when the
// download route that file was written for retired (issue 283).
//
// - `GET /api/backup` → the grown **Backup summary**: `movieCount`,
//   `seriesCount`, `episodeCount`, `defaultDestination` (the first **Library
//   folder** in the order added that `readableFolder` calls readable, else
//   `<home>\Downloads`) and `defaultName` (today's **Backup name**).
// - `POST /api/backup { format, destination, images, subtitles }` → `201
//   BackupResult { folder, movieCount, seriesCount }`, or `400 { error }` for a
//   malformed body or a refused destination.
//
// And the round trip, for films: an untouched backup, written to disk by the
// server and fed back to Bulk import over the same root, adds nothing; and the
// same backup with one row edited, imported onto a fresh library, imports the
// edit and leaves the other row as written.
//
// And log 14's edges, ported from the download route before it retired: the
// two awkward titles — _Amélie_, a diacritic; _"Whatever," she said_, a comma
// and a double quote — read back identically in both formats; the CSV's BOM
// ahead of them and stripped by the reader; a library of none written as the
// header row alone; and the summary read as the library stands now.

import ExcelJS from 'exceljs';
import express from 'express';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';

import { createSync } from '../sync/createSync/createSync';
import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { createImporter } from '../import-backup/createImporter/createImporter';
import { backupName } from '../import-backup/backupName/backupName';
import { readSheet } from '../import-backup/readSheet/readSheet';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { libraryFixture } from '../test-support/libraryFixture/libraryFixture';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import { BACKUP_FORMATS, SHEET_COLUMNS } from '@/types';
import type {
  BackupFormat,
  BackupResult,
  BackupSummary,
  CurrentSync,
} from '@/types';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';

const FORMATS = [...BACKUP_FORMATS];

/** The **Backup name** every backup in this suite asks for — the POST reads no clock. */
const NAME = 'familyflix-collection_08-10-2026';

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

function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  dir: string;
  root: string;
  sheet: string;
  scratch: string;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const dir = sandboxRoot('familyflix-backup-folder-api-');
  const media = join(dir, 'media');
  const scratch = join(dir, 'scratch');
  mkdirSync(media);
  mkdirSync(scratch);
  const { root, sheet } = libraryFixture(dir, 'library.csv');

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    fixedSlot(null),
    folderPathIn(storage)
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
  return {
    storage,
    baseUrl: `http://127.0.0.1:${port}`,
    dir,
    root,
    sheet,
    scratch,
  };
}

async function getSummary(baseUrl: string): Promise<BackupSummary> {
  const response = await fetch(`${baseUrl}/api/backup`);
  expect(response.status).toBe(200);
  return (await response.json()) as BackupSummary;
}

/** Post a backup, named {@link NAME} unless the body names one. */
const postBackup = (baseUrl: string, body: Record<string, unknown>) =>
  fetch(`${baseUrl}/api/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: NAME, ...body }),
  });

const addFolder = (baseUrl: string, path: string) =>
  fetch(`${baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });

/** A directory of its own under the sandbox. */
function folder(dir: string, name: string): string {
  const path = join(dir, name);
  mkdirSync(path, { recursive: true });
  return path;
}

/** Three films, and two series of two and three episodes. */
function addLibrary(storage: LibraryStorage): void {
  storage.addMovie(
    newMovie({
      title: 'Zephyr',
      videoPath: 'Zephyr (2020)/zephyr.mkv',
      year: 2020,
    })
  );
  storage.addMovie(
    newMovie({
      title: 'Backwater',
      videoPath: 'Backwater (2018)/b.mkv',
      year: 2018,
    })
  );
  storage.addMovie(
    newMovie({ title: 'Meridian', videoPath: 'Meridian (2021)/m.mkv' })
  );
  const harbor = storage.addSeries({ title: 'Harbor & Vine', year: 2021 });
  for (const number of [1, 2]) {
    storage.addEpisode(harbor.id, {
      season: 1,
      number,
      videoPath: `harbor-2021/season-01/e${number}.mp4`,
    });
  }
  const keepers = storage.addSeries({
    title: 'Lighthouse Keepers',
    year: 2019,
  });
  for (const number of [1, 2, 3]) {
    storage.addEpisode(keepers.id, {
      season: 1,
      number,
      videoPath: `keepers-2019/season-01/e${number}.mp4`,
    });
  }
}

describe('GET /api/backup — the grown summary', () => {
  it('answers zero of everything on an empty library', async () => {
    const { baseUrl } = freshApi();

    expect(await getSummary(baseUrl)).toMatchObject({
      movieCount: 0,
      seriesCount: 0,
      episodeCount: 0,
    });
  });

  it('counts the films, the series and the episodes', async () => {
    const { storage, baseUrl } = freshApi();
    addLibrary(storage);

    expect(await getSummary(baseUrl)).toMatchObject({
      movieCount: 3,
      seriesCount: 2,
      episodeCount: 5,
    });
  });

  it('names today’s Backup name as the folder', async () => {
    const { baseUrl } = freshApi();

    const summary = await getSummary(baseUrl);

    expect(summary.defaultName).toBe(backupName(new Date()));
    expect(summary.defaultName).toMatch(
      /^familyflix-collection_\d{2}-\d{2}-\d{4}$/
    );
  });
});

describe('GET /api/backup — the default destination', () => {
  it('is Downloads under the home folder with no Library folder listed', async () => {
    const { baseUrl } = freshApi();

    expect((await getSummary(baseUrl)).defaultDestination).toBe(
      join(homedir(), 'Downloads')
    );
  });

  it('is the first Library folder, in the order added', async () => {
    const { baseUrl, dir } = freshApi();
    const movies = folder(dir, 'Movies');
    const kids = folder(dir, 'Kids');
    expect((await addFolder(baseUrl, movies)).status).toBe(201);
    expect((await addFolder(baseUrl, kids)).status).toBe(201);

    expect((await getSummary(baseUrl)).defaultDestination).toBe(movies);
  });

  it('skips a listed folder that cannot be reached', async () => {
    const { baseUrl, dir } = freshApi();
    const movies = folder(dir, 'Movies');
    const kids = folder(dir, 'Kids');
    expect((await addFolder(baseUrl, movies)).status).toBe(201);
    expect((await addFolder(baseUrl, kids)).status).toBe(201);
    rmSync(movies, { recursive: true, force: true });

    expect((await getSummary(baseUrl)).defaultDestination).toBe(kids);
  });

  it('is Downloads when every listed folder is out of reach', async () => {
    const { baseUrl, dir } = freshApi();
    const movies = folder(dir, 'Movies');
    expect((await addFolder(baseUrl, movies)).status).toBe(201);
    rmSync(movies, { recursive: true, force: true });

    expect((await getSummary(baseUrl)).defaultDestination).toBe(
      join(homedir(), 'Downloads')
    );
  });
});

describe('POST /api/backup — written', () => {
  it('answers 201 with the folder it wrote and the counts', async () => {
    const { storage, baseUrl, dir } = freshApi();
    addLibrary(storage);
    const destination = folder(dir, 'Backups');

    const response = await postBackup(baseUrl, {
      format: 'csv',
      destination,
      images: false,
      subtitles: false,
    });

    expect(response.status).toBe(201);
    const result = (await response.json()) as BackupResult;
    expect(result).toEqual({
      folder: join(destination, NAME),
      movieCount: 3,
      seriesCount: 2,
    });
  });

  it('leaves the Backup folder on disk, holding the films’ sheet', async () => {
    const { storage, baseUrl, dir } = freshApi();
    addLibrary(storage);
    const destination = folder(dir, 'Backups');

    const result = (await (
      await postBackup(baseUrl, {
        format: 'xlsx',
        destination,
        images: false,
        subtitles: false,
      })
    ).json()) as BackupResult;

    expect(readdirSync(destination)).toEqual([NAME]);
    const sheet = join(result.folder, '_meta', 'familyflix-library.xlsx');
    const rows = await readSheet(
      readFileSync(sheet),
      'familyflix-library.xlsx'
    );
    expect(rows.map((row) => row.title)).toEqual(
      expect.arrayContaining(['Backwater', 'Meridian', 'Zephyr'])
    );
  });
});

describe('POST /api/backup — refused', () => {
  it('answers 400 with the drive-letter sentence for a relative destination', async () => {
    const { baseUrl } = freshApi();

    const response = await postBackup(baseUrl, {
      format: 'csv',
      destination: 'Backups',
      images: false,
      subtitles: false,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Type the full path, starting with a drive letter.',
      field: 'destination',
    });
    expect(existsSync(join(process.cwd(), 'Backups'))).toBe(false);
  });

  it('answers 400 with its sentence for a destination that is not there', async () => {
    const { baseUrl, dir } = freshApi();
    const missing = join(dir, 'not-there');

    const response = await postBackup(baseUrl, {
      format: 'csv',
      destination: missing,
      images: false,
      subtitles: false,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'No folder at that path.',
      field: 'destination',
    });
    expect(existsSync(missing)).toBe(false);
  });

  it('answers 400 with one sentence for a malformed body', async () => {
    const { baseUrl, dir } = freshApi();

    const response = await postBackup(baseUrl, {
      format: 'pdf',
      destination: folder(dir, 'Backups'),
      images: false,
      subtitles: false,
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: unknown };
    expect(typeof body.error).toBe('string');
  });
});

// --- the round trip through Bulk import ------------------------------------------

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

/** The library the importer fills from its fixture, backed up to a folder; the sheet's path. */
async function backedUpFixture(
  api: ReturnType<typeof freshApi>,
  format: BackupFormat
): Promise<string> {
  await importSheet(api.baseUrl, api.sheet, api.root);
  const destination = folder(api.dir, 'Backups');
  const response = await postBackup(api.baseUrl, {
    format,
    destination,
    images: false,
    subtitles: false,
  });
  expect(response.status).toBe(201);
  const { folder: written } = (await response.json()) as BackupResult;
  return join(written, '_meta', `familyflix-library.${format}`);
}

async function withRowEdited(
  bytes: Buffer,
  format: BackupFormat,
  title: string,
  edits: { year: number; genres: string }
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  if (format === 'xlsx') {
    await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
  } else {
    await workbook.csv.read(
      Readable.from([bytes.toString('utf8').replace(/^\uFEFF/, '')]),
      { map: (value: string) => value }
    );
  }
  const [sheet] = workbook.worksheets;
  const header = sheet.getRow(1);
  const column = (name: string): number => {
    for (let n = 1; n <= sheet.columnCount; n += 1) {
      if (header.getCell(n).value === name) {
        return n;
      }
    }
    throw new Error(`no ${name} column`);
  };
  let edited = false;
  sheet.eachRow((row, number) => {
    if (number > 1 && row.getCell(column('Title')).value === title) {
      row.getCell(column('Year')).value = edits.year;
      row.getCell(column('Genres')).value = edits.genres;
      edited = true;
    }
  });
  expect(edited).toBe(true);
  return format === 'xlsx'
    ? Buffer.from(await workbook.xlsx.writeBuffer())
    : Buffer.from(await workbook.csv.writeBuffer());
}

describe.each(FORMATS)(
  'POST /api/backup (%s) — an untouched backup re-imported adds nothing',
  (format) => {
    it('is every film Already in library when fed back to the importer', async () => {
      const api = freshApi();
      const backedUp = await backedUpFixture(api, format);
      const before = api.storage.listMovies({ sort: 'a-z' });

      const run = await importSheet(api.baseUrl, backedUp, api.root);

      expect(run).toMatchObject({ added: 0, problems: [] });
      expect(api.storage.listMovies({ sort: 'a-z' })).toEqual(before);
      expect(api.storage.countMovies()).toBe(2);
    });
  }
);

describe.each(FORMATS)(
  'POST /api/backup (%s) — an edited row imports its edit',
  (format) => {
    it('yields a film carrying the edited year and genres', async () => {
      const first = freshApi();
      const backedUp = await backedUpFixture(first, format);
      const edited = await withRowEdited(
        readFileSync(backedUp),
        format,
        'Die Hard',
        { year: 1989, genres: 'Action, Thriller, Crime' }
      );

      // The Folder cell still keys Die Hard (1988): the edit is the Year cell.
      const second = freshApi();
      const sheetPath = join(second.scratch, `edited.${format}`);
      writeFileSync(sheetPath, edited);
      const run = await importSheet(second.baseUrl, sheetPath, second.root);

      expect(run).toMatchObject({ added: 2, problems: [] });
      const dieHard = second.storage
        .listMovies({ sort: 'a-z' })
        .find((movie) => movie.title === 'Die Hard');
      expect(dieHard).toMatchObject({
        year: 1989,
        director: 'John McTiernan',
        cast: ['Bruce Willis', 'Alan Rickman'],
        rating: 8,
        watched: true,
      });
      expect(dieHard?.genres.map((genre) => genre.name)).toEqual([
        'Action',
        'Thriller',
        'Crime',
      ]);
    });
  }
);

describe.each(FORMATS)(
  'POST /api/backup (%s) — the row an edit did not touch',
  (format) => {
    it('leaves the row it did not edit as the backup wrote it', async () => {
      const first = freshApi();
      const backedUp = await backedUpFixture(first, format);
      const edited = await withRowEdited(
        readFileSync(backedUp),
        format,
        'Die Hard',
        { year: 1989, genres: 'Action, Thriller, Crime' }
      );

      // The Folder cell still keys Die Hard (1988): the edit is the Year cell.
      const second = freshApi();
      const sheetPath = join(second.scratch, `edited.${format}`);
      writeFileSync(sheetPath, edited);
      await importSheet(second.baseUrl, sheetPath, second.root);

      const amelie = second.storage
        .listMovies({ sort: 'a-z' })
        .find((movie) => movie.title === 'Amélie');
      expect(amelie).toMatchObject({
        year: 2001,
        director: 'Jean-Pierre Jeunet',
        cast: ['Audrey Tautou'],
        rating: 7,
        watched: false,
      });
      expect(amelie?.genres.map((genre) => genre.name)).toEqual([
        'Romance',
        'Comedy',
      ]);
    });
  }
);

// --- the round trip's missing half (40 — Import review, issue #333) --------------
//
// The same backup with one row edited, imported onto the library it came
// from rather than a fresh one: the edited field is filled on both sides and
// differs, so the held film ends the run as one `differs` **Problem** and its
// genres stay as they were; _Apply choices_ — the sheet's side chosen — then
// writes the edit. A film's year is never a difference, so the year is left
// as the backup wrote it.

describe.each(FORMATS)(
  'POST /api/backup (%s) — an edited row imported onto its own library',
  (format) => {
    async function editedOntoItsOwn() {
      const api = freshApi();
      const backedUp = await backedUpFixture(api, format);
      const edited = await withRowEdited(
        readFileSync(backedUp),
        format,
        'Die Hard',
        { year: 1988, genres: 'Action, Thriller, Crime' }
      );
      const sheetPath = join(api.scratch, `edited.${format}`);
      writeFileSync(sheetPath, edited);
      const dieHard = api.storage
        .listMovies({ sort: 'a-z' })
        .find((movie) => movie.title === 'Die Hard');
      expect(dieHard).toBeDefined();

      const run = await importSheet(api.baseUrl, sheetPath, api.root);
      return { api, run, id: dieHard?.id ?? '' };
    }

    const genresOf = (api: ReturnType<typeof freshApi>, id: string) =>
      api.storage.getMovie(id)?.genres.map((genre) => genre.name);

    it('lands as one differs Problem on the edited field, nothing imported', async () => {
      const { api, run, id } = await editedOntoItsOwn();

      expect(run).toMatchObject({ added: 0 });
      expect(run.problems).toHaveLength(1);
      const [problem] = run.problems;
      expect(problem).toMatchObject({ kind: 'differs', movieId: id });
      expect(
        problem.differences?.map((difference) => difference.field)
      ).toEqual(['genres']);
      expect(genresOf(api, id)).toEqual(['Action', 'Thriller']);
      expect(api.storage.countMovies()).toBe(2);
    });

    it('writes the edit once Apply choices takes the sheet’s side', async () => {
      const { api, run, id } = await editedOntoItsOwn();

      const response = await fetch(
        `${api.baseUrl}/api/sync/problems/${encodeURIComponent(run.problems[0].id)}/apply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ choices: { genres: 'sheet' } }),
        }
      );

      expect(response.status).toBe(204);
      expect(genresOf(api, id)).toEqual(['Action', 'Thriller', 'Crime']);
      const after = (await (
        await fetch(`${api.baseUrl}/api/sync/current`)
      ).json()) as CurrentSync;
      expect(after.problems).toEqual([]);
    });
  }
);

// --- the edges -------------------------------------------------------------------

/** The two awkward titles: a diacritic, then a comma and a double quote. */
function addAwkwardLibrary(storage: LibraryStorage): void {
  storage.addMovie(
    newMovie({
      title: 'Amélie',
      videoPath: 'Amélie (2001)/amelie.mkv',
      year: 2001,
      director: 'Jean-Pierre Jeunet',
      cast: ['Audrey Tautou'],
      rating: 7,
      genres: ['Romance', 'Comedy'],
      watched: true,
    })
  );
  storage.addMovie(
    newMovie({
      title: '"Whatever," she said',
      videoPath: 'Whatever she said (2015)/whatever.mkv',
      year: 2015,
      director: 'Zoë "Zed" Ríos',
      cast: ['Ana Sørensen', 'Peder "Pete" Vinge'],
      genres: ['Drama'],
    })
  );
}

/** The library as it stands, backed up to a folder of its own; the sheet's bytes. */
async function backedUpSheet(
  api: ReturnType<typeof freshApi>,
  format: BackupFormat
): Promise<Buffer> {
  const response = await postBackup(api.baseUrl, {
    format,
    destination: folder(api.dir, 'Backups'),
    images: false,
    subtitles: false,
  });
  expect(response.status).toBe(201);
  const { folder: written } = (await response.json()) as BackupResult;
  return readFileSync(join(written, '_meta', `familyflix-library.${format}`));
}

describe.each(FORMATS)(
  'POST /api/backup (%s) — the awkward title',
  (format) => {
    const filename = `familyflix-library.${format}`;

    it('reads back every awkward cell identically, A–Z by Folder key, which drops the quote', async () => {
      const api = freshApi();
      addAwkwardLibrary(api.storage);

      const rows = await readSheet(await backedUpSheet(api, format), filename);

      expect(rows.map((row) => row.title)).toEqual([
        'Amélie',
        '"Whatever," she said',
      ]);
      expect(rows[1]).toMatchObject({
        title: '"Whatever," she said',
        year: 2015,
        genres: ['Drama'],
        director: 'Zoë "Zed" Ríos',
        cast: ['Ana Sørensen', 'Peder "Pete" Vinge'],
        rating: null,
        watched: false,
      });
      expect(rows[0]).toMatchObject({
        title: 'Amélie',
        year: 2001,
        genres: ['Romance', 'Comedy'],
        director: 'Jean-Pierre Jeunet',
        cast: ['Audrey Tautou'],
        rating: 7,
        watched: true,
      });
    });
  }
);

describe('POST /api/backup (csv) — the BOM through the route and the reader', () => {
  it('writes the BOM ahead of the awkward titles, quoted as CSV quotes them', async () => {
    const api = freshApi();
    addAwkwardLibrary(api.storage);

    const bytes = await backedUpSheet(api, 'csv');
    const text = bytes.toString('utf8');

    expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(text).toContain('Amélie');
    expect(text).toContain('"""Whatever,"" she said"');
  });

  it('is stripped by the reader, so no title carries it', async () => {
    const api = freshApi();
    addAwkwardLibrary(api.storage);

    const rows = await readSheet(
      await backedUpSheet(api, 'csv'),
      'familyflix-library.csv'
    );

    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.title).not.toContain('\uFEFF');
    }
  });

  it('writes the BOM once, ahead of a header-only file too', async () => {
    const api = freshApi();

    const text = (await backedUpSheet(api, 'csv')).toString('utf8');

    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text.indexOf('\uFEFF', 1)).toBe(-1);
  });
});

describe.each(FORMATS)(
  'POST /api/backup (%s) — a library of none',
  (format) => {
    it('answers 201 with no titles, and a sheet the reader reads as no rows', async () => {
      const api = freshApi();

      const response = await postBackup(api.baseUrl, {
        format,
        destination: folder(api.dir, 'Backups'),
        images: false,
        subtitles: false,
      });

      expect(response.status).toBe(201);
      const result = (await response.json()) as BackupResult;
      expect(result).toMatchObject({ movieCount: 0, seriesCount: 0 });
      const bytes = readFileSync(
        join(result.folder, '_meta', `familyflix-library.${format}`)
      );
      expect(await readSheet(bytes, `familyflix-library.${format}`)).toEqual(
        []
      );
    });

    it('is the header row alone: the Sheet columns, nothing under them', async () => {
      const api = freshApi();

      const bytes = await backedUpSheet(api, format);

      const workbook = new ExcelJS.Workbook();
      if (format === 'xlsx') {
        await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
      } else {
        await workbook.csv.read(
          Readable.from([bytes.toString('utf8').replace(/^\uFEFF/, '')]),
          { map: (value: string) => value }
        );
      }
      const [sheet] = workbook.worksheets;
      expect(sheet.rowCount).toBe(1);
      expect(sheet.getRow(1).values).toEqual([undefined, ...SHEET_COLUMNS]);
    });
  }
);

describe('GET /api/backup — the summary as it stands now', () => {
  it('answers the count as it stands now, not as it stood at startup', async () => {
    const { storage, baseUrl } = freshApi();
    expect(await getSummary(baseUrl)).toMatchObject({ movieCount: 0 });

    addLibrary(storage);

    expect(await getSummary(baseUrl)).toMatchObject({
      movieCount: 3,
      seriesCount: 2,
      episodeCount: 5,
    });
  });
});
