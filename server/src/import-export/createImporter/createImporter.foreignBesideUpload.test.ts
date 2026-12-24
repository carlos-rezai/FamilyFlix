// @vitest-environment node
//
// 90, Drive handover, Phase 4 (issue #867): a sheet import reads the Foreign
// sheets beside the upload.
//
// One drive, two PCs. This PC's library scanned Movies and Series; the other
// PC then added Heat to Movies with its details and wrote that folder's
// **Library sheet**, a **Foreign sheet** here. Importing the Series sheet
// reads it first, as a **Folder scan** would: Heat comes in by its row, a
// detail the two hold differently is a **Sheet difference**, its hash is
// recorded at review and the sheet written at the close. A scanned folder
// whose sheet is this library's own, or with no hash stored, stays unread:
// a film dropped into it is a `no-row` **Problem**, where a read would have
// brought it in.
//
// Both libraries are real, as in `createImporter.foreignSheet.test.ts`.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createImporter, type Importer } from './createImporter';
import {
  createSqliteStorage,
  type LibraryStorage,
  type StoredLibraryFolder,
} from '../../library';
import { createMedia } from '../../media/createMedia/createMedia';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { LIBRARY_FIXTURE } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
  type LibrarySheet,
} from '../createLibrarySheet/createLibrarySheet';
import { readSheet } from '../readSheet/readSheet';
import type { ImportRun, Movie } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** What this PC says of Ronin, and what the other PC makes of it. */
const MINE = 'John Frankenheimer';
const THEIRS = 'J. Frankenheimer';

const HEAT = {
  director: 'Michael Mann',
  synopsis: 'A thief and a detective circle each other.',
};

/** A real video to lay each film's from. */
const VIDEO = readFileSync(
  join(LIBRARY_FIXTURE, 'root', 'Die Hard (1988)', 'Die.Hard.1988.1080p.mp4')
);

/** One PC: its library, its importer and its Library sheet writer. */
interface Pc {
  storage: LibraryStorage;
  importer: Importer;
  writer: LibrarySheet;
}

/** A PC with an empty library, its files under `dir`. */
function pcIn(dir: string): Pc {
  const media = join(dir, 'media');
  mkdirSync(media, { recursive: true });
  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const writer = createLibrarySheet({ storage });
  storage.onChange((folderIds) => writer.touch(folderIds));
  const importer = createImporter({
    storage,
    media: createMedia(media, unfittedArt()),
    playback: createPlayback(
      media,
      fixedSlot(null),
      (id) =>
        storage.libraryFolders().find((folder) => folder.id === id)?.path ??
        null
    ),
    librarySheet: writer,
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  return { storage, importer, writer };
}

/** Lay a film's Title folder and its one video under `root`. */
function layFilm(root: string, name: string): void {
  mkdirSync(join(root, name), { recursive: true });
  writeFileSync(
    join(root, name, `${name}.mkv`),
    Buffer.concat([VIDEO, Buffer.from(name)])
  );
}

/**
 * The snapshot once the run has reached review, or a failure if it never does.
 */
async function untilReview(importer: Importer): Promise<ImportRun> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const run = importer.current();
    if (run !== null && run.phase === 'review') {
      return run;
    }
    if (Date.now() > deadline) {
      throw new Error(`the run never reached review: ${JSON.stringify(run)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** A Folder scan over `folders`, linking, left in review. */
async function scanned(
  { importer }: Pc,
  folders: StoredLibraryFolder[]
): Promise<void> {
  await importer.scan(folders, false, 'link');
  await untilReview(importer);
}

/** _Finish_: the run let go, and every sheet it held caught up. */
async function finish({ importer, writer }: Pc): Promise<void> {
  await importer.cancel();
  await writer.flush();
}

/** The held film of this title read whole, `null` for none. */
function filmTitled({ storage }: Pc, title: string): Movie | null {
  const listed = storage
    .listMovies({ sort: 'a-z' })
    .find((movie) => movie.title === title);
  return listed === undefined ? null : storage.getMovie(listed.id);
}

/** The held film of this title, or a failure. */
function heldFilm(pc: Pc, title: string): Movie {
  const film = filmTitled(pc, title);
  if (film === null) {
    throw new Error(`the library holds no ${title}`);
  }
  return film;
}

const sheetOf = (root: string): string => join(root, LIBRARY_SHEET);

const hashOf = (bytes: Buffer): string =>
  createHash('sha256').update(bytes).digest('hex');

/** The sheet's row of this title, as the Sheet reader reads it. */
async function rowOnDisk(root: string, title: string) {
  const rows = await readSheet(readFileSync(sheetOf(root)), LIBRARY_SHEET);
  return rows.find((row) => row.title === title);
}

/**
 * The drive topped up: Movies (Ronin) and Series (Dark) scanned here and
 * their sheets written, then Heat added to Movies on the other PC with its
 * details, Ronin's director changed there when `ronin` says so, and the sheet
 * written there. Answers this PC, its Movies folder and the other PC's bytes.
 */
async function toppedUpDrive({ ronin = MINE } = {}) {
  const dir = sandboxRoot('familyflix-foreign-beside-');
  const movies = join(dir, 'Movies');
  const series = join(dir, 'Series');
  layFilm(movies, 'Ronin (1998)');
  const season = join(series, 'Dark (2017)', 'Season 01');
  mkdirSync(season, { recursive: true });
  writeFileSync(join(season, 'Dark S01E01.mkv'), VIDEO);

  const here = pcIn(join(dir, 'here'));
  const folder = here.storage.addLibraryFolder(movies);
  await scanned(here, [folder, here.storage.addLibraryFolder(series)]);
  here.storage.updateMovie(heldFilm(here, 'Ronin').id, { director: MINE });
  await finish(here);

  layFilm(movies, 'Heat (1995)');
  const foreign = await writtenElsewhere(dir, movies, (other) => {
    other.storage.updateMovie(heldFilm(other, 'Heat').id, HEAT);
    other.storage.updateMovie(heldFilm(other, 'Ronin').id, {
      director: ronin,
    });
  });
  expect(here.storage.sheetHash(folder.id)).not.toBe(hashOf(foreign));

  /** _Import from spreadsheet_ of the Series folder's sheet, left in review. */
  async function importSeries(): Promise<ImportRun> {
    await here.importer.start(sheetOf(series), false, 'link');
    return untilReview(here.importer);
  }

  return { dir, movies, here, folder, foreign, importSeries };
}

/** `root` scanned and edited on another PC, and the sheet it wrote there. */
async function writtenElsewhere(
  dir: string,
  root: string,
  edit: (other: Pc) => void = () => undefined
): Promise<Buffer> {
  const other = pcIn(join(dir, `other-${basename(root)}`));
  await scanned(other, [other.storage.addLibraryFolder(root)]);
  edit(other);
  await finish(other);
  return readFileSync(sheetOf(root));
}

/** Each Problem as `kind: title`. */
const problemsOf = (run: ImportRun): string[] =>
  run.problems.map(({ kind, title }) => `${kind}: ${title}`);

describe('createImporter.start: a Foreign sheet beside the upload', () => {
  it('brings its new film in by its row, with its details and no Problem', async () => {
    const { here, importSeries } = await toppedUpDrive();

    const run = await importSeries();

    expect(problemsOf(run)).toEqual([]);
    expect(heldFilm(here, 'Heat')).toMatchObject({ year: 1995, ...HEAT });
  });

  it('has its hash recorded at review, and is written at the close', async () => {
    const { movies, here, folder, foreign, importSeries } =
      await toppedUpDrive();
    here.storage.setFavorite(heldFilm(here, 'Ronin').id, true);

    await importSeries();
    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
    await finish(here);

    expect((await rowOnDisk(movies, 'Ronin'))?.favorite).toBe(true);
    expect((await rowOnDisk(movies, 'Heat'))?.director).toBe(HEAT.director);
    expect(here.storage.sheetHash(folder.id)).toBe(
      hashOf(readFileSync(sheetOf(movies)))
    );
  });

  it('files a detail it holds differently as a Sheet difference', async () => {
    const { here, importSeries } = await toppedUpDrive({ ronin: THEIRS });

    const run = await importSeries();

    expect(run.problems).toHaveLength(1);
    expect(run.problems[0]).toMatchObject({
      kind: 'differs',
      movieId: heldFilm(here, 'Ronin').id,
      differences: [
        { field: 'director', label: 'Director', mine: MINE, sheet: THEIRS },
      ],
    });
    expect(heldFilm(here, 'Ronin').director).toBe(MINE);
  });
});

describe('createImporter.start: the scanned folders it leaves unread', () => {
  it("reads the Foreign sheet, and not a folder's whose sheet is this library's own", async () => {
    const { dir, here, importSeries } = await toppedUpDrive();
    const kids = join(dir, 'Kids');
    layFilm(kids, 'Up (2009)');
    const kidsFolder = here.storage.addLibraryFolder(kids);
    await scanned(here, [kidsFolder]);
    await finish(here);
    expect(here.storage.sheetHash(kidsFolder.id)).toBe(
      hashOf(readFileSync(sheetOf(kids)))
    );
    layFilm(kids, 'Coco (2017)');

    const run = await importSeries();

    expect(filmTitled(here, 'Heat')).not.toBeNull();
    expect(problemsOf(run)).toEqual(['no-row: Coco (2017)']);
    expect(filmTitled(here, 'Coco')).toBeNull();
  });

  it('reads the Foreign sheet, and not that of a folder with no hash stored', async () => {
    const { dir, here, importSeries } = await toppedUpDrive();
    const kids = join(dir, 'Kids');
    layFilm(kids, 'Up (2009)');
    await writtenElsewhere(dir, kids);
    // Scanned before hashes were kept.
    const kidsFolder = here.storage.addLibraryFolder(kids);
    here.storage.markScanned([kidsFolder.id], new Date().toISOString());

    const run = await importSeries();

    expect(filmTitled(here, 'Heat')).not.toBeNull();
    expect(problemsOf(run)).toEqual(['no-row: Up (2009)']);
    expect(filmTitled(here, 'Up')).toBeNull();
    expect(here.storage.sheetHash(kidsFolder.id)).toBeNull();
  });
});
