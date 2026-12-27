// @vitest-environment node
//
// 78, Reset round trip, Phase 5 (issue #740): In progress comes back.
//
// The **Sheet resume point**: a Status cell reading `In progress` imports as
// a resume position of 1 second, not watched, so the title derives
// In progress; no `last_watched_at` is invented. It is carried on every path
// that carries a row's Watched:
//
// - a new film;
// - a new episode;
// - a film added through _Save & continue_ from a Problem with a row;
// - a held title's sheet fill, only when the held one is Unwatched with no
//   resume position: the fill only adds, so a Watched one or one already
//   part watched keeps what it has.
//
// The runs are real, `createImporter.heldFills.test.ts`' sandbox: Die Hard,
// Amélie and _Harbor & Vine_ in one **Library folder**, a real `Media`, the
// absent Playback component with the folder's path resolved.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createImporter,
  type Importer,
  type ResolveForm,
} from './createImporter';
import { createSqliteStorage, type LibraryStorage } from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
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
import { SERIES_FIXTURE } from '../../test-support/seriesFixture/seriesFixture';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import {
  SHEET_COLUMNS,
  type Episode,
  type ImportRun,
  type Movie,
  type SheetColumn,
} from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** One sheet line, its cells by column, a column left out a blank cell. */
const line = (cells: Partial<Record<SheetColumn, string | number>>): string =>
  SHEET_COLUMNS.map((column) => {
    const cell = String(cells[column] ?? '');
    return /[",]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
  }).join(',');

const DIE_HARD = 'Die Hard (1988)';
const AMELIE = 'Amelie (2001)';
const HARBOR = 'Harbor & Vine (2021)';

type Status = 'Watched' | 'In progress' | 'Unwatched';

/** The library's sheet, Die Hard's and each episode's Status as given. */
const sheetOf = ({
  dieHard,
  pilot,
  market = 'Unwatched',
}: {
  dieHard: Status;
  pilot: Status;
  market?: Status;
}): string =>
  `${[
    SHEET_COLUMNS.join(','),
    line({
      Type: 'Movie',
      Folder: DIE_HARD,
      Title: 'Die Hard',
      Year: 1988,
      Status: dieHard,
    }),
    line({
      Type: 'Movie',
      Folder: AMELIE,
      Title: 'Amélie',
      Year: 2001,
      Status: 'Unwatched',
    }),
    line({
      Type: 'Series',
      Folder: HARBOR,
      Title: 'Harbor & Vine',
      Year: 2021,
    }),
    line({ Type: 'Season', Folder: HARBOR, Season: 1 }),
    line({
      Type: 'Episode',
      Folder: HARBOR,
      Season: 1,
      Episode: 1,
      Title: 'Pilot',
      Status: pilot,
    }),
    line({
      Type: 'Episode',
      Folder: HARBOR,
      Season: 1,
      Episode: 2,
      Title: 'The Night Market',
      Status: market,
    }),
  ].join('\n')}\n`;

interface Sandbox {
  storage: LibraryStorage;
  importer: Importer;
  dir: string;
  root: string;
}

/** The three titles in one listed Library folder, and a fresh library. */
function sandbox(mediaSeam: (real: Media) => Media = (real) => real): Sandbox {
  const dir = sandboxRoot('familyflix-sheet-resume-point-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const root = join(dir, 'Library');
  for (const title of [DIE_HARD, AMELIE]) {
    cpSync(join(LIBRARY_FIXTURE, 'root', title), join(root, title), {
      recursive: true,
    });
  }
  cpSync(join(SERIES_FIXTURE, 'root', HARBOR), join(root, HARBOR), {
    recursive: true,
  });

  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const importer = createImporter({
    storage,
    media: mediaSeam(createMedia(media, unfittedArt())),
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
  storage.addLibraryFolder(root);
  return { storage, importer, dir, root };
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

/** One _Import from spreadsheet_ of `text`, run to review, left open. */
async function startSheet(box: Sandbox, text: string): Promise<ImportRun> {
  const path = join(box.dir, `library-${Date.now()}-${Math.random()}.csv`);
  writeFileSync(path, text);
  await box.importer.start(path, false, 'link');
  return untilReview(box.importer);
}

/** One _Import from spreadsheet_ of `text`, run to review and closed. */
async function importSheet(box: Sandbox, text: string): Promise<ImportRun> {
  const run = await startSheet(box, text);
  await box.importer.cancel();
  return run;
}

/** The held movie whose title is `title`, read whole. */
function movieTitled(storage: LibraryStorage, title: string): Movie {
  const listed = storage
    .listMovies({ sort: 'a-z' })
    .find((each) => each.title === title);
  const movie = listed === undefined ? null : storage.getMovie(listed.id);
  if (movie === null) {
    throw new Error(`the library holds no ${title}`);
  }
  return movie;
}

/** _Harbor & Vine_'s episode `number` of season 1. */
function episodeOf(storage: LibraryStorage, number: number): Episode {
  const listed = storage
    .getSeriesHome()
    .series.find((each) => each.title === 'Harbor & Vine');
  const detail =
    listed === undefined ? null : storage.getSeriesDetail(listed.id);
  const episode = detail?.seasons
    .flatMap((season) => season.episodes)
    .find((each) => each.season === 1 && each.number === number);
  if (episode === undefined) {
    throw new Error(`the library holds no Harbor & Vine S01E0${number}`);
  }
  return episode;
}

/** What a watch state reads as: the fields the Sheet resume point sets. */
const watchOf = (title: Movie | Episode) => ({
  status: title.status,
  watched: title.watched,
  resumePositionSeconds: title.resumePositionSeconds,
  lastWatchedAt: title.lastWatchedAt,
});

/** The Sheet resume point, as a title reads once it took it. */
const RESUME_POINT = {
  status: 'in-progress',
  watched: false,
  resumePositionSeconds: 1,
  lastWatchedAt: null,
};

describe('createImporter: a new title takes the Sheet resume point', () => {
  it('imports a new film whose row says In progress at 1 second, not watched', async () => {
    const box = sandbox();

    await importSheet(
      box,
      sheetOf({ dieHard: 'In progress', pilot: 'Unwatched' })
    );

    expect(watchOf(movieTitled(box.storage, 'Die Hard'))).toEqual(RESUME_POINT);
  });

  it('imports a new episode whose row says In progress at 1 second, not watched', async () => {
    const box = sandbox();

    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'In progress' })
    );

    expect(watchOf(episodeOf(box.storage, 1))).toEqual(RESUME_POINT);
    expect(watchOf(episodeOf(box.storage, 2))).toMatchObject({
      status: 'unwatched',
      resumePositionSeconds: 0,
    });
  });

  it('still imports a row saying Watched as watched, with no resume point', async () => {
    const box = sandbox();

    await importSheet(box, sheetOf({ dieHard: 'Watched', pilot: 'Watched' }));

    expect(movieTitled(box.storage, 'Die Hard')).toMatchObject({
      status: 'watched',
      watched: true,
    });
    expect(episodeOf(box.storage, 1)).toMatchObject({
      status: 'watched',
      watched: true,
    });
  });
});

/**
 * A `Media` whose first copy of the file whose path ends in `filename`
 * throws, so the run leaves that film as a `failed` Problem with its row.
 */
const failCopyOnce =
  (filename: string): ((real: Media) => Media) =>
  (real) => {
    let failed = false;
    return {
      ...real,
      copyIn: async (...args) => {
        if (!failed && args[1].endsWith(filename)) {
          failed = true;
          throw new Error('EBUSY: resource busy or locked');
        }
        return real.copyIn(...args);
      },
    };
  };

describe('createImporter.resolve: a film added from a Problem with a row', () => {
  it('carries the row’s In progress as the Sheet resume point', async () => {
    const box = sandbox(failCopyOnce('poster.jpg'));
    const run = await startSheet(
      box,
      sheetOf({ dieHard: 'In progress', pilot: 'Unwatched' })
    );
    const problem = run.problems.find((each) => each.kind === 'failed');
    if (problem === undefined) {
      throw new Error(
        `Die Hard left no failed Problem: ${JSON.stringify(run.problems)}`
      );
    }
    const dieHard = join(box.root, DIE_HARD);
    const form: ResolveForm = {
      title: 'Die Hard',
      year: 1988,
      director: null,
      synopsis: null,
      rating: null,
      cast: [],
      genres: [],
      video: { found: join(dieHard, 'Die.Hard.1988.1080p.mp4') },
      poster: null,
      backdrop: null,
      subtitles: [],
    };

    const movie = await box.importer.resolve(problem.id, form);

    expect(watchOf(movie)).toEqual(RESUME_POINT);
  });
});

describe('createImporter: a held title’s fill takes the Sheet resume point only when it has none', () => {
  it('gives a held Unwatched film with no resume position the resume point', async () => {
    const box = sandbox();
    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'Unwatched' })
    );

    await importSheet(
      box,
      sheetOf({ dieHard: 'In progress', pilot: 'Unwatched' })
    );

    expect(watchOf(movieTitled(box.storage, 'Die Hard'))).toEqual(RESUME_POINT);
  });

  it('keeps a held Watched film as it was', async () => {
    const box = sandbox();
    await importSheet(box, sheetOf({ dieHard: 'Watched', pilot: 'Unwatched' }));
    const before = watchOf(movieTitled(box.storage, 'Die Hard'));

    await importSheet(
      box,
      sheetOf({ dieHard: 'In progress', pilot: 'Unwatched' })
    );

    expect(before.status).toBe('watched');
    expect(watchOf(movieTitled(box.storage, 'Die Hard'))).toEqual(before);
  });

  it('keeps a held film’s own resume position', async () => {
    const box = sandbox();
    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'Unwatched' })
    );
    box.storage.setResumePosition(movieTitled(box.storage, 'Die Hard').id, 600);
    const before = watchOf(movieTitled(box.storage, 'Die Hard'));

    await importSheet(
      box,
      sheetOf({ dieHard: 'In progress', pilot: 'Unwatched' })
    );

    expect(before.resumePositionSeconds).toBe(600);
    expect(watchOf(movieTitled(box.storage, 'Die Hard'))).toEqual(before);
  });

  it('gives a held Unwatched episode with no resume position the resume point', async () => {
    const box = sandbox();
    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'Unwatched' })
    );

    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'In progress' })
    );

    expect(watchOf(episodeOf(box.storage, 1))).toEqual(RESUME_POINT);
  });

  it('keeps a held Watched episode as it was', async () => {
    const box = sandbox();
    await importSheet(box, sheetOf({ dieHard: 'Unwatched', pilot: 'Watched' }));
    const before = watchOf(episodeOf(box.storage, 1));

    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'In progress' })
    );

    expect(before.status).toBe('watched');
    expect(watchOf(episodeOf(box.storage, 1))).toEqual(before);
  });

  it('keeps a held episode’s own resume position', async () => {
    const box = sandbox();
    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'Unwatched' })
    );
    box.storage.setEpisodeResumePosition(episodeOf(box.storage, 1).id, 600);
    const before = watchOf(episodeOf(box.storage, 1));

    await importSheet(
      box,
      sheetOf({ dieHard: 'Unwatched', pilot: 'In progress' })
    );

    expect(before.resumePositionSeconds).toBe(600);
    expect(watchOf(episodeOf(box.storage, 1))).toEqual(before);
  });
});
