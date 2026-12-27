// @vitest-environment node
//
// 40 — Import review, Phase 4: "the Folder picker" (issue #334).
//
// An `ambiguous` **Problem** carries its **Candidate folders** on the
// snapshot — `{ path, name, videos }`, one per folder the match weighed — so
// the review can draw a **Folder picker** without opening the form.
// `pick(id, folder)` answers a **Review outcome**: it imports the row from one
// of its own candidates — `imported`; a candidate holding several videos
// turns the row into that folder's `no-video` Problem — `redrawn`, on the
// snapshot in its place, whose detail lists the folder's videos for the
// **Found-file choice**; an id not there is `not-found`; and a folder that is
// not a candidate is `refused` in a sentence, nothing imported (issue #336).
//
// The runs are real, `createImporter.test.ts`' sandbox: the fixture copied
// under a sandboxed **Library folder**, a second Die Hard folder beside it so
// the row has two answers, a real `Media`, the absent Playback component.

import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { createImporter, type Importer } from './createImporter';
import { createMedia } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { folderPathIn } from '../../test-support/folderPathIn/folderPathIn';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { libraryFixture } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import type { LibraryStorage } from '../../library';
import type { ImportProblem, ImportRun, Movie } from '@/types';

interface Sandbox {
  storage: LibraryStorage;
  importer: Importer;
  media: string;
  root: string;
  sheet: string;
  /** The fixture's own Die Hard folder: one real video, a poster, two subtitles. */
  fixtureFolder: string;
}

function sandbox(): Sandbox {
  const dir = sandboxRoot('familyflix-folder-picker-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const { root, sheet } = libraryFixture(dir, 'library.csv');
  const storage = freshStorage();
  const importer = createImporter({
    storage,
    media: createMedia(media, unfittedArt()),
    playback: createPlayback(media, fixedSlot(null), folderPathIn(storage)),
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  storage.addLibraryFolder(root);
  return {
    storage,
    importer,
    media,
    root,
    sheet,
    fixtureFolder: join(root, 'Die Hard (1988)'),
  };
}

/** A **Source folder** under the root holding the (empty) videos it names. */
function folderUnder(root: string, name: string, videos: string[]): string {
  const folder = join(root, name);
  mkdirSync(folder);
  for (const video of videos) {
    writeFileSync(join(folder, video), '');
  }
  return folder;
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

function ambiguousOf(run: ImportRun): ImportProblem {
  const problem = run.problems.find((each) => each.kind === 'ambiguous');
  if (problem === undefined) {
    throw new Error(`no ambiguous Problem: ${JSON.stringify(run.problems)}`);
  }
  return problem;
}

const dieHard = (storage: LibraryStorage): Movie | undefined =>
  storage
    .listMovies({ sort: 'a-z' })
    .find((movie) => movie.title === 'Die Hard');

/**
 * Die Hard answered by the fixture's folder and a second one of the same
 * **Folder key** in a second Library folder, run to review.
 */
async function twoAnswers(secondVideos: string[] = ['Die Hard.mp4']) {
  const box = sandbox();
  const more = join(box.root, '..', 'more');
  mkdirSync(more);
  const second = folderUnder(more, 'Die Hard (1988)', secondVideos);
  box.storage.addLibraryFolder(more);
  await box.importer.start(box.sheet, false, 'link');
  const run = await untilReview(box.importer);
  return { ...box, second, run, problem: ambiguousOf(run) };
}

describe('createImporter — an ambiguous Problem’s Candidate folders', () => {
  it('names every folder it weighed, each with its name, path and video count', async () => {
    const { problem, fixtureFolder, second } = await twoAnswers();

    const byPath = [...(problem.candidates ?? [])].sort((a, b) =>
      a.path.localeCompare(b.path)
    );
    expect(byPath).toEqual(
      [
        { path: fixtureFolder, name: 'Die Hard (1988)', videos: 1 },
        { path: second, name: 'Die Hard (1988)', videos: 1 },
      ].sort((a, b) => a.path.localeCompare(b.path))
    );
  });

  it('counts every video a candidate holds', async () => {
    const { problem, second } = await twoAnswers([
      'Die Hard.mp4',
      'Die Hard (Director’s Cut).mkv',
    ]);

    expect(
      problem.candidates?.find((candidate) => candidate.path === second)
    ).toEqual({ path: second, name: 'Die Hard (1988)', videos: 2 });
  });

  it('carries candidates on the ambiguous Problem alone', async () => {
    const { run } = await twoAnswers();

    expect(
      run.problems
        .filter((each) => each.candidates !== undefined)
        .map((each) => each.kind)
    ).toEqual(['ambiguous']);
  });
});

describe('createImporter.pick — a one-video candidate', () => {
  it('imports the title from that folder, answering imported', async () => {
    const { importer, storage, problem, fixtureFolder } = await twoAnswers();
    expect(dieHard(storage)).toBeUndefined();

    const picked = await importer.pick(problem.id, fixtureFolder);

    expect(picked).toEqual({ kind: 'imported' });
    const movie = dieHard(storage);
    expect(movie).toMatchObject({ title: 'Die Hard', year: 1988 });
    expect(movie?.videoPath).toMatch(/\.mp4$/);
    expect(movie?.posterPath).not.toBeNull();
    expect(movie?.subtitles).toHaveLength(2);
  });

  it('imports from the other candidate when that is the one pressed', async () => {
    const { importer, storage, problem, second } = await twoAnswers();

    await importer.pick(problem.id, second);

    const movie = dieHard(storage);
    expect(movie).toMatchObject({ title: 'Die Hard', year: 1988 });
    expect(movie?.posterPath).toBeNull();
    expect(movie?.subtitles).toEqual([]);
  });

  it('takes the Problem off the snapshot', async () => {
    const { importer, problem, fixtureFolder } = await twoAnswers();

    await importer.pick(problem.id, fixtureFolder);

    expect(importer.current()?.problems.map((each) => each.id)).not.toContain(
      problem.id
    );
  });

  it('copies the files into a Movie folder of their own', async () => {
    const { importer, media, problem, fixtureFolder } = await twoAnswers();
    const before = readdirSync(media);

    await importer.pick(problem.id, fixtureFolder);

    expect(readdirSync(media)).toHaveLength(before.length + 1);
    expect(readdirSync(media)).toContain('die-hard-1988');
  });
});

describe('createImporter.pick — a candidate of several videos', () => {
  const SEVERAL = ['Die Hard.mp4', 'Die Hard (Director’s Cut).mkv'];

  it('answers that folder’s no-video Problem and imports nothing', async () => {
    const { importer, storage, problem, second } = await twoAnswers(SEVERAL);

    const picked = await importer.pick(problem.id, second);

    expect(picked).toMatchObject({
      kind: 'redrawn',
      problem: {
        kind: 'no-video',
        title: 'Die Hard',
        reason: 'Two videos. Pick the film.',
      },
    });
    expect(dieHard(storage)).toBeUndefined();
  });

  it('turns the row into it on the snapshot, in the ambiguous one’s place', async () => {
    const { importer, problem, second, run } = await twoAnswers(SEVERAL);
    const at = run.problems.findIndex((each) => each.id === problem.id);

    const picked = await importer.pick(problem.id, second);

    const after = importer.current()?.problems ?? [];
    expect(after).toHaveLength(run.problems.length);
    expect(picked).toEqual({ kind: 'redrawn', problem: after[at] });
    expect(after.some((each) => each.kind === 'ambiguous')).toBe(false);
  });

  it('opens on the Found-file choice: its detail is that folder, with both videos', async () => {
    const { importer, problem, second } = await twoAnswers(SEVERAL);

    const picked = await importer.pick(problem.id, second);
    if (picked.kind !== 'redrawn') {
      throw new Error(`expected a redrawn Problem, got ${picked.kind}`);
    }
    const detail = importer.problem(picked.problem.id);

    expect(detail?.folder).toBe(second);
    expect([...(detail?.files.videos ?? [])].sort()).toEqual(
      SEVERAL.map((video) => join(second, video)).sort()
    );
    expect(detail?.row).toMatchObject({ title: 'Die Hard', year: 1988 });
  });
});

describe('createImporter.pick — what it refuses', () => {
  it('refuses a folder that is not one of the Problem’s candidates, and imports nothing', async () => {
    const { importer, storage, media, root, problem } = await twoAnswers();
    const elsewhere = folderUnder(root, 'Heat (1995)', ['Heat.mp4']);
    const before = readdirSync(media);

    expect(await importer.pick(problem.id, elsewhere)).toEqual({
      kind: 'refused',
      error: 'That folder is not one of the candidates.',
    });

    expect(dieHard(storage)).toBeUndefined();
    expect(readdirSync(media)).toEqual(before);
    expect(importer.current()?.problems.map((each) => each.id)).toContain(
      problem.id
    );
  });

  it('refuses a candidate whose Library folder was unlisted since the run', async () => {
    const { storage, importer, second, problem } = await twoAnswers();
    for (const folder of storage.libraryFolders()) {
      storage.removeLibraryFolder(folder.id);
    }

    expect(await importer.pick(problem.id, second)).toEqual({
      kind: 'refused',
      error: 'That folder is no longer under a Library folder.',
    });

    expect(dieHard(storage)).toBeUndefined();
    expect(importer.current()?.problems).toContainEqual(problem);
  });

  it('refuses a path climbing out of a candidate', async () => {
    const { importer, storage, problem, fixtureFolder } = await twoAnswers();

    expect(
      await importer.pick(problem.id, join(fixtureFolder, '..', 'Drama'))
    ).toMatchObject({ kind: 'refused' });
    expect(dieHard(storage)).toBeUndefined();
  });

  it('answers not-found for an id that is not there, and imports nothing', async () => {
    const { importer, storage, fixtureFolder } = await twoAnswers();

    expect(await importer.pick('no-such-problem', fixtureFolder)).toEqual({
      kind: 'not-found',
    });
    expect(dieHard(storage)).toBeUndefined();
  });

  it('answers not-found a second time, once the Problem is gone', async () => {
    const { importer, problem, fixtureFolder } = await twoAnswers();
    await importer.pick(problem.id, fixtureFolder);

    expect(await importer.pick(problem.id, fixtureFolder)).toEqual({
      kind: 'not-found',
    });
  });

  it('answers not-found when there is no run', async () => {
    const { importer, fixtureFolder } = sandbox();

    expect(await importer.pick('p1', fixtureFolder)).toEqual({
      kind: 'not-found',
    });
  });
});
