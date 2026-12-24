// @vitest-environment node
//
// 90, Drive handover, Phase 2: "Import as never doubles" (issue #864).
//
// _Import as_ asks whether the film is held over the library as it is at the
// press, not as it was when the run read it:
//
// - a film that became held while the review was open is linked to the folder,
//   logged _Already in library_ and answered `imported`; nothing is added and
//   its row comes off;
// - a held film whose video is missing is **Found again**, and its `missing`
//   row comes off with the `no-row` one;
// - two presses at once take turns, so the second finds what the first added
//   (issue #874).
//
// _Import all as guessed_ over two folders of one film is
// `routes.importManyGuessed.test.ts`'; a film not held, imported as before, is
// `createImporter.importGuessed.test.ts`'.
//
// The runs are real, `createImporter.heldNoRow.test.ts`' sandbox.

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createImporter, type Importer } from './createImporter';
import {
  createSqliteStorage,
  type LibraryStorage,
  type StoredLibraryFolder,
} from '../../library';
import { createMedia } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { LIBRARY_FIXTURE } from '../../test-support/libraryFixture/libraryFixture';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import type { ImportRun } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** A real video, laid under every name a test wants. */
const VIDEO = join(
  LIBRARY_FIXTURE,
  'root',
  'Die Hard (1988)',
  'Die.Hard.1988.1080p.mp4'
);

const HEADER = 'Type,Folder,Season,Episode,Title,Year,Genres';

const movieRow = (title: string, year: number): string =>
  `Movie,${title} (${year}),,,${title},${year},Drama`;

const HEAT = movieRow('Heat', 1995);

interface Sandbox {
  dir: string;
  /** The managed media directory. */
  media: string;
  storage: LibraryStorage;
  importer: Importer;
}

/** An empty library. */
function sandbox(): Sandbox {
  const dir = sandboxRoot('familyflix-import-as-held-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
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
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  return { dir, media, storage, importer };
}

/** A sheet of these rows, written at this path. */
function writeRows(path: string, rows: string[]): string {
  writeFileSync(path, `${[HEADER, ...rows].join('\n')}\n`);
  return path;
}

/** A Library folder on disk and listed, holding these videos. */
function layFolder(
  box: Sandbox,
  name: string,
  videos: string[]
): StoredLibraryFolder {
  const root = join(box.dir, name);
  for (const video of videos) {
    mkdirSync(join(root, video, '..'), { recursive: true });
    copyFileSync(VIDEO, join(root, video));
  }
  return box.storage.addLibraryFolder(root);
}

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

/** A Link run of a sheet naming Heat alone, left open in review. */
async function openReview(box: Sandbox): Promise<ImportRun> {
  await box.importer.start(
    writeRows(join(box.dir, 'sheet.csv'), [HEAT]),
    false,
    'link'
  );
  return untilReview(box.importer);
}

/** The run as it stands after a press. */
function runOf(box: Sandbox): ImportRun {
  const run = box.importer.current();
  if (run === null) {
    throw new Error('the run is gone');
  }
  return run;
}

/** The id of the one Problem of this kind and title. */
function problemId(run: ImportRun, kind: string, title: string): string {
  const found = run.problems.filter(
    (problem) => problem.kind === kind && problem.title === title
  );
  if (found.length !== 1) {
    throw new Error(`one ${kind} ${title}: ${JSON.stringify(run.problems)}`);
  }
  return found[0].id;
}

/** Each Problem as its kind and title. */
const problemsOf = (run: ImportRun): string[] =>
  run.problems.map((problem) => `${problem.kind}: ${problem.title}`);

const titlesOf = (storage: LibraryStorage): string[] =>
  storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title);

const linesOf = (run: ImportRun, start: string): string[] =>
  run.log.map((line) => line.text).filter((text) => text.startsWith(start));

describe('createImporter.importGuessed: a film held since the run read it', () => {
  /** Ronin and Aliens in no row, neither held as the review opens. */
  async function unheldInReview() {
    const box = sandbox();
    const folder = layFolder(box, 'Movies', [
      'Aliens (1986)/aliens.mp4',
      'Heat (1995)/heat.mp4',
      'Ronin (1998)/ronin.mp4',
    ]);
    const run = await openReview(box);
    return { box, folder, ronin: problemId(run, 'no-row', 'Ronin (1998)') };
  }

  /** Ronin added by hand, its copied video there. */
  function addRonin(box: Sandbox): string {
    mkdirSync(join(box.media, 'ronin-1998'));
    copyFileSync(VIDEO, join(box.media, 'ronin-1998', 'video.mp4'));
    return box.storage.addMovie(
      newMovie({
        title: 'Ronin',
        year: 1998,
        videoPath: 'ronin-1998/video.mp4',
      })
    ).id;
  }

  it('adds nothing for a film added by hand, and takes its row off', async () => {
    const { box, ronin } = await unheldInReview();
    addRonin(box);

    const outcome = await box.importer.importGuessed(ronin);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(titlesOf(box.storage)).toEqual(['Heat', 'Ronin']);
    expect(problemsOf(runOf(box))).toEqual(['no-row: Aliens (1986)']);
  });

  it('links it to the folder and logs it Already in library', async () => {
    const { box, folder, ronin } = await unheldInReview();
    const id = addRonin(box);

    await box.importer.importGuessed(ronin);

    expect(box.storage.titleSource(id)).toMatchObject({
      folderId: folder.id,
      sourceFolder: 'Ronin (1998)',
    });
    expect(box.storage.getMovie(id)?.videoPath).toBe('ronin-1998/video.mp4');
    expect(linesOf(runOf(box), '· Already in library')).toEqual([
      '· Already in library Ronin (1998)',
    ]);
  });

  it('adds nothing for a film held by its video under another title', async () => {
    const { box, folder, ronin } = await unheldInReview();
    box.storage.addMovie(
      newMovie({
        title: 'The Samurai Job',
        year: 1998,
        videoPath: 'Ronin (1998)/ronin.mp4',
        videoFolderId: folder.id,
      })
    );

    const outcome = await box.importer.importGuessed(ronin);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(titlesOf(box.storage)).toEqual(['Heat', 'The Samurai Job']);
    expect(problemsOf(runOf(box))).toEqual(['no-row: Aliens (1986)']);
  });
});

describe('createImporter.importGuessed: a held film whose video is missing', () => {
  /**
   * Two held films whose missing videos share a file name, so the run can't
   * tell whose the found one is: a `missing` row each, and a `no-row` for the
   * folder. Taking one out leaves the other the only film it can be.
   */
  async function missingInReview() {
    const box = sandbox();
    const folder = layFolder(box, 'Movies', [
      'Heat (1995)/heat.mp4',
      'Ronin (1998)/film.mp4',
    ]);
    const addMissing = (title: string, lost: string): string => {
      const { id } = box.storage.addMovie(
        newMovie({
          title,
          year: 1998,
          rating: 9,
          videoPath: `${lost}/film.mp4`,
          videoFolderId: folder.id,
        })
      );
      box.storage.setSourceFolder(id, folder.id, lost);
      return id;
    };
    const held = addMissing('The Samurai Job', 'Samurai');
    addMissing('Another Film', 'Another');
    const run = await openReview(box);
    const ronin = problemId(run, 'no-row', 'Ronin (1998)');
    problemId(run, 'missing', 'The Samurai Job');
    box.importer.takeOutMissing(problemId(run, 'missing', 'Another Film'));
    return { box, folder, held, ronin };
  }

  it('finds it again in the folder, and adds nothing', async () => {
    const { box, folder, held, ronin } = await missingInReview();

    const outcome = await box.importer.importGuessed(ronin);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(titlesOf(box.storage)).toEqual(['Heat', 'The Samurai Job']);
    expect(box.storage.getMovie(held)).toMatchObject({
      rating: 9,
      videoPath: 'Ronin (1998)/film.mp4',
      videoFolderId: folder.id,
    });
    expect(box.storage.titleSource(held)).toMatchObject({
      folderId: folder.id,
      sourceFolder: 'Ronin (1998)',
    });
    expect(linesOf(runOf(box), '✓ Updated')).toEqual([
      expect.stringMatching(/The Samurai Job.*— .*\bvideo\b/),
    ]);
  });

  it('takes its missing row off with the no-row one', async () => {
    const { box, ronin } = await missingInReview();

    await box.importer.importGuessed(ronin);

    expect(problemsOf(runOf(box))).toEqual([]);
  });
});

describe('createImporter.importGuessed: two presses at once', () => {
  it.each(['link', 'copy'] as const)(
    'adds one film for its two folders, in %s mode',
    async (mode) => {
      const box = sandbox();
      layFolder(box, 'Movies', [
        'Heat (1995)/heat.mp4',
        'Ronin (1998)/ronin.mp4',
      ]);
      layFolder(box, 'More Movies', ['Ronin (1998)/ronin.mp4']);
      await box.importer.start(
        writeRows(join(box.dir, 'sheet.csv'), [HEAT]),
        false,
        mode
      );
      const { problems } = await untilReview(box.importer);
      expect(problems.map((problem) => problem.kind)).toEqual([
        'no-row',
        'no-row',
      ]);

      const outcomes = await Promise.all(
        problems.map((problem) => box.importer.importGuessed(problem.id))
      );

      expect(outcomes).toEqual([{ kind: 'imported' }, { kind: 'imported' }]);
      expect(titlesOf(box.storage)).toEqual(['Heat', 'Ronin']);
      expect(problemsOf(runOf(box))).toEqual([]);
    }
  );
});
