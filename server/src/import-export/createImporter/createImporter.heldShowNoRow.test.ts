// @vitest-environment node
//
// 90, Drive handover, Phase 1: "A true review: shows" (issue #863).
//
// What a sheet run does with a show its uploaded sheet has no row for:
//
// - a held one logs no _not in the spreadsheet_ warning, and is still read for
//   new episodes;
// - a new one keeps the warning, and is imported under its folder's name;
// - one in a folder the run read by its own **Library sheet** was placed by
//   that pass, so the upload's pass leaves it alone: its **Unplaced** videos
//   and its failed copies are each one **Problem**, not two.
//
// Held is the importer's existing rule for a show. The runs are real: Library
// folders laid from nothing in a sandbox, a real `Media` over a sandbox managed
// directory, and the absent **Playback component**.

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import type { ImportMode, ImportRun } from '@/types';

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
const HEAT = 'Movie,Heat (1995),,,Heat,1995,Drama';
const TIDEWATER = 'Series,Tidewater (2018),,,Tidewater,2018,Drama';

const HEAT_VIDEO = 'Heat (1995)/heat.mp4';
const tidewaterVideo = (episode: number): string =>
  `Tidewater (2018)/Season 01/Tidewater.S01E0${episode}.mp4`;
const HARBOR_VIDEO = 'Harbor (2021)/Season 01/Harbor.S01E01.mp4';

const warningFor = (show: string): string =>
  `⚠ ${show}: not in the spreadsheet, imported under its folder’s name`;

interface Sandbox {
  dir: string;
  storage: LibraryStorage;
  importer: Importer;
}

/** An empty library; `wrap` stands in front of the real `Media`. */
function sandbox(wrap: (media: Media) => Media = (media) => media): Sandbox {
  const dir = sandboxRoot('familyflix-held-show-no-row-');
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
  return { dir, storage, importer };
}

/** A sheet of these rows, written at this path. */
function writeRows(path: string, rows: string[]): string {
  writeFileSync(path, `${[HEADER, ...rows].join('\n')}\n`);
  return path;
}

/** One video laid under a folder's path. */
function layVideo(root: string, video: string): void {
  mkdirSync(join(root, video, '..'), { recursive: true });
  copyFileSync(VIDEO, join(root, video));
}

/** A Library folder on disk and listed, holding these videos. */
function layFolder(
  box: Sandbox,
  name: string,
  videos: string[]
): StoredLibraryFolder {
  const root = join(box.dir, name);
  for (const video of videos) {
    layVideo(root, video);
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
async function upload(
  box: Sandbox,
  sheet: string,
  mode: ImportMode = 'link'
): Promise<ImportRun> {
  await box.importer.start(sheet, false, mode);
  const run = await untilReview(box.importer);
  await box.importer.cancel();
  return run;
}

/** Each held show's title, with its episodes' numbers. */
const showsOf = (storage: LibraryStorage): Record<string, number[]> =>
  Object.fromEntries(
    storage
      .getSeriesHome()
      .series.map((series) => [
        series.title,
        storage.listEpisodes(series.id).map((episode) => episode.number),
      ])
  );

const linesWith = (run: ImportRun, text: string): string[] =>
  run.log.map((line) => line.text).filter((line) => line.includes(text));

/** Each Problem as its kind and title. */
const problemsOf = (run: ImportRun): string[] =>
  run.problems.map((problem) => `${problem.kind}: ${problem.title}`);

describe('createImporter.start: a held show no row names', () => {
  /**
   * Tidewater held from an earlier sheet, beside Heat; the next names only
   * Heat.
   */
  async function heldTidewater(
    box: Sandbox
  ): Promise<{ folder: StoredLibraryFolder; sheet: string }> {
    const folder = layFolder(box, 'Films and shows', [
      HEAT_VIDEO,
      tidewaterVideo(1),
    ]);
    await upload(box, writeRows(join(box.dir, 'first.csv'), [HEAT, TIDEWATER]));
    expect(showsOf(box.storage)).toEqual({ Tidewater: [1] });
    return { folder, sheet: writeRows(join(box.dir, 'second.csv'), [HEAT]) };
  }

  it('logs it Already in library, with no warning', async () => {
    const box = sandbox();
    const { sheet } = await heldTidewater(box);

    const run = await upload(box, sheet);

    expect(linesWith(run, 'Tidewater')).toEqual([
      '· Already in library Tidewater (2018)',
    ]);
    expect(problemsOf(run)).toEqual([]);
  });

  it('brings in its new episode, with no warning', async () => {
    const box = sandbox();
    const { folder, sheet } = await heldTidewater(box);
    layVideo(folder.path, tidewaterVideo(2));

    const run = await upload(box, sheet);

    expect(showsOf(box.storage)).toEqual({ Tidewater: [1, 2] });
    expect(linesWith(run, 'not in the spreadsheet')).toEqual([]);
  });

  it('keeps the warning for the new show beside it alone', async () => {
    const box = sandbox();
    const { folder, sheet } = await heldTidewater(box);
    layVideo(folder.path, HARBOR_VIDEO);

    const run = await upload(box, sheet);

    expect(showsOf(box.storage)).toEqual({ Harbor: [1], Tidewater: [1] });
    expect(linesWith(run, 'not in the spreadsheet')).toEqual([
      warningFor('Harbor (2021)'),
    ]);
  });
});

describe('createImporter.start: a show in a folder read by its own sheet', () => {
  /** A Movies folder whose sheet is uploaded, and a Series one with its own. */
  function moviesAndSeries(box: Sandbox, episodes: string[]): string {
    const movies = layFolder(box, 'Movies', [HEAT_VIDEO]);
    const series = layFolder(box, 'Series', episodes);
    layOwnSheet(series, [TIDEWATER]);
    return layOwnSheet(movies, [HEAT]);
  }

  it('is placed once, by its own sheet', async () => {
    const box = sandbox();
    const sheet = moviesAndSeries(box, [tidewaterVideo(1)]);

    const run = await upload(box, sheet);

    expect(showsOf(box.storage)).toEqual({ Tidewater: [1] });
    expect(linesWith(run, 'not in the spreadsheet')).toEqual([]);
    expect(linesWith(run, 'Already in library')).toEqual([]);
    expect(problemsOf(run)).toEqual([]);
  });

  it('files its Unplaced videos once', async () => {
    const box = sandbox();
    const sheet = moviesAndSeries(box, [
      tidewaterVideo(1),
      'Tidewater (2018)/Season 01/Behind the scenes.mp4',
    ]);

    const run = await upload(box, sheet);

    expect(problemsOf(run)).toEqual(['unplaced: Tidewater']);
  });

  it('files its failed copies once', async () => {
    const box = sandbox((media) => ({
      ...media,
      copyIn: async (...args) => {
        if (args[1].includes('Tidewater')) {
          throw new Error('the disk is full');
        }
        return media.copyIn(...args);
      },
    }));
    const sheet = moviesAndSeries(box, [tidewaterVideo(1)]);

    const run = await upload(box, sheet, 'copy');

    expect(problemsOf(run)).toEqual(['failed: Tidewater']);
  });
});
