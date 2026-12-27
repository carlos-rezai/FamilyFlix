// @vitest-environment node
//
// 58, Folder layout, Phase 9 (issue #542): the Layout fill a save runs.
//
// `createLayoutFill({ storage, media, librarySheet })` answers the **Layout
// fill** a save runs: `fill(titleId)` reads the title from the library (a film or a
// series, its art, its tracks, its seasons' posters and its episodes' Stills
// with their **Still source**) and runs `fillLayout` into its **Title
// folder**, only for a title with a **Source folder** in a reachable
// **Library folder**. A title with no Source folder, or in an
// **Unreachable** folder, gets none: nothing written, no line. The
// **Touched fill**'s phase (issue #736) follows below.
//
// Real in-memory SQLite, a real `createMedia` over a sandboxed media root
// whose stored files are written by hand, a real temporary Library folder.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
} from '../createLibrarySheet/createLibrarySheet';
import { readSheet } from '../readSheet/readSheet';
import { createLayoutFill, LAYOUT_FILL_DELAY_MS } from './createLayoutFill';

/** Each stored file and the bytes it holds. */
const STORED: Record<string, string> = {
  'heat-1995/poster.jpg': 'heat poster',
  'heat-1995/poster-2.png': 'heat poster, chosen again as png',
  'heat-1995/heat.nl.srt': 'heat dutch',
  'harbor-2020/season-01/poster.jpg': 'harbor season poster',
  'harbor-2020/season-01/poster-2.jpg': 'harbor season poster, chosen again',
  'harbor-2020/stills/s1e1.jpg': 'tmdb still',
  'harbor-2020/season-01/e2.frame.jpg': 'frame still',
  'ronin-1998/poster.jpg': 'ronin poster',
};

/** A Library folder holding Heat's and Harbor's empty Title folders, listed. */
function world({
  seam = (real) => real,
  librarySheet = { touch: vi.fn<(folderIds: readonly string[]) => void>() },
}: {
  seam?: (real: Media) => Media;
  librarySheet?: { touch: (folderIds: readonly string[]) => void };
} = {}) {
  const sandbox = sandboxRoot('familyflix-create-layout-fill-');
  const library = join(sandbox, 'Library');
  const mediaRoot = join(sandbox, 'media');
  for (const [stored, bytes] of Object.entries(STORED)) {
    const file = join(mediaRoot, ...stored.split('/'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  mkdirSync(join(library, 'Heat (1995)'), { recursive: true });
  writeFileSync(join(library, 'Heat (1995)', 'Heat.mkv'), 'a film');
  mkdirSync(join(library, 'Harbor (2020)', 'Season 01'), { recursive: true });
  mkdirSync(join(library, 'Ronin (1998)'), { recursive: true });
  writeFileSync(join(library, 'Ronin (1998)', 'Ronin.mkv'), 'a film');

  const storage = freshStorage();
  const folder = storage.addLibraryFolder(library);
  const media = seam(createMedia(mediaRoot, unfittedArt()));
  const fill = createLayoutFill({ storage, media, librarySheet });
  return { library, storage, folder, fill, media, librarySheet };
}

/** Heat, linked in its Title folder, with a stored poster and a Dutch track. */
function addHeat(
  storage: ReturnType<typeof world>['storage'],
  folderId: string
) {
  return storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: folderId,
      posterPath: 'heat-1995/poster.jpg',
      subtitles: [{ path: 'heat-1995/heat.nl.srt', language: 'Dutch' }],
    })
  );
}

/** Every file under a directory, relative to it with forward slashes. */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .split(/[\\/]/)
        .join('/')
    )
    .sort();
}

describe('createLayoutFill: a title with a Source folder in a reachable folder', () => {
  it('fills a film’s Title folder from what the library holds', async () => {
    const { library, storage, folder, fill } = world();
    const heat = addHeat(storage, folder.id);
    storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');

    const outcome = await fill.fill(heat.id);

    expect(filesUnder(join(library, 'Heat (1995)'))).toEqual([
      'Heat.mkv',
      'Images/poster.jpg',
      'Subtitles/Dutch.srt',
    ]);
    expect(
      readFileSync(join(library, 'Heat (1995)', 'Images', 'poster.jpg'), 'utf8')
    ).toBe('heat poster');
    expect(outcome.written).toHaveLength(2);
  });

  it('fills a series’ season poster and its tmdb Still, never its Frame still', async () => {
    const { library, storage, folder, fill } = world();
    const harbor = storage.addSeries({ title: 'Harbor', year: 2020 }, [
      {
        season: 1,
        number: 1,
        videoPath: 'Harbor (2020)/Season 01/Harbor S01E01.mkv',
        videoFolderId: folder.id,
        sourceFile: 'Season 01/Harbor S01E01.mkv',
      },
      {
        season: 1,
        number: 2,
        videoPath: 'Harbor (2020)/Season 01/Harbor S01E02.mkv',
        videoFolderId: folder.id,
        sourceFile: 'Season 01/Harbor S01E02.mkv',
      },
    ]);
    storage.setSourceFolder(harbor.id, folder.id, 'Harbor (2020)');
    storage.setSeasonPoster(harbor.id, 1, 'harbor-2020/season-01/poster.jpg');
    const episodes = storage.getSeriesDetail(harbor.id)?.seasons[0].episodes;
    const [first, second] = [...(episodes ?? [])].sort(
      (a, b) => a.number - b.number
    );
    storage.enrichEpisode(first.id, {
      stillPath: 'harbor-2020/stills/s1e1.jpg',
      stillSource: 'tmdb',
    });
    storage.enrichEpisode(second.id, {
      stillPath: 'harbor-2020/season-01/e2.frame.jpg',
      stillSource: 'frame',
    });

    await fill.fill(harbor.id);

    expect(filesUnder(join(library, 'Harbor (2020)'))).toEqual([
      'Season 01/Images/Stills/S01E01.jpg',
      'Season 01/Images/poster.jpg',
    ]);
  });
});

describe('createLayoutFill: a title that gets no Layout fill', () => {
  it('writes nothing for a title with no Source folder', async () => {
    const { library, storage, folder, fill } = world();
    const heat = addHeat(storage, folder.id);

    const outcome = await fill.fill(heat.id);

    expect(outcome).toEqual({ written: [], lines: [] });
    expect(filesUnder(join(library, 'Heat (1995)'))).toEqual(['Heat.mkv']);
  });

  it('writes nothing for a title in an Unreachable folder', async () => {
    const { library, storage, folder, fill } = world();
    const heat = addHeat(storage, folder.id);
    storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');
    rmSync(library, { recursive: true, force: true });

    const outcome = await fill.fill(heat.id);

    expect(outcome).toEqual({ written: [], lines: [] });
    expect(existsSync(library)).toBe(false);
  });

  it('writes nothing for a copied title', async () => {
    const { storage, fill } = world();
    const copied = storage.addMovie(
      newMovie({
        title: 'Copied',
        year: 2003,
        posterPath: 'heat-1995/poster.jpg',
      })
    );

    const outcome = await fill.fill(copied.id);

    expect(outcome).toEqual({ written: [], lines: [] });
  });
});

// 64, Rescan a folder, Phase 4 (issue #621): the household's Season folder.
//
// The composition names each season's folder through `seasonFolderOf`: the
// folder its episodes' **Source files** lie in, else `Season 01`.
describe('createLayoutFill: a season written into the folder its episodes lie in', () => {
  /** Harbor's season 1, its episodes' Source files as given, its poster stored. */
  function addHarbor(
    { storage, folder }: ReturnType<typeof world>,
    sourceFiles: (string | null)[]
  ) {
    const harbor = storage.addSeries(
      { title: 'Harbor', year: 2020 },
      sourceFiles.map((sourceFile, index) => ({
        season: 1,
        number: index + 1,
        videoPath: `Harbor (2020)/${sourceFile ?? `Harbor S01E0${index + 1}.mkv`}`,
        videoFolderId: folder.id,
        sourceFile,
      }))
    );
    storage.setSourceFolder(harbor.id, folder.id, 'Harbor (2020)');
    storage.setSeasonPoster(harbor.id, 1, 'harbor-2020/season-01/poster.jpg');
    return harbor;
  }

  it('writes the Season poster into Season 1 when the episodes lie there', async () => {
    const box = world();
    rmSync(join(box.library, 'Harbor (2020)', 'Season 01'), {
      recursive: true,
    });
    mkdirSync(join(box.library, 'Harbor (2020)', 'Season 1'));
    const harbor = addHarbor(box, [
      'Season 1/Harbor S01E01.mkv',
      'Season 1/Harbor S01E02.mkv',
    ]);

    await box.fill.fill(harbor.id);

    expect(filesUnder(join(box.library, 'Harbor (2020)'))).toEqual([
      'Season 1/Images/poster.jpg',
    ]);
  });

  it('still spells Season 01 for a season with no episode in a folder', async () => {
    const box = world();
    rmSync(join(box.library, 'Harbor (2020)', 'Season 01'), {
      recursive: true,
    });
    const harbor = addHarbor(box, ['Harbor S01E01.mkv', null]);

    await box.fill.fill(harbor.id);

    expect(filesUnder(join(box.library, 'Harbor (2020)'))).toEqual([
      'Season 01/Images/poster.jpg',
    ]);
  });
});

// 78, Reset round trip, Phase 1 (issue #736): the **Touched fill**.
//
// `touch(titleIds)` notes the titles a write touched; each is filled once,
// `LAYOUT_FILL_DELAY_MS` after the last touch, in turn behind any fill in
// flight. `flush()` fills every pending title now and settles once they are
// filled. A title the fill cannot reach fills nothing and throws nothing.
//
// Only `setTimeout` and `clearTimeout` are faked, so the fill's own file
// reads and writes still run.
describe('createLayoutFill: the Touched fill', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const fakeTimers = () =>
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

  /**
   * Waits `ms` of real time, so a fill that should not run has had its
   * chance.
   */
  async function realPause(ms = 100): Promise<void> {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  }

  /**
   * Ronin, linked in its Title folder with a stored poster, its Source folder
   * on record.
   */
  function addRonin(
    storage: ReturnType<typeof world>['storage'],
    folderId: string
  ) {
    const ronin = storage.addMovie(
      newMovie({
        title: 'Ronin',
        year: 1998,
        videoPath: 'Ronin (1998)/Ronin.mkv',
        videoFolderId: folderId,
        posterPath: 'ronin-1998/poster.jpg',
      })
    );
    storage.setSourceFolder(ronin.id, folderId, 'Ronin (1998)');
    return ronin;
  }

  /** Heat with its Source folder on record. */
  function addScannedHeat(
    storage: ReturnType<typeof world>['storage'],
    folderId: string
  ) {
    const heat = addHeat(storage, folderId);
    storage.setSourceFolder(heat.id, folderId, 'Heat (1995)');
    return heat;
  }

  const heatPoster = (library: string) =>
    join(library, 'Heat (1995)', 'Images', 'poster.jpg');
  const roninPoster = (library: string) =>
    join(library, 'Ronin (1998)', 'Images', 'poster.jpg');

  it('waits the sheet’s own delay, 3000 ms', () => {
    expect(LAYOUT_FILL_DELAY_MS).toBe(3000);
  });

  it('fills nothing before the delay, then fills the noted titles', async () => {
    fakeTimers();
    const { library, storage, folder, fill } = world();
    const heat = addScannedHeat(storage, folder.id);
    const ronin = addRonin(storage, folder.id);

    fill.touch([heat.id, ronin.id]);
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS - 1);
    await realPause();

    expect(existsSync(heatPoster(library))).toBe(false);
    expect(existsSync(roninPoster(library))).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    await vi.waitFor(() => {
      expect(filesUnder(join(library, 'Heat (1995)'))).toEqual([
        'Heat.mkv',
        'Images/poster.jpg',
        'Subtitles/Dutch.srt',
      ]);
      expect(readFileSync(roninPoster(library), 'utf8')).toBe('ronin poster');
    });
  });

  it('restarts the delay on a second touch', async () => {
    fakeTimers();
    const { library, storage, folder, fill } = world();
    const heat = addScannedHeat(storage, folder.id);
    const ronin = addRonin(storage, folder.id);

    fill.touch([heat.id]);
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS - 1000);
    fill.touch([ronin.id]);
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS - 1);
    await realPause();

    expect(existsSync(heatPoster(library))).toBe(false);
    expect(existsSync(roninPoster(library))).toBe(false);

    await vi.advanceTimersByTimeAsync(1);

    await vi.waitFor(() => {
      expect(existsSync(heatPoster(library))).toBe(true);
      expect(existsSync(roninPoster(library))).toBe(true);
    });
  });

  it('fills a title touched twice once', async () => {
    fakeTimers();
    const { library, storage, folder, media } = world();
    const heat = addScannedHeat(storage, folder.id);
    const titleSource = vi.fn(storage.titleSource);
    const fill = createLayoutFill({
      storage: { ...storage, titleSource },
      media,
      librarySheet: { touch: () => undefined },
    });

    fill.touch([heat.id]);
    fill.touch([heat.id]);
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS);
    await vi.waitFor(() => {
      expect(existsSync(heatPoster(library))).toBe(true);
    });
    await fill.flush();
    await realPause();

    expect(
      titleSource.mock.calls.filter(([id]) => id === heat.id)
    ).toHaveLength(1);
  });

  it('flush fills every pending title now and settles once they are filled', async () => {
    fakeTimers();
    const { library, storage, folder, fill } = world();
    const heat = addScannedHeat(storage, folder.id);
    const ronin = addRonin(storage, folder.id);
    fill.touch([heat.id, ronin.id]);

    await fill.flush();

    expect(filesUnder(join(library, 'Heat (1995)'))).toEqual([
      'Heat.mkv',
      'Images/poster.jpg',
      'Subtitles/Dutch.srt',
    ]);
    expect(readFileSync(roninPoster(library), 'utf8')).toBe('ronin poster');
  });

  it('flush with nothing pending settles, filling nothing', async () => {
    const { library, storage, folder, fill } = world();
    addScannedHeat(storage, folder.id);

    await fill.flush();

    expect(filesUnder(join(library, 'Heat (1995)'))).toEqual(['Heat.mkv']);
  });

  it('a touched fill waits behind a fill in flight', async () => {
    fakeTimers();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let arrive: () => void = () => undefined;
    const reached = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const { library, storage, folder, fill } = world({
      seam: (real) => ({
        ...real,
        readStored: async (stored) => {
          if (stored === 'heat-1995/poster.jpg') {
            arrive();
            await gate;
          }
          return real.readStored(stored);
        },
      }),
    });
    const heat = addScannedHeat(storage, folder.id);
    const ronin = addRonin(storage, folder.id);

    const inFlight = fill.fill(heat.id);
    await reached;
    fill.touch([ronin.id]);
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS);
    await realPause();

    expect(existsSync(roninPoster(library))).toBe(false);

    release();
    await inFlight;
    await fill.flush();

    await vi.waitFor(() => {
      expect(readFileSync(roninPoster(library), 'utf8')).toBe('ronin poster');
    });
  });

  it('fills nothing and throws nothing for a title with no reachable Source folder', async () => {
    fakeTimers();
    const { library, storage, folder, fill } = world();
    const unscanned = addHeat(storage, folder.id);
    const ronin = addRonin(storage, folder.id);
    rmSync(join(library, 'Ronin (1998)'), { recursive: true, force: true });
    const gone = 'no-such-title';

    expect(() => fill.touch([unscanned.id, ronin.id, gone])).not.toThrow();
    await vi.advanceTimersByTimeAsync(LAYOUT_FILL_DELAY_MS);
    await expect(fill.flush()).resolves.toBeUndefined();
    await realPause();

    expect(filesUnder(join(library, 'Heat (1995)'))).toEqual(['Heat.mkv']);
    expect(existsSync(join(library, 'Ronin (1998)'))).toBe(false);
  });
});

// 78, Reset round trip, Phase 2 (issue #737): the sheet sees it.
//
// A fill that writes, explicit or touched, touches its folder's **Library
// sheet** once, so the sheet reads the filled folder and its **Path cells**
// are never left blank by timing. A fill that writes nothing touches no
// sheet, so the fill and the sheet never trigger each other. A sheet a run's
// review holds stays held: the touch only notes the folder.
describe('createLayoutFill: a fill that writes touches its sheet', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Heat with its Source folder on record. */
  function addScannedHeat(
    storage: ReturnType<typeof world>['storage'],
    folderId: string
  ) {
    const heat = addHeat(storage, folderId);
    storage.setSourceFolder(heat.id, folderId, 'Heat (1995)');
    return heat;
  }

  it('an explicit fill that writes touches its folder’s sheet once', async () => {
    const touch = vi.fn<(folderIds: readonly string[]) => void>();
    const { storage, folder, fill } = world({ librarySheet: { touch } });
    const heat = addScannedHeat(storage, folder.id);

    const outcome = await fill.fill(heat.id);

    expect(outcome.written).not.toHaveLength(0);
    expect(touch).toHaveBeenCalledTimes(1);
    expect(touch).toHaveBeenCalledWith([folder.id]);
  });

  it('a touched fill that writes touches its folder’s sheet once', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const touch = vi.fn<(folderIds: readonly string[]) => void>();
    const { library, storage, folder, fill } = world({
      librarySheet: { touch },
    });
    const heat = addScannedHeat(storage, folder.id);

    fill.touch([heat.id]);
    await fill.flush();

    expect(
      existsSync(join(library, 'Heat (1995)', 'Images', 'poster.jpg'))
    ).toBe(true);
    expect(touch).toHaveBeenCalledTimes(1);
    expect(touch).toHaveBeenCalledWith([folder.id]);
  });

  it('a fill that writes nothing touches no sheet', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const touch = vi.fn<(folderIds: readonly string[]) => void>();
    const { storage, folder, fill } = world({ librarySheet: { touch } });
    const heat = addScannedHeat(storage, folder.id);
    const unscanned = addHeat(storage, folder.id);
    await fill.fill(heat.id);
    touch.mockClear();

    const again = await fill.fill(heat.id);
    const none = await fill.fill(unscanned.id);
    fill.touch([heat.id, unscanned.id]);
    await fill.flush();

    expect(again.written).toHaveLength(0);
    expect(none.written).toHaveLength(0);
    expect(touch).not.toHaveBeenCalled();
  });

  it('a sheet held by a run’s review is not rewritten by the fill’s touch until released', async () => {
    let sheet: ReturnType<typeof createLibrarySheet> | null = null;
    const touch = vi.fn((folderIds: readonly string[]) => {
      sheet?.touch(folderIds);
    });
    const { library, storage, folder, fill } = world({
      librarySheet: { touch },
    });
    sheet = createLibrarySheet({ storage });
    storage.markScanned([folder.id], '2026-12-01T00:00:00.000Z');
    const heat = addScannedHeat(storage, folder.id);
    const sheetFile = join(library, ...LIBRARY_SHEET.split('/'));
    sheet.hold(folder.id);

    await fill.fill(heat.id);
    await sheet.flush();

    expect(touch).toHaveBeenCalledWith([folder.id]);
    expect(existsSync(sheetFile)).toBe(false);

    sheet.release(folder.id);
    await sheet.flush();

    const rows = await readSheet(
      readFileSync(sheetFile),
      'familyflix-library.csv'
    );
    expect(rows.find((row) => row.title === 'Heat')).toMatchObject({
      poster: 'Heat (1995)/Images/poster.jpg',
    });
  });
});

// 79, Replaced art, Phase 1 (issue #743): a re-chosen Season poster reaches
// the folder.
//
// The fill reads the title's **Fill records** through
// `storage.fillRecordsIn` before it runs `fillLayout`, and saves its
// `recorded` through `storage.recordFills` after. A **Season poster** the
// fill wrote, unchanged since, is **Replaced art** once the library holds
// another; the replacement counts as a write, so it touches the sheet.
describe('createLayoutFill: the Fill records', () => {
  const SEASON_POSTER = 'Harbor (2020)/Season 01/Images/poster.jpg';

  /** Harbor with season 1's poster stored, filled once into its empty slot. */
  async function filledHarbor() {
    const touch = vi.fn<(folderIds: readonly string[]) => void>();
    const box = world({ librarySheet: { touch } });
    const harbor = box.storage.addSeries({ title: 'Harbor', year: 2020 }, [
      {
        season: 1,
        number: 1,
        videoPath: 'Harbor (2020)/Season 01/Harbor S01E01.mkv',
        videoFolderId: box.folder.id,
        sourceFile: 'Season 01/Harbor S01E01.mkv',
      },
    ]);
    box.storage.setSourceFolder(harbor.id, box.folder.id, 'Harbor (2020)');
    box.storage.setSeasonPoster(
      harbor.id,
      1,
      'harbor-2020/season-01/poster.jpg'
    );
    await box.fill.fill(harbor.id);
    touch.mockClear();
    return { ...box, harbor, touch };
  }

  it('saves a record of what it wrote through storage', async () => {
    const { storage, folder } = await filledHarbor();

    const records = storage.fillRecordsIn(folder.id, [SEASON_POSTER]);

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      path: SEASON_POSTER,
      stored: 'harbor-2020/season-01/poster.jpg',
    });
  });

  it('reads the records before the fill, so a re-chosen Season poster replaces its own', async () => {
    const { library, storage, folder, fill, harbor } = await filledHarbor();
    storage.setSeasonPoster(harbor.id, 1, 'harbor-2020/season-01/poster-2.jpg');

    await fill.fill(harbor.id);

    expect(
      readFileSync(join(library, ...SEASON_POSTER.split('/')), 'utf8')
    ).toBe('harbor season poster, chosen again');
    expect(storage.fillRecordsIn(folder.id, [SEASON_POSTER])).toEqual([
      expect.objectContaining({
        path: SEASON_POSTER,
        stored: 'harbor-2020/season-01/poster-2.jpg',
      }),
    ]);
  });

  it('a replacement touches its folder’s sheet', async () => {
    const { storage, folder, fill, harbor, touch } = await filledHarbor();
    storage.setSeasonPoster(harbor.id, 1, 'harbor-2020/season-01/poster-2.jpg');

    const outcome = await fill.fill(harbor.id);

    expect(outcome.written).toHaveLength(1);
    expect(touch).toHaveBeenCalledTimes(1);
    expect(touch).toHaveBeenCalledWith([folder.id]);
  });
});

// 79, Replaced art, Phase 2 (issue #744): every art slot.
//
// A poster chosen again with a new extension replaces the one the fill wrote
// under its own name, and the replacement touches the **Library sheet**, so
// the sheet's Poster cell names the new file.
describe('createLayoutFill: a replaced poster with a new extension', () => {
  it('the sheet’s Poster cell names the new file', async () => {
    let sheet: ReturnType<typeof createLibrarySheet> | null = null;
    const touch = vi.fn((folderIds: readonly string[]) => {
      sheet?.touch(folderIds);
    });
    const { library, storage, folder, fill } = world({
      librarySheet: { touch },
    });
    sheet = createLibrarySheet({ storage });
    storage.markScanned([folder.id], '2026-12-01T00:00:00.000Z');
    const heat = addHeat(storage, folder.id);
    storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');
    await fill.fill(heat.id);
    await sheet.flush();
    storage.updateMovie(heat.id, { posterPath: 'heat-1995/poster-2.png' });

    await fill.fill(heat.id);
    await sheet.flush();

    expect(filesUnder(join(library, 'Heat (1995)', 'Images'))).toEqual([
      'poster.png',
    ]);
    const rows = await readSheet(
      readFileSync(join(library, ...LIBRARY_SHEET.split('/'))),
      'familyflix-library.csv'
    );
    expect(rows.find((row) => row.title === 'Heat')).toMatchObject({
      poster: 'Heat (1995)/Images/poster.png',
    });
  });
});
