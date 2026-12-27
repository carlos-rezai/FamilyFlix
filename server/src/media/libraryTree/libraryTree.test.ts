// @vitest-environment node
//
// 85, Library tree, Phase 1 (issue #794): the **Library tree**'s one read out
// of the route, `libraryTitleList` grown: the roots (each listed **Library
// folder** in the order added, its reach read once and its `scanned` flag, then
// _Added in FamilyFlix_, the Managed media directory, only when it holds a
// title) and every **Library title** A to Z, both kinds together, each grown
// by `libraryFolderId`, `folderName`, `genres`, `rating` and `tmdbScore`. A
// title sits under `libraryFolderId ?? its first linked video's folder`; one
// whose folder is no longer listed falls to _Added in FamilyFlix_. The paths
// and **Linked files** are `libraryTitleList`'s, carried over unchanged.
//
// Over a real `:memory:` library, a sandboxed media root and a sandboxed
// Library folder, the route suites' harness.

import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { libraryTree } from './libraryTree';

const storages: LibraryStorage[] = [];

afterEach(() => {
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** A file at a path under a root, its directories made. */
function place(root: string, relative: string): void {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, 'bytes');
}

/** A fresh library, a managed media root and one listed Library folder. */
function fresh() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  const root = sandboxRoot('familyflix-library-tree-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;
  return { storage, root, media, library, folderId };
}

type Fresh = ReturnType<typeof fresh>;

/** A second listed Library folder, made on disk. */
function secondFolder(at: Fresh, name = 'Series') {
  const path = join(at.root, name);
  mkdirSync(path);
  return { path, id: at.storage.addLibraryFolder(path).id };
}

/** A film linked where it lies, its Source folder recorded unless `null`. */
function linkedFilm(
  at: Fresh,
  title: string,
  video: string,
  source: { folder: string; file?: string } | null
) {
  place(at.library, video);
  const film = at.storage.addMovie({
    title,
    videoPath: video,
    videoFolderId: at.folderId,
    mediaFolder: `${title.toLowerCase()}-managed`,
  });
  if (source !== null) {
    at.storage.setSourceFolder(
      film.id,
      at.folderId,
      source.folder,
      source.file
    );
  }
  return film;
}

/** A copied film the family added by hand: no Library folder at all. */
function handAdded(at: Fresh, title = 'Heat') {
  return at.storage.addMovie({
    title,
    videoPath: `${title.toLowerCase()}-1995/${title}.mkv`,
    mediaFolder: `${title.toLowerCase()}-1995`,
  });
}

type Tree = Awaited<ReturnType<typeof libraryTree>>;

/** A title of the tree by name. */
const named = (tree: Tree, title: string) =>
  tree.titles.find((entry) => entry.title === title);

describe('libraryTree — the roots', () => {
  it('answers each listed Library folder in the order added', async () => {
    const at = fresh();
    const series = secondFolder(at, 'Series');
    const kids = secondFolder(at, 'Kids');

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders.map((folder) => [folder.id, folder.path])).toEqual([
      [at.folderId, at.library],
      [series.id, series.path],
      [kids.id, kids.path],
    ]);
  });

  it('answers a folder a run has read as scanned, one never read as not', async () => {
    const at = fresh();
    const series = secondFolder(at);
    at.storage.markScanned([at.folderId], '2026-12-01T10:00:00.000Z');

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders.map((folder) => [folder.id, folder.scanned])).toEqual([
      [at.folderId, true],
      [series.id, false],
    ]);
  });

  it('answers each folder’s reach, an unplugged one unreachable', async () => {
    const at = fresh();
    const series = secondFolder(at);
    renameSync(at.library, join(at.root, 'Unplugged'));

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders.map((folder) => [folder.id, folder.reachable])).toEqual(
      [
        [at.folderId, false],
        [series.id, true],
      ]
    );
  });

  it('answers Added in FamilyFlix last, the Managed media directory, when it holds a title', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders).toHaveLength(2);
    expect(tree.folders[1]).toMatchObject({
      id: null,
      path: at.media,
      reachable: true,
    });
  });

  it('answers no root but the listed folders, a copied title in none of them still answered', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders.map((folder) => folder.id)).toEqual([at.folderId]);
    expect(named(tree, 'Heat')).toMatchObject({ libraryFolderId: null });
  });

  it('answers no Added in FamilyFlix when every title has a listed folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Heat (1995)/Heat.mkv', { folder: 'Heat (1995)' });

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.folders.map((folder) => folder.id)).toEqual([at.folderId]);
  });

  it('answers no roots at all on a library with no folders and no titles', async () => {
    const storage = createSqliteStorage(':memory:');
    storages.push(storage);
    const media = join(sandboxRoot('familyflix-library-tree-empty-'), 'media');
    mkdirSync(media);

    const tree = await libraryTree(storage, media);

    expect(tree).toEqual({ folders: [], titles: [] });
  });
});

describe('libraryTree — where each title sits', () => {
  it('places a title by its recorded Library folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Heat (1995)/Heat.mkv', { folder: 'Heat (1995)' });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.libraryFolderId).toBe(at.folderId);
  });

  it('places a title with no folder id by its first linked video’s folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Loose/Heat.1995.mkv', null);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.libraryFolderId).toBe(at.folderId);
  });

  it('places a hand-added title under Added in FamilyFlix', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.libraryFolderId).toBeNull();
  });

  it('places a title whose folder was taken off the list under Added in FamilyFlix', async () => {
    const at = fresh();
    const series = secondFolder(at);
    const film = handAdded(at);
    at.storage.setSourceFolder(film.id, series.id, 'Heat (1995)');
    at.storage.removeLibraryFolder(series.id);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.libraryFolderId).toBeNull();
    expect(tree.folders.map((folder) => folder.id)).toEqual([
      at.folderId,
      null,
    ]);
  });
});

describe('libraryTree — the titles', () => {
  it('answers every title A to Z, films and series together', async () => {
    const at = fresh();
    at.storage.addMovie({ title: 'zodiac', videoPath: 'zodiac/z.mkv' });
    at.storage.addMovie({ title: 'Alien', videoPath: 'alien/a.mkv' });
    at.storage.addSeries({ title: 'beacon Hill', mediaFolder: 'beacon' });

    const tree = await libraryTree(at.storage, at.media);

    expect(tree.titles.map((title) => [title.kind, title.title])).toEqual([
      ['movie', 'Alien'],
      ['series', 'beacon Hill'],
      ['movie', 'zodiac'],
    ]);
  });

  it('names a linked title by its Title folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Films/Heat (1995)/Heat.mkv', {
      folder: 'Films/Heat (1995)',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.folderName).toBe('Heat (1995)');
  });

  it('names a title with no Title folder by its Media folder', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.folderName).toBe('heat-1995');
  });

  it('answers a film grown by its genres in held order, its rating and its TMDB score', async () => {
    const at = fresh();
    const film = at.storage.addMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
      genres: ['Crime', 'Action', 'Drama'],
      rating: 8,
      tmdbScore: 7.9,
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')).toMatchObject({
      kind: 'movie',
      id: film.id,
      year: 1995,
      libraryFolderId: null,
      folderName: 'heat-1995',
      genres: ['Crime', 'Action', 'Drama'],
      rating: 8,
      tmdbScore: 7.9,
    });
  });

  it('answers an unrated title with no genres as such', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')).toMatchObject({
      genres: [],
      rating: null,
      tmdbScore: null,
    });
  });

  it('answers a series grown the same, its Year range and counts kept', async () => {
    const at = fresh();
    at.storage.addSeries(
      {
        title: 'Harbor and Vine',
        year: 2019,
        endYear: 2023,
        mediaFolder: 'harbor',
        genres: ['Drama', 'Thriller'],
        tmdbScore: 7.4,
      },
      [
        { season: 1, number: 1, videoPath: 'harbor/season-01/S01E01.mkv' },
        { season: 2, number: 1, videoPath: 'harbor/season-02/S02E01.mkv' },
      ]
    );

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Harbor and Vine')).toMatchObject({
      kind: 'series',
      year: 2019,
      endYear: 2023,
      seasons: 2,
      episodes: 2,
      libraryFolderId: null,
      folderName: 'harbor',
      genres: ['Drama', 'Thriller'],
      rating: null,
      tmdbScore: 7.4,
    });
  });
});

describe('libraryTree — each title’s path, as libraryTitleList answered it', () => {
  it('answers a copied title’s Media folder', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.path).toBe(join(at.media, 'heat-1995'));
  });

  it('answers a linked Collection folder film’s video', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Collection/Heat.mkv', {
      folder: 'Collection',
      file: 'Heat.mkv',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.path).toBe(
      join(at.library, 'Collection', 'Heat.mkv')
    );
  });

  it('answers a linked title’s Source folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Heat (1995)/Heat.1995.mkv', {
      folder: 'Heat (1995)',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.path).toBe(join(at.library, 'Heat (1995)'));
  });

  it('answers a linked title with no Source folder its first video’s folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Loose/Heat.1995.mkv', null);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.path).toBe(join(at.library, 'Loose'));
  });
});

describe('libraryTree — each title’s Linked files, the kind only', () => {
  it('answers null for a copied title', async () => {
    const at = fresh();
    handAdded(at);

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.linkedFiles).toBeNull();
  });

  it('answers folder for a Source folder of its own', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Heat (1995)/Heat.1995.mkv', {
      folder: 'Heat (1995)',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.linkedFiles).toBe('folder');
  });

  it('answers videos for a shared Collection folder’s film', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Collection/Heat.mkv', {
      folder: 'Collection',
      file: 'Heat.mkv',
    });
    linkedFilm(at, 'Coco', 'Collection/Coco.mkv', {
      folder: 'Collection',
      file: 'Coco.mkv',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.linkedFiles).toBe('videos');
  });

  it('answers shared for a film whose video another held title plays', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Collection/Heat.mkv', {
      folder: 'Collection',
      file: 'Heat.mkv',
    });
    linkedFilm(at, 'Heat Again', 'Collection/Heat.mkv', {
      folder: 'Collection',
      file: 'Heat.mkv',
    });

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')?.linkedFiles).toBe('shared');
  });

  it('answers unreachable for a title in an unreadable Library folder', async () => {
    const at = fresh();
    linkedFilm(at, 'Heat', 'Heat (1995)/Heat.1995.mkv', {
      folder: 'Heat (1995)',
    });
    renameSync(at.library, join(at.root, 'Unplugged'));

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Heat')).toMatchObject({
      linkedFiles: 'unreachable',
      path: join(at.library, 'Heat (1995)'),
    });
  });

  it('answers a linked show folder for its Show folder', async () => {
    const at = fresh();
    place(at.library, 'Harbor and Vine/Season 01/S01E01.mkv');
    const show = at.storage.addSeries(
      { title: 'Harbor and Vine', mediaFolder: 'harbor' },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'Harbor and Vine/Season 01/S01E01.mkv',
          videoFolderId: at.folderId,
        },
      ]
    );
    at.storage.setSourceFolder(show.id, at.folderId, 'Harbor and Vine');

    const tree = await libraryTree(at.storage, at.media);

    expect(named(tree, 'Harbor and Vine')).toMatchObject({
      linkedFiles: 'folder',
      libraryFolderId: at.folderId,
      folderName: 'Harbor and Vine',
    });
  });
});

// `libraryTitleList`'s large household, carried: the tree is read on every
// visit to Manage library and every detail read's Delete facts, so it must
// grow with the videos, not with titles times videos.
describe('libraryTree — a large library', () => {
  const FILMS = 450;
  const SHOWS = 80;
  const EPISODES = 45;

  /** The library: a film per Source folder, a show per Show folder. */
  function large(): Fresh {
    const at = fresh();
    for (let film = 0; film < FILMS; film += 1) {
      const folder = `Film ${film} (2000)`;
      const added = at.storage.addMovie({
        title: `Film ${film}`,
        videoPath: `${folder}/Film ${film}.mkv`,
        videoFolderId: at.folderId,
        mediaFolder: `film-${film}`,
      });
      at.storage.setSourceFolder(added.id, at.folderId, folder);
    }
    for (let show = 0; show < SHOWS; show += 1) {
      const folder = `Show ${show}`;
      const added = at.storage.addSeries(
        { title: `Show ${show}`, mediaFolder: `show-${show}` },
        Array.from({ length: EPISODES }, (_, index) => ({
          season: 1,
          number: index + 1,
          videoPath: `${folder}/Season 01/S01E${index + 1}.mkv`,
          videoFolderId: at.folderId,
        }))
      );
      at.storage.setSourceFolder(added.id, at.folderId, folder);
    }
    return at;
  }

  it('reads 530 titles over 4050 linked videos within a second, each its own folder', async () => {
    const at = large();

    const started = performance.now();
    const tree = await libraryTree(at.storage, at.media);
    const elapsed = performance.now() - started;

    expect(tree.titles).toHaveLength(FILMS + SHOWS);
    expect(tree.titles.every((title) => title.linkedFiles === 'folder')).toBe(
      true
    );
    expect(elapsed).toBeLessThan(1000);
  }, 60_000);
});
