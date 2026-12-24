// @vitest-environment node
//
// 90, Drive handover: "the Folder picker never doubles" (issue #879).
//
// A press on the **Folder picker** asks whether the film is held over the
// library as it is at the press, as _Import as_ does:
//
// - a film that became held while the review was open is linked to the picked
//   folder and answered `imported`; nothing is added and its row comes off,
//   whatever number of videos the folder holds;
// - it takes its row's **Sheet fills**, as a film a row names does in the run,
//   and its **Sheet differences** are the `differs` Problem the row is redrawn
//   as, in its place;
// - one whose video is missing is **Found again**, and its `missing` row comes
//   off too;
// - a pick and an _Import as_ at once take turns, so the second finds what the
//   first added.
//
// A film not held, imported as before, is `createImporter.folderPicker.test.ts`'.
// The runs are real, `createImporter.importGuessedHeld.test.ts`' sandbox.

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
import type { ImportMode, ImportRun, NewMovie } from '@/types';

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

/** Ronin's row, naming its Title folder by this Folder key. */
const roninRow = (folder = 'Ronin (1998)'): string =>
  `Movie,${folder},,,Ronin,1998,Drama`;

interface Sandbox {
  dir: string;
  /** The managed media directory. */
  media: string;
  storage: LibraryStorage;
  importer: Importer;
}

/** An empty library. */
function sandbox(): Sandbox {
  const dir = sandboxRoot('familyflix-pick-held-');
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

/** A run of these rows over what is listed, left open in review. */
async function openReview(
  box: Sandbox,
  rows: string[],
  mode: ImportMode = 'link'
): Promise<ImportRun> {
  await box.importer.start(
    writeRows(join(box.dir, 'sheet.csv'), rows),
    false,
    mode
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

/** Ronin's row, `ambiguous` over a folder in each of two Library folders. */
async function ambiguousInReview(videos: string[] = ['ronin.mp4']) {
  const box = sandbox();
  layFolder(box, 'Movies', ['Ronin (1998)/ronin.mp4']);
  const second = layFolder(
    box,
    'More Movies',
    videos.map((video) => `Ronin (1998)/${video}`)
  );
  // A row before it and one after, so its place can be told.
  const run = await openReview(box, [
    'Movie,Alien (1979),,,Alien,1979,Drama',
    roninRow(),
    'Movie,Big (1988),,,Big,1988,Drama',
  ]);
  return {
    box,
    second,
    folder: join(second.path, 'Ronin (1998)'),
    ronin: problemId(run, 'ambiguous', 'Ronin'),
  };
}

/** Ronin added by hand, its copied video there. */
function addRonin(box: Sandbox, fields: Partial<NewMovie> = {}): string {
  mkdirSync(join(box.media, 'ronin-1998'));
  copyFileSync(VIDEO, join(box.media, 'ronin-1998', 'video.mp4'));
  return box.storage.addMovie(
    newMovie({
      title: 'Ronin',
      year: 1998,
      genres: ['Drama'],
      videoPath: 'ronin-1998/video.mp4',
      ...fields,
    })
  ).id;
}

const genresOf = (box: Sandbox, id: string): string[] | undefined =>
  box.storage.getMovie(id)?.genres.map((genre) => genre.name);

/** The two rows beside Ronin's, which no press touches. */
const BESIDE = ['no-folder: Alien', 'no-folder: Big'];

describe('createImporter.pick: a film held since the run read it', () => {
  it('adds nothing for a film added by hand, and takes its row off', async () => {
    const { box, folder, ronin } = await ambiguousInReview();
    addRonin(box);

    const outcome = await box.importer.pick(ronin, folder);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(titlesOf(box.storage)).toEqual(['Ronin']);
    expect(problemsOf(runOf(box))).toEqual(BESIDE);
  });

  it('links it to the picked folder and logs it Already in library', async () => {
    const { box, second, folder, ronin } = await ambiguousInReview();
    const id = addRonin(box);

    await box.importer.pick(ronin, folder);

    expect(box.storage.titleSource(id)).toMatchObject({
      folderId: second.id,
      sourceFolder: 'Ronin (1998)',
    });
    expect(box.storage.getMovie(id)?.videoPath).toBe('ronin-1998/video.mp4');
    expect(linesOf(runOf(box), '· Already in library')).toEqual([
      '· Already in library Ronin (1998)',
    ]);
  });

  it('links it to a folder of several videos, asking for no film', async () => {
    const { box, second, folder, ronin } = await ambiguousInReview([
      'ronin.mp4',
      'making of.mp4',
    ]);
    const id = addRonin(box);

    const outcome = await box.importer.pick(ronin, folder);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(box.storage.titleSource(id)?.folderId).toBe(second.id);
    expect(problemsOf(runOf(box))).toEqual(BESIDE);
  });
});

describe('createImporter.pick: a held film and its Sheet row', () => {
  it('fills what the film leaves empty, on its Updated line', async () => {
    const { box, folder, ronin } = await ambiguousInReview();
    const id = addRonin(box, { genres: [] });

    const outcome = await box.importer.pick(ronin, folder);

    expect(outcome).toEqual({ kind: 'imported' });
    expect(genresOf(box, id)).toEqual(['Drama']);
    expect(linesOf(runOf(box), '✓ Updated')).toEqual([
      expect.stringMatching(/Ronin.*— .*\bgenres\b/),
    ]);
    expect(linesOf(runOf(box), '· Already in library')).toEqual([]);
  });

  it('redraws the row as differs, in its place, where the two disagree', async () => {
    const { box, folder, ronin } = await ambiguousInReview();
    const id = addRonin(box, { genres: ['Comedy'] });

    const outcome = await box.importer.pick(ronin, folder);

    const run = runOf(box);
    expect(problemsOf(run)).toEqual([
      BESIDE[0],
      'differs: Ronin (1998)',
      BESIDE[1],
    ]);
    expect(outcome).toEqual({ kind: 'redrawn', problem: run.problems[1] });
    expect(genresOf(box, id)).toEqual(['Comedy']);
  });

  it('takes the sheet’s side of that row on Apply choices', async () => {
    const { box, folder, ronin } = await ambiguousInReview();
    const id = addRonin(box, { genres: ['Comedy'] });
    await box.importer.pick(ronin, folder);

    const applied = box.importer.apply(
      problemId(runOf(box), 'differs', 'Ronin (1998)'),
      { genres: 'sheet' }
    );

    expect(applied).toBe(true);
    expect(genresOf(box, id)).toEqual(['Drama']);
    expect(problemsOf(runOf(box))).toEqual(BESIDE);
  });
});

describe('createImporter.pick: a held film whose video is missing', () => {
  it('finds it again in the picked folder, its missing row off too', async () => {
    const box = sandbox();
    layFolder(box, 'Movies', ['Ronin (1998)/ronin.mp4']);
    const second = layFolder(box, 'More Movies', ['Ronin (1998)/ronin.mp4']);
    // Held under a title of its own: only its file's name says it is Ronin's.
    const { id } = box.storage.addMovie(
      newMovie({
        title: 'The Samurai Job',
        year: 1998,
        rating: 9,
        genres: ['Drama'],
        videoPath: 'Samurai/ronin.mp4',
        videoFolderId: second.id,
      })
    );
    box.storage.setSourceFolder(id, second.id, 'Samurai');
    const run = await openReview(box, [roninRow()]);
    problemId(run, 'missing', 'The Samurai Job');

    await box.importer.pick(
      problemId(run, 'ambiguous', 'Ronin'),
      join(second.path, 'Ronin (1998)')
    );

    expect(titlesOf(box.storage)).toEqual(['The Samurai Job']);
    expect(box.storage.getMovie(id)).toMatchObject({
      rating: 9,
      videoPath: 'Ronin (1998)/ronin.mp4',
      videoFolderId: second.id,
    });
    expect(
      runOf(box).problems.filter((problem) => problem.kind === 'missing')
    ).toEqual([]);
  });
});

describe('createImporter.pick: a press beside an Import as', () => {
  it.each(['link', 'copy'] as const)(
    'adds one film for the two, in %s mode',
    async (mode) => {
      const box = sandbox();
      const cut = 'Ronin Cut (1998)';
      layFolder(box, 'Movies', [`${cut}/cut.mp4`, 'Ronin (1998)/ronin.mp4']);
      const second = layFolder(box, 'More Movies', [`${cut}/cut.mp4`]);
      const run = await openReview(box, [roninRow(cut)], mode);

      const outcomes = await Promise.all([
        box.importer.importGuessed(problemId(run, 'no-row', 'Ronin (1998)')),
        box.importer.pick(
          problemId(run, 'ambiguous', 'Ronin'),
          join(second.path, cut)
        ),
      ]);

      expect(outcomes).toEqual([{ kind: 'imported' }, { kind: 'imported' }]);
      expect(titlesOf(box.storage)).toEqual(['Ronin']);
      expect(problemsOf(runOf(box))).toEqual([]);
    }
  );
});
