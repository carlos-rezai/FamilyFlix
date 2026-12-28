// @vitest-environment node
//
// 41 — Link or copy, Slice 4: "the review and the form follow the run"
// (issue #345), the importer's half.
//
// Every press in the **Review step** that imports a found video links it, as
// the run's own imports do:
//
// - the **Folder picker** (`pick`) and _Import as_ (`importGuessed`) add the
//   title with a **Linked video**: `{ videoFolderId, videoPath }`, the path
//   relative to its **Library folder** with forward slashes;
// - the **Found files** of a film **Resolve** (`resolve`) and of a **Series
//   Resolve** (`resolveSeries`) are linked the same way;
// - picked art or a picked track, a `{ stored }` slot the route already wrote
//   into managed storage, stays the Stored path it is.
//
// The runs are real: the fixtures copied into a sandboxed Library folder, a
// real `Media` over a sandbox managed directory, and a `Playback` reading each
// folder's path off the same library, over the absent **Playback component**.

import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  createImporter,
  ImportPathError,
  type Importer,
  type FiledProblems,
} from './createImporter';
import {
  createSqliteStorage,
  type LibraryStorage,
  type StoredLibraryFolder,
} from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import {
  createPlayback,
  type Playback,
} from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { libraryFixture } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { seriesFixture } from '../../test-support/seriesFixture/seriesFixture';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { runToEnd } from '../../test-support/runToEnd/runToEnd';
import type { Episode, ImportProblem, Movie, ProblemKind } from '@/types';

afterEach(closeTracked);

interface Sandbox {
  storage: LibraryStorage;
  importer: Importer;
  playback: Playback;
  mediaDomain: Media;
  /** The managed media directory. */
  media: string;
  /** The one Library folder the fixture was copied into, listed. */
  folder: StoredLibraryFolder;
  sheet: string;
}

/** One fixture — the films' or the shows' — as the only listed Library folder. */
function sandbox(kind: 'films' | 'shows'): Sandbox {
  const dir = sandboxRoot(`familyflix-import-link-review-${kind}-`);
  const media = join(dir, 'media');
  mkdirSync(media);
  mkdirSync(join(dir, kind));
  const { root, sheet } =
    kind === 'films'
      ? libraryFixture(join(dir, kind), 'library.csv')
      : seriesFixture(join(dir, kind), 'library.csv');

  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) =>
      storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null
  );
  const mediaDomain = createMedia(media, unfittedArt());
  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  return {
    storage,
    importer,
    playback,
    mediaDomain,
    media,
    folder: storage.addLibraryFolder(root),
    sheet,
  };
}

/** The one Problem of a kind the sheet run ends with, and all it filed. */
async function inReview(
  box: Sandbox,
  kind: ProblemKind
): Promise<{ problem: ImportProblem; filed: FiledProblems }> {
  const run = await runToEnd(box.importer, box.sheet);
  const problem = run.problems.find((each) => each.kind === kind);
  if (problem === undefined) {
    throw new Error(`no ${kind} Problem: ${JSON.stringify(run.problems)}`);
  }
  return { problem, filed: run.filed };
}

function movieTitled(storage: LibraryStorage, title: string): Movie {
  const movie = storage
    .listMovies({ sort: 'a-z' })
    .find((each) => each.title === title);
  if (movie === undefined) {
    throw new Error(`the library holds no ${title}`);
  }
  return movie;
}

function tidewaterEpisodes(storage: LibraryStorage): Episode[] {
  const show = storage
    .getSeriesHome()
    .series.find((series) => series.title === 'Tidewater');
  if (show === undefined) {
    throw new Error('the library holds no Tidewater');
  }
  return storage.listEpisodes(show.id);
}

const plays = (
  playback: Playback,
  title: { videoPath: string; videoFolderId: string | null }
) =>
  playback.videoFile({
    videoPath: title.videoPath,
    videoFolderId: title.videoFolderId,
  }).kind;

/** A copy of a real fixture video at a path under the Library folder. */
function placeVideo(box: Sandbox, from: string, to: string): void {
  mkdirSync(join(box.folder.path, to, '..'), { recursive: true });
  copyFileSync(join(box.folder.path, from), join(box.folder.path, to));
}

const DIE_HARD = 'Die Hard (1988)/Die.Hard.1988.1080p.mp4';

// --- The Folder picker -------------------------------------------------------

/**
 * Die Hard answered by the fixture's folder and a second one of the same
 * **Folder key** in a second Library folder: `ambiguous`.
 */
async function ambiguousDieHard() {
  const box = sandbox('films');
  const more = join(box.folder.path, '..', 'more');
  const second = join(more, 'Die Hard (1988)');
  mkdirSync(second, { recursive: true });
  copyFileSync(join(box.folder.path, DIE_HARD), join(second, 'Die Hard.mp4'));
  const moreFolder = box.storage.addLibraryFolder(more);
  const { problem, filed } = await inReview(box, 'ambiguous');
  return { ...box, problem, filed, second, moreFolder };
}

describe('createImporter.pick — the Folder picker', () => {
  it('adds the picked folder’s film linked where it lies', async () => {
    const box = await ambiguousDieHard();

    const outcome = await box.importer.pick(
      box.problem.id,
      box.second,
      box.filed
    );

    expect(outcome).toEqual({ kind: 'imported' });
    expect(movieTitled(box.storage, 'Die Hard')).toMatchObject({
      videoFolderId: box.moreFolder.id,
      videoPath: 'Die Hard (1988)/Die Hard.mp4',
    });
    expect(existsSync(join(box.media, 'Die Hard (1988)'))).toBe(false);
    expect(plays(box.playback, movieTitled(box.storage, 'Die Hard'))).toBe(
      'file'
    );
  });

  it('refuses a film gone from the disk since, and keeps the row', async () => {
    const box = await ambiguousDieHard();
    rmSync(box.second, { recursive: true });

    expect(
      await box.importer.pick(box.problem.id, box.second, box.filed)
    ).toEqual({
      kind: 'refused',
      error: 'The video in that folder can’t be found any more.',
    });

    expect(
      box.storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title)
    ).not.toContain('Die Hard');
    expect(box.filed.problems).toContainEqual(box.problem);
  });
});

// --- Import as ---------------------------------------------------------------

const IRONWOOD = 'Ironwood (2018)';

/** A folder no sheet row names, beside the fixture: `no-row`. */
async function noRowIronwood() {
  const box = sandbox('films');
  placeVideo(box, DIE_HARD, `${IRONWOOD}/${IRONWOOD}.mp4`);
  const { problem, filed } = await inReview(box, 'no-row');
  return { ...box, problem, filed };
}

describe('createImporter.importGuessed — Import as', () => {
  it('adds the guessed title linked where it lies', async () => {
    const box = await noRowIronwood();

    const outcome = await box.importer.importGuessed(box.problem.id, box.filed);

    expect(outcome).toEqual({ kind: 'imported' });
    const movie = movieTitled(box.storage, 'Ironwood');
    expect(movie).toMatchObject({
      videoFolderId: box.folder.id,
      videoPath: `${IRONWOOD}/${IRONWOOD}.mp4`,
    });
    expect(plays(box.playback, movie)).toBe('file');
  });
});

// --- A film Resolve ----------------------------------------------------------

/** Die Hard's folder holding a second video: `no-video`, for the form. */
async function twoVideoDieHard() {
  const box = sandbox('films');
  placeVideo(box, DIE_HARD, 'Die Hard (1988)/Die.Hard.1988.1080p.mkv');
  const { problem, filed } = await inReview(box, 'no-video');
  const dieHard = join(box.folder.path, 'Die Hard (1988)');
  const form = {
    title: 'Die Hard',
    year: 1988,
    director: null,
    synopsis: null,
    rating: null,
    cast: [],
    genres: [],
    video: { found: join(dieHard, 'Die.Hard.1988.1080p.mp4') },
    poster: { found: join(dieHard, 'Images', 'poster.jpg') },
    backdrop: null,
    subtitles: [
      {
        file: {
          found: join(dieHard, 'Subtitles', 'Die.Hard.1988.1080p.en.srt'),
        },
        language: 'English',
      },
    ],
  };
  return { ...box, problem, filed, form };
}

/** A track the route already stored from bytes, as its Stored path. */
async function pickedTrack(
  box: Sandbox,
  folder: string,
  from: string
): Promise<string> {
  return box.mediaDomain.storeUpload(
    folder,
    'picked.srt',
    createReadStream(join(box.folder.path, from))
  );
}

describe('createImporter.resolve — a film Resolve’s Found file', () => {
  it('links the found video, and still copies the poster and subtitles', async () => {
    const box = await twoVideoDieHard();

    const movie = await box.importer.resolve(
      box.problem.id,
      box.form,
      box.filed
    );

    expect(movie).toMatchObject({
      videoFolderId: box.folder.id,
      videoPath: DIE_HARD,
    });
    expect(movie.posterPath).not.toBeNull();
    expect(existsSync(join(box.media, movie.posterPath ?? ''))).toBe(true);
    for (const track of movie.subtitles) {
      expect(existsSync(join(box.media, track.path))).toBe(true);
    }
    expect(existsSync(join(box.media, DIE_HARD))).toBe(false);
    expect(plays(box.playback, movie)).toBe('file');
  });
});

// --- A Series Resolve --------------------------------------------------------

const STRAY = 'Tidewater (2018)/Season 01/Behind the Scenes.mp4';

/** A stray with no number beside Tidewater's two episodes: `unplaced`. */
async function unplacedTidewater() {
  const box = sandbox('shows');
  placeVideo(
    box,
    'Tidewater (2018)/Season 01/Tidewater.S01E01.Low.Water.mp4',
    STRAY
  );
  const { problem, filed } = await inReview(box, 'unplaced');
  const form = {
    title: 'Tidewater',
    cast: [],
    genres: [],
    poster: null,
    backdrop: null,
    episodes: [
      {
        season: 1,
        number: 3,
        title: 'Behind the Scenes',
        video: { found: join(box.folder.path, STRAY) },
        subtitles: [],
      },
    ],
  };
  return { ...box, problem, filed, form };
}

const third = (episodes: Episode[]): Episode => {
  const episode = episodes.find((each) => each.number === 3);
  if (episode === undefined) {
    throw new Error(`no third episode: ${JSON.stringify(episodes)}`);
  }
  return episode;
};

describe('createImporter.resolveSeries — a Series Resolve’s Found files', () => {
  it('links each found episode where it lies', async () => {
    const box = await unplacedTidewater();

    await box.importer.resolveSeries(box.problem.id, box.form, box.filed);

    const episode = third(tidewaterEpisodes(box.storage));
    expect(episode).toMatchObject({
      videoFolderId: box.folder.id,
      videoPath: STRAY,
    });
    expect(plays(box.playback, episode)).toBe('file');
  });

  it('leaves the held episodes linked as they were', async () => {
    const box = await unplacedTidewater();
    const held = tidewaterEpisodes(box.storage);

    await box.importer.resolveSeries(box.problem.id, box.form, box.filed);

    expect(tidewaterEpisodes(box.storage).slice(0, 2)).toEqual(held);
  });
});

// --- The Media folder a Resolve records ---------------------------------------
//
// A Linked video sits in no managed folder, so the folder a Resolve reserved
// for its art and subtitles is the only one the title has — and it must be the
// one recorded, or a Fetch details stores nothing and a Delete strands the
// folder.

const NEW_SHOW = 'Lighthouse Keepers (2020)/Season 01';

/** A new show of one unnumbered video and its subtitle: `unplaced`, no series. */
async function unplacedNewShow() {
  const box = sandbox('shows');
  placeVideo(
    box,
    'Tidewater (2018)/Season 01/Tidewater.S01E01.Low.Water.mp4',
    `${NEW_SHOW}/Bonus One.mp4`
  );
  placeVideo(
    box,
    'Tidewater (2018)/Season 01/Tidewater.S01E01.Low.Water.mp4',
    `${NEW_SHOW}/Bonus One.en.srt`
  );
  const { problems, filed } = await runToEnd(box.importer, box.sheet);
  const problem = problems.find(
    (each) => each.kind === 'unplaced' && each.seriesId === undefined
  );
  if (problem === undefined) {
    throw new Error('no unplaced Problem for the new show');
  }
  const form = {
    title: 'Lighthouse Keepers',
    cast: [],
    genres: [],
    poster: null,
    backdrop: null,
    episodes: [
      {
        season: 1,
        number: 1,
        title: 'Bonus One',
        video: { found: join(box.folder.path, NEW_SHOW, 'Bonus One.mp4') },
        subtitles: [
          {
            file: {
              found: join(box.folder.path, NEW_SHOW, 'Bonus One.en.srt'),
            },
            language: 'English',
          },
        ],
      },
    ],
  };
  return { ...box, problem, filed, form };
}

describe('createImporter — a Resolve in a Link run records its Media folder', () => {
  it('a film Resolve records the folder its poster was copied into', async () => {
    const box = await twoVideoDieHard();

    const movie = await box.importer.resolve(
      box.problem.id,
      box.form,
      box.filed
    );

    const folder = (movie.posterPath ?? '').split('/')[0];
    expect(folder).not.toBe('');
    expect(box.storage.mediaFolderOf('movie', movie.id)).toBe(folder);
  });

  it('a Series Resolve adding a show with no poster records the Series folder its subtitles went into', async () => {
    const box = await unplacedNewShow();

    const series = await box.importer.resolveSeries(
      box.problem.id,
      box.form,
      box.filed
    );

    const [episode] = box.storage.listEpisodes(series.id);
    expect(episode.videoFolderId).toBe(box.folder.id);
    const folder = episode.subtitles[0].path.split('/')[0];
    expect(existsSync(join(box.media, folder))).toBe(true);
    expect(box.storage.mediaFolderOf('series', series.id)).toBe(folder);
  });
});

describe('createImporter — a Resolve over picked bytes finds the title’s folder', () => {
  it('a Series Resolve whose first picked file is an episode’s track keeps the Series folder, not its season', async () => {
    const box = await unplacedNewShow();
    const reserved = box.mediaDomain.reserveFolder('Lighthouse Keepers', null);
    const stored = await pickedTrack(
      box,
      box.mediaDomain.seasonFolder(reserved, 1),
      `${NEW_SHOW}/Bonus One.en.srt`
    );
    const [first] = box.form.episodes;

    const series = await box.importer.resolveSeries(
      box.problem.id,
      {
        ...box.form,
        episodes: [
          {
            ...first,
            subtitles: [
              { file: { stored }, language: 'English' },
              ...first.subtitles,
            ],
          },
        ],
      },
      box.filed
    );

    const [episode] = box.storage.listEpisodes(series.id);
    expect(episode.subtitles[0].path).toBe(stored);
    expect(box.storage.mediaFolderOf('series', series.id)).toBe(
      stored.split('/')[0]
    );
    // The found track went into the same season, not a season under it.
    const found = episode.subtitles[1].path.split('/');
    expect(found).toHaveLength(3);
    expect(found[0]).toBe(stored.split('/')[0]);
  });
});

// --- 76, Whole add follow-up (issue #725): the Backdrop on a Resolve ----------
//
// `ResolveForm` and `ResolveSeriesForm` take `backdrop: ResolveFile | null`,
// placed as the poster is: art, so a found one is copied into the title's
// **Media folder** even in a Link run, and stored as `backdropPath`. A join
// keeps the held series' backdrop and reads none from the form.

describe('createImporter — a Resolve takes a Backdrop', () => {
  it('a film Resolve copies the found backdrop into the poster’s folder, even in a Link run', async () => {
    const box = await twoVideoDieHard();
    const found = join(
      box.folder.path,
      'Die Hard (1988)',
      'Images',
      'backdrop.jpg'
    );

    const movie = await box.importer.resolve(
      box.problem.id,
      {
        ...box.form,
        backdrop: { found },
      },
      box.filed
    );

    const folder = box.storage.mediaFolderOf('movie', movie.id);
    expect(movie.backdropPath).toBe(`${folder}/backdrop.jpg`);
    expect(existsSync(join(box.media, movie.backdropPath ?? ''))).toBe(true);
  });

  it('a film Resolve keeps a stored backdrop as it is', async () => {
    const box = await twoVideoDieHard();
    const folder = box.mediaDomain.reserveFolder('Die Hard', 1988);
    const stored = await box.mediaDomain.storeUpload(
      folder,
      'wide.jpg',
      createReadStream(
        join(box.folder.path, 'Die Hard (1988)', 'Images', 'backdrop.jpg')
      )
    );

    const movie = await box.importer.resolve(
      box.problem.id,
      {
        ...box.form,
        backdrop: { stored },
      },
      box.filed
    );

    expect(movie.backdropPath).toBe(stored);
  });

  it('a Series Resolve adding a show copies the found backdrop into its Series folder', async () => {
    const box = await unplacedNewShow();
    const found = join(
      box.folder.path,
      'Lighthouse Keepers (2020)',
      'fanart.jpg'
    );
    copyFileSync(
      join(
        box.folder.path,
        'Tidewater (2018)',
        'Season 01',
        'Images',
        'poster.jpg'
      ),
      found
    );

    const series = await box.importer.resolveSeries(
      box.problem.id,
      {
        ...box.form,
        backdrop: { found },
      },
      box.filed
    );

    const folder = box.storage.mediaFolderOf('series', series.id);
    expect(series.backdropPath).toBe(`${folder}/fanart.jpg`);
    expect(existsSync(join(box.media, series.backdropPath ?? ''))).toBe(true);
    expect(box.storage.getSeries(series.id)?.backdropPath).toBe(
      series.backdropPath
    );
  });

  it('a film Resolve refuses a found backdrop outside the run’s roots, leaving no folder', async () => {
    const box = await twoVideoDieHard();
    const before = readdirSync(box.media).sort();

    await expect(
      box.importer.resolve(
        box.problem.id,
        {
          ...box.form,
          backdrop: { found: join(box.media, '..', '..', 'elsewhere.jpg') },
        },
        box.filed
      )
    ).rejects.toBeInstanceOf(ImportPathError);

    expect(readdirSync(box.media).sort()).toEqual(before);
  });
});
