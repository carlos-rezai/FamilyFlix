// @vitest-environment node
//
// 90, Drive handover, Phase 1: "A true review: films" (issue #862).
//
// A sheet run files a folder no row names as a `no-row` **Problem** only when
// the run did not read it by its folder's own sheet and its film isn't held:
//
// - of two movie folders, each with its own **Library sheet**, one sheet
//   uploaded imports both with no Problem, and the other after it adds nothing;
// - a held film in no row is linked to where it was found, **Found again** when
//   its video was missing, and otherwise logged _Already in library_;
// - a new film in no row is still a `no-row` Problem;
// - a folder that failed under its own sheet is that one Problem alone, named
//   by the uploaded sheet too or not (issue #876);
// - a show that failed there is not tried again by the uploaded row, and one
//   that partly came in still takes that row's **Sheet fills** (issue #878).
//
// The runs are real: Library folders laid from nothing in a sandbox, a real
// `Media` over a sandbox managed directory, and the absent **Playback
// component**, resolving a **Linked video** under its Library folder.

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createImporter, type Importer } from './createImporter';
import {
  createSqliteStorage,
  type LibraryStorage,
  type StoredLibraryFolder,
} from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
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
import { linkedRoot } from '../../test-support/linkedRoot/linkedRoot';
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
const RONIN = movieRow('Ronin', 1998);
const ALIENS = movieRow('Aliens', 1986);

interface Sandbox {
  dir: string;
  /** The managed media directory. */
  media: string;
  storage: LibraryStorage;
  importer: Importer;
}

/** An empty library; `wrap` stands in front of the real `Media`. */
function sandbox(wrap: (media: Media) => Media = (media) => media): Sandbox {
  const dir = sandboxRoot('familyflix-held-no-row-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const importer = createImporter({
    storage,
    media: wrap(createMedia(media, unfittedArt())),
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

/** One subtitle of a film or an episode: its video is linked, so a copy that fails is this one. */
function layTrack(
  folder: StoredLibraryFolder,
  under: string,
  name: string,
  tag = ''
): void {
  const at = join(folder.path, under, 'Subtitles', tag);
  mkdirSync(at, { recursive: true });
  writeFileSync(join(at, name), '1\n00:00:01,000 --> 00:00:02,000\nHello.\n');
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

/** The folder's own **Library sheet**, of these rows. */
function layOwnSheet(folder: StoredLibraryFolder, rows: string[]): string {
  mkdirSync(join(folder.path, '_meta'));
  return writeRows(join(folder.path, '_meta', 'familyflix-library.csv'), rows);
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

/** One whole sheet run, then the run let go, so another may start. */
async function upload(box: Sandbox, sheet: string): Promise<ImportRun> {
  await box.importer.start(sheet);
  const run = await untilReview(box.importer);
  await box.importer.cancel();
  return run;
}

/** Each Problem as its kind and title. */
const problemsOf = (run: ImportRun): string[] =>
  run.problems.map((problem) => `${problem.kind}: ${problem.title}`);

const titlesOf = (storage: LibraryStorage): string[] =>
  storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title);

describe('createImporter.start: folders that each hold their own sheet', () => {
  /** Two movie folders, neither scanned, and the sheet of each. */
  function twoMovieFolders(box: Sandbox): {
    first: string;
    second: string;
    two: StoredLibraryFolder;
  } {
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'More Movies', [
      'Aliens (1986)/aliens.mp4',
      'Ronin (1998)/ronin.mp4',
    ]);
    return {
      first: layOwnSheet(one, [HEAT]),
      second: layOwnSheet(two, [ALIENS, RONIN]),
      two,
    };
  }

  it('imports two movie folders from one sheet with no Problem', async () => {
    const box = sandbox();
    const { first } = twoMovieFolders(box);

    const run = await upload(box, first);

    expect(titlesOf(box.storage)).toEqual(['Aliens', 'Heat', 'Ronin']);
    expect(problemsOf(run)).toEqual([]);
  });

  it('lists no Problem and adds nothing for the second folder’s sheet after it', async () => {
    const box = sandbox();
    const { first, second } = twoMovieFolders(box);
    await upload(box, first);

    const run = await upload(box, second);

    expect(titlesOf(box.storage)).toEqual(['Aliens', 'Heat', 'Ronin']);
    expect(problemsOf(run)).toEqual([]);
  });

  it('lists no film for a Series sheet imported after the Movies one', async () => {
    const box = sandbox();
    const movies = layFolder(box, 'Movies', [
      'Heat (1995)/heat.mp4',
      'Ronin (1998)/ronin.mp4',
    ]);
    const series = layFolder(box, 'Series', [
      'Tidewater (2018)/Season 01/Tidewater.S01E01.mp4',
    ]);
    const moviesSheet = layOwnSheet(movies, [HEAT, RONIN]);
    const seriesSheet = layOwnSheet(series, [
      'Series,Tidewater (2018),,,Tidewater,2018,Drama',
    ]);
    await upload(box, moviesSheet);

    const run = await upload(box, seriesSheet);

    expect(titlesOf(box.storage)).toEqual(['Heat', 'Ronin']);
    expect(problemsOf(run)).toEqual([]);
  });

  it('files a film whose copy failed under its own sheet once, as failed', async () => {
    const box = sandbox((media) => ({
      ...media,
      copyIn: async (...args) => {
        if (args[1].includes('aliens')) {
          throw new Error('the disk is full');
        }
        return media.copyIn(...args);
      },
    }));
    const { first, two } = twoMovieFolders(box);
    layTrack(two, 'Aliens (1986)', 'aliens.srt');

    const run = await upload(box, first);

    expect(titlesOf(box.storage)).toEqual(['Heat', 'Ronin']);
    expect(run.problems.map((problem) => problem.kind)).toEqual(['failed']);
  });

  it('files a folder of several videos under its own sheet once, as no-video', async () => {
    const box = sandbox();
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'More Movies', [
      'Aliens (1986)/aliens.mp4',
      'Aliens (1986)/making of.mp4',
    ]);
    const first = layOwnSheet(one, [HEAT]);
    layOwnSheet(two, [ALIENS]);

    const run = await upload(box, first);

    expect(run.problems.map((problem) => problem.kind)).toEqual(['no-video']);
  });
});

describe('createImporter.start: a held film no row names', () => {
  /** Heat, named by the uploaded sheet, beside Ronin and Aliens, not named. */
  function unnamedBeside(box: Sandbox): {
    folder: StoredLibraryFolder;
    sheet: string;
  } {
    return {
      folder: layFolder(box, 'Movies', [
        'Aliens (1986)/aliens.mp4',
        'Heat (1995)/heat.mp4',
        'Ronin (1998)/ronin.mp4',
      ]),
      sheet: writeRows(join(box.dir, 'sheet.csv'), [HEAT]),
    };
  }

  /** Ronin held by hand, its copied video there. */
  function heldRonin(box: Sandbox): string {
    const elsewhere = join(box.media, '..', 'Elsewhere');
    mkdirSync(elsewhere);
    copyFileSync(VIDEO, join(elsewhere, 'video.mp4'));
    return box.storage.addMovie(
      newMovie({
        title: 'Ronin',
        year: 1998,
        videoPath: 'video.mp4',
        videoFolderId: linkedRoot(box.storage, elsewhere),
      })
    ).id;
  }

  it('logs it Already in library and links it to its folder', async () => {
    const box = sandbox();
    const { folder, sheet } = unnamedBeside(box);
    const id = heldRonin(box);

    await upload(box, sheet);
    expect(box.storage.titleSource(id)).toMatchObject({
      folderId: folder.id,
      sourceFolder: 'Ronin (1998)',
    });
    expect(box.storage.getMovie(id)?.videoPath).toBe('video.mp4');
  });

  it('files only the new film beside it as no-row', async () => {
    const box = sandbox();
    const { sheet } = unnamedBeside(box);
    heldRonin(box);

    const run = await upload(box, sheet);

    expect(titlesOf(box.storage)).toEqual(['Heat', 'Ronin']);
    expect(problemsOf(run)).toEqual(['no-row: Aliens (1986)']);
  });

  it('finds it again when its video was missing', async () => {
    const box = sandbox();
    const { folder, sheet } = unnamedBeside(box);
    // Held under a title of its own: only its file's name says it is Ronin's.
    const { id } = box.storage.addMovie(
      newMovie({
        title: 'The Samurai Job',
        year: 1998,
        rating: 9,
        videoPath: 'gone/ronin.mp4',
      })
    );

    const run = await upload(box, sheet);

    expect(titlesOf(box.storage)).toEqual(['Heat', 'The Samurai Job']);
    expect(box.storage.getMovie(id)).toMatchObject({
      rating: 9,
      videoPath: 'Ronin (1998)/ronin.mp4',
    });
    expect(box.storage.titleSource(id)).toMatchObject({
      folderId: folder.id,
      sourceFolder: 'Ronin (1998)',
    });
    expect(problemsOf(run)).toEqual(['no-row: Aliens (1986)']);
  });
});

describe('createImporter.start: a film both sheets name, failing under its own', () => {
  it('files a folder of several videos once, as no-video', async () => {
    const box = sandbox();
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'More Movies', [
      'Aliens (1986)/aliens.mp4',
      'Aliens (1986)/making of.mp4',
    ]);
    const first = layOwnSheet(one, [HEAT, ALIENS]);
    layOwnSheet(two, [ALIENS]);

    const run = await upload(box, first);

    expect(problemsOf(run)).toEqual(['no-video: Aliens']);
  });

  it('files a copy that failed once, as failed', async () => {
    const box = sandbox((media) => ({
      ...media,
      copyIn: async (...args) => {
        if (args[1].includes('aliens')) {
          throw new Error('the disk is full');
        }
        return media.copyIn(...args);
      },
    }));
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'More Movies', ['Aliens (1986)/aliens.mp4']);
    const first = layOwnSheet(one, [HEAT, ALIENS]);
    layOwnSheet(two, [ALIENS]);
    layTrack(two, 'Aliens (1986)', 'aliens.srt');

    const run = await upload(box, first);

    expect(titlesOf(box.storage)).toEqual(['Heat']);
    expect(problemsOf(run)).toEqual(['failed: Aliens']);
  });

  it('files a show’s Unplaced videos once', async () => {
    const box = sandbox();
    const tidewater = 'Series,Tidewater (2018),,,Tidewater,2018,Drama';
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'Series', [
      'Tidewater (2018)/Season 01/Tidewater.S01E01.mp4',
      'Tidewater (2018)/Season 01/behind the scenes.mp4',
    ]);
    const first = layOwnSheet(one, [HEAT, tidewater]);
    layOwnSheet(two, [tidewater]);

    const run = await upload(box, first);

    expect(run.problems.map((problem) => problem.kind)).toEqual(['unplaced']);
  });

  it('still files one that fails in a folder no sheet of its own settled', async () => {
    const box = sandbox();
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    layFolder(box, 'More Movies', [
      'Aliens (1986)/aliens.mp4',
      'Aliens (1986)/making of.mp4',
    ]);

    const run = await upload(box, layOwnSheet(one, [HEAT, ALIENS]));

    expect(problemsOf(run)).toEqual(['no-video: Aliens']);
  });
});

describe('createImporter.start: a show both sheets name, failing under its own', () => {
  const E01 = 'Tidewater.S01E01.mp4';
  const E02 = 'Tidewater.S01E02.mp4';
  const E01_TRACK = E01.replace('.mp4', '.srt');
  const E02_TRACK = E02.replace('.mp4', '.srt');
  const POSTER = 'tidewater-poster.jpg';

  const tidewater = (genres: string): string =>
    `Series,Tidewater (2018),,,Tidewater,2018,${genres}`;

  /**
   * One Copy run of a sheet naming Heat and the show, whose own folder's sheet
   * gives it no genre, every copy of a file in `failing` throwing. `tried` is
   * the name of each file of the show a copy was asked for, in order.
   */
  async function uploadShow(
    failing: string[]
  ): Promise<{ box: Sandbox; run: ImportRun; tried: string[] }> {
    const tried: string[] = [];
    const box = sandbox((media) => ({
      ...media,
      copyIn: async (...args) => {
        const name = basename(args[1]);
        if (args[1].includes('Tidewater')) {
          tried.push(name);
        }
        if (failing.includes(name)) {
          throw new Error('the disk is full');
        }
        return media.copyIn(...args);
      },
    }));
    const one = layFolder(box, 'Movies', ['Heat (1995)/heat.mp4']);
    const two = layFolder(box, 'Series', [
      `Tidewater (2018)/Season 01/${E01}`,
      `Tidewater (2018)/Season 01/${E02}`,
    ]);
    for (const [tag, track] of [
      ['S01E01', E01_TRACK],
      ['S01E02', E02_TRACK],
    ]) {
      layTrack(two, 'Tidewater (2018)/Season 01', track, tag);
    }
    const images = join(two.path, 'Tidewater (2018)', 'Images');
    mkdirSync(images);
    writeFileSync(join(images, POSTER), 'a poster');
    const first = layOwnSheet(one, [HEAT, tidewater('Drama')]);
    layOwnSheet(two, [tidewater('')]);

    const run = await upload(box, first);
    return { box, run, tried };
  }

  it('files one whose every copy failed once, and tries it once', async () => {
    const { box, run, tried } = await uploadShow([E01_TRACK, E02_TRACK]);

    expect(problemsOf(run)).toEqual(['failed: Tidewater']);
    expect(tried).toEqual([E01_TRACK, E02_TRACK]);
    expect(box.storage.getSeriesHome().series).toEqual([]);
  });

  it('files one that partly copied once, and tries its failed episode once', async () => {
    const { box, run, tried } = await uploadShow([E02_TRACK]);

    expect(problemsOf(run)).toEqual(['failed: Tidewater']);
    expect(run.problems[0].reason).toBe(
      "1 episode couldn't be copied: the disk is full."
    );
    expect(tried.filter((name) => name === E02_TRACK)).toEqual([E02_TRACK]);
    const [series] = box.storage.getSeriesHome().series;
    expect(
      box.storage.listEpisodes(series.id).map((episode) => episode.number)
    ).toEqual([1]);
  });

  it('still fills one that partly copied from the uploaded row', async () => {
    const { box } = await uploadShow([E02_TRACK]);

    const [series] = box.storage.getSeriesHome().series;
    expect(series.genres.map((genre) => genre.name)).toEqual(['Drama']);
  });

  it('files one whose poster failed once', async () => {
    const { run } = await uploadShow([POSTER]);

    expect(problemsOf(run)).toEqual(['failed: Tidewater']);
  });
});
