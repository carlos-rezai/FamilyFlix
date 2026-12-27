// @vitest-environment node
//
// 94, Library sync, Phase 18 (issue #930): a backup made before the rename
// imports as before.
//
// `v0.20.1-export/` is what `writeExport` wrote the day _Export_ became _Back
// up library_, `_meta/` and all, kept byte for byte (`writeBackup.sameOnDisk`
// holds the library it was written from). After a Factory reset the inner
// folders, the videos alone, are linked and its sheet uploaded: every title
// comes back with its fields, its art and its tracks, and no **Problem**.

import { cpSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

import { createImporter, type Importer } from './createImporter';
import { createSqliteStorage, type LibraryStorage } from '../../library';
import { createMedia } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { folderPathIn } from '../../test-support/folderPathIn/folderPathIn';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { LIBRARY_FIXTURE } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { createLibrarySheet } from '../createLibrarySheet/createLibrarySheet';
import type { ImportRun } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** A backup as v0.20.1 wrote it, when it was still called an Export. */
const BEFORE = fileURLToPath(
  new URL('./v0.20.1-export/familyflix-collection_27-12-2026/', import.meta.url)
);

const SERIES_FIXTURE = join(LIBRARY_FIXTURE, '..', 'seriesFixture', 'root');

/** Copy only the videos and the folders holding them: the art stays behind. */
const videosOnly = (source: string): boolean =>
  statSync(source).isDirectory() || source.endsWith('.mp4');

interface Imported {
  storage: LibraryStorage;
  run: ImportRun;
}

/** The snapshot once the run has reached review, or a failure if it never does. */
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

/** The old backup's sheet uploaded over re-linked folders of videos alone. */
async function imported(): Promise<Imported> {
  const dir = sandboxRoot('familyflix-before-backup-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const library = join(dir, 'Library');
  cpSync(join(LIBRARY_FIXTURE, 'root'), library, {
    recursive: true,
    filter: videosOnly,
  });
  cpSync(
    join(SERIES_FIXTURE, 'Tidewater (2018)'),
    join(library, 'Tidewater (2018)'),
    { recursive: true, filter: videosOnly }
  );
  const backup = join(dir, 'Backups', 'familyflix-collection_27-12-2026');
  cpSync(BEFORE, backup, { recursive: true });

  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const writer = createLibrarySheet({ storage });
  storage.onChange((folderIds) => writer.touch(folderIds));
  const importer = createImporter({
    storage,
    media: createMedia(media, unfittedArt()),
    playback: createPlayback(media, fixedSlot(null), folderPathIn(storage)),
    librarySheet: writer,
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  storage.addLibraryFolder(library);
  await importer.start(join(backup, '_meta', 'familyflix-library.csv'));
  return { storage, run: await untilReview(importer) };
}

describe('createImporter: a backup made before Export became Back up library', () => {
  it('raises no Problem', async () => {
    const { run } = await imported();

    expect(run.problems).toEqual([]);
  });

  it('brings every film back with its fields, its art and its tracks', async () => {
    const { storage } = await imported();

    expect(
      storage.listMovies({ sort: 'a-z' }).map((movie) => ({
        title: movie.title,
        year: movie.year,
        genres: movie.genres.map(({ name }) => name),
        rating: movie.rating,
        watched: movie.watched,
        isFavorite: movie.isFavorite,
        poster: movie.posterPath !== null,
        backdrop: movie.backdropPath !== null,
        tracks: movie.subtitles.map(({ language }) => language),
      }))
    ).toEqual([
      {
        title: 'Amelie',
        year: 2001,
        genres: ['Comedy', 'Romance'],
        rating: 9,
        watched: true,
        isFavorite: true,
        poster: true,
        backdrop: true,
        tracks: ['English'],
      },
      {
        title: 'Die Hard',
        year: 1988,
        genres: ['Action'],
        rating: null,
        watched: false,
        isFavorite: false,
        poster: true,
        backdrop: true,
        tracks: [],
      },
    ]);
  });

  it('brings the series back with its Season poster, its Still and its track', async () => {
    const { storage } = await imported();

    const [tidewater] = storage.getSeriesHome().series;
    const [season] = storage.getSeriesDetail(tidewater.id)?.seasons ?? [];
    expect(tidewater.title).toBe('Tidewater');
    expect(season.posterPath).not.toBeNull();
    expect(
      season.episodes.map((episode) => ({
        title: episode.title,
        watched: episode.watched,
        still: episode.stillPath !== null,
        tracks: episode.subtitles.map(({ language }) => language),
      }))
    ).toEqual([
      { title: 'Low Water', watched: true, still: true, tracks: ['English'] },
      { title: 'The Crossing', watched: false, still: false, tracks: [] },
    ]);
  });
});
