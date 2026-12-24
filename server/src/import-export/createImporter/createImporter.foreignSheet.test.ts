// @vitest-environment node
//
// 90, Drive handover, Phase 3 (issue #866): a run takes in a Foreign sheet.
//
// One drive, two PCs. This PC's library scanned the drive and wrote its
// **Library sheet**; the other PC then added a film with its details and wrote
// the sheet anew, so here it is a **Foreign sheet**, which the **Library sheet
// writer** leaves alone. A run that reads it records the hash of the bytes it
// read as it reaches review, and its close then writes the sheet as ever. A
// run cancelled before review records nothing, nor does one over a sheet the
// **Sheet reader** refuses, or one that never read the folder.
//
// Both libraries are real: on disk, each with its own importer and its own
// writer wired to `LibraryStorage.onChange` as the server wires it, over one
// Library folder laid from nothing in a sandbox.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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
import { foldersToScan } from '../foldersToScan/foldersToScan';
import { readSheet } from '../readSheet/readSheet';
import type { ImportRun, Movie } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

const DIRECTOR = 'John Frankenheimer';

/** A sheet the Sheet reader refuses: its header holds no title column. */
const REFUSED = Buffer.from('garbled;bytes\r\n1;2\r\n');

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
 * The drive topped up: Heat scanned here and the sheet written, then Ronin
 * added on the other PC with its details and the sheet written there. Answers
 * this PC, its Library folder and the other PC's bytes, a Foreign sheet here.
 */
async function toppedUpDrive() {
  const dir = sandboxRoot('familyflix-foreign-sheet-');
  const root = join(dir, 'Movies');
  layFilm(root, 'Heat (1995)');
  const here = pcIn(join(dir, 'here'));
  const folder = here.storage.addLibraryFolder(root);
  await scanned(here, [folder]);
  await finish(here);
  const own = readFileSync(sheetOf(root));

  layFilm(root, 'Ronin (1998)');
  const other = pcIn(join(dir, 'other'));
  await scanned(other, [other.storage.addLibraryFolder(root)]);
  other.storage.updateMovie(heldFilm(other, 'Ronin').id, {
    director: DIRECTOR,
  });
  await finish(other);
  const foreign = readFileSync(sheetOf(root));
  expect(foreign.equals(own)).toBe(false);

  /** Heart Heat on this PC, and let the writer have its say. */
  async function heartHeat(): Promise<void> {
    here.storage.setFavorite(heldFilm(here, 'Heat').id, true);
    await here.writer.flush();
  }

  return { dir, root, here, folder, own, foreign, heartHeat };
}

describe('createImporter.scan: a Foreign sheet', () => {
  it('brings the new film in with its details after a heart, and the sheet then holds both', async () => {
    const { root, here, heartHeat } = await toppedUpDrive();
    await heartHeat();

    await scanned(here, foldersToScan(here.storage.libraryFolders(), 'all'));
    await finish(here);

    expect(heldFilm(here, 'Ronin').director).toBe(DIRECTOR);
    expect(heldFilm(here, 'Heat').isFavorite).toBe(true);
    expect((await rowOnDisk(root, 'Ronin'))?.director).toBe(DIRECTOR);
    expect((await rowOnDisk(root, 'Heat'))?.favorite).toBe(true);
  });

  it('has the hash of the bytes read recorded at review', async () => {
    const { here, folder, foreign } = await toppedUpDrive();

    await scanned(here, [folder]);

    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
  });

  it('is left as it was by a cancelled run, its hash not recorded', async () => {
    const { root, here, folder, own, foreign, heartHeat } =
      await toppedUpDrive();
    await heartHeat();
    // Cancelled as Ronin lands: the sheet is read, review not reached.
    let cancelled: Promise<void> | undefined;
    here.storage.onChange(() => {
      if (cancelled === undefined && filmTitled(here, 'Ronin') !== null) {
        cancelled = here.importer.cancel();
      }
    });

    await here.importer.scan([folder], false, 'link');
    await expect
      .poll(() => cancelled !== undefined, { timeout: 10_000 })
      .toBe(true);
    await cancelled;
    await here.writer.flush();

    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(own));
    expect(readFileSync(sheetOf(root)).equals(foreign)).toBe(true);
  });

  it('changed again during review is left alone at the close', async () => {
    const { root, here, folder, foreign } = await toppedUpDrive();
    await scanned(here, [folder]);
    const again = Buffer.from(
      foreign.toString('utf8').replace(DIRECTOR, 'J. Frankenheimer')
    );
    expect(again.equals(foreign)).toBe(false);
    writeFileSync(sheetOf(root), again);

    await finish(here);

    expect(readFileSync(sheetOf(root)).equals(again)).toBe(true);
    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
  });

  it('is neither read nor recorded by Scan new folders', async () => {
    const { dir, root, here, folder, own, foreign, heartHeat } =
      await toppedUpDrive();
    await heartHeat();
    const kids = join(dir, 'Kids');
    layFilm(kids, 'Up (2009)');
    here.storage.addLibraryFolder(kids);

    await scanned(here, foldersToScan(here.storage.libraryFolders(), 'new'));
    await finish(here);

    expect(filmTitled(here, 'Up')).not.toBeNull();
    expect(filmTitled(here, 'Ronin')).toBeNull();
    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(own));
    expect(readFileSync(sheetOf(root)).equals(foreign)).toBe(true);
  });
});

describe('createImporter.scan: a sheet the reader refuses', () => {
  it('is not recorded and is left as it was, beside one that reads', async () => {
    const { dir, here, folder, foreign } = await toppedUpDrive();
    const kids = join(dir, 'Kids');
    layFilm(kids, 'Up (2009)');
    mkdirSync(dirname(sheetOf(kids)));
    writeFileSync(sheetOf(kids), REFUSED);
    const kidsFolder = here.storage.addLibraryFolder(kids);

    await scanned(here, [folder, kidsFolder]);
    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
    expect(here.storage.sheetHash(kidsFolder.id)).toBeNull();
    await finish(here);

    expect(filmTitled(here, 'Up')).not.toBeNull();
    expect(here.storage.sheetHash(kidsFolder.id)).toBeNull();
    expect(readFileSync(sheetOf(kids)).equals(REFUSED)).toBe(true);
  });
});

describe('createImporter.start: the hash of a sheet an upload read', () => {
  it("is recorded at review for an upload that is a folder's own", async () => {
    const { root, here, folder, foreign } = await toppedUpDrive();

    await here.importer.start(sheetOf(root), false, 'link');
    await untilReview(here.importer);

    expect(here.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
    expect(heldFilm(here, 'Ronin').director).toBe(DIRECTOR);
  });

  it("is recorded at review for a New folder's own, read beside the upload", async () => {
    const { dir, root, foreign } = await toppedUpDrive();
    const third = pcIn(join(dir, 'third'));
    const folder = third.storage.addLibraryFolder(root);
    const upload = join(dir, 'library.csv');
    writeFileSync(upload, 'Title,Year\nHeat,1995\n');

    await third.importer.start(upload, false, 'link');
    await untilReview(third.importer);

    expect(third.storage.sheetHash(folder.id)).toBe(hashOf(foreign));
  });
});
