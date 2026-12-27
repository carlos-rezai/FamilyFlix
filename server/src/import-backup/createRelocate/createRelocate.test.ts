// @vitest-environment node
//
// 90, Drive handover, Phase 6 (issue #870): the look for a moved drive.
//
// `createRelocate({ storage, mediaPath, candidatePaths }).lookForMoved()`: each
// **Unreachable** folder's candidate paths are tried against the **Moved
// folder** proof, and the folder is **Relocated** when exactly one passes. Two
// or none leave it as it was, as does a candidate overlapping a listed folder
// or the **Managed media directory**. Calls at the same time share one look,
// and the look never throws.
//
// The candidate paths are injected, since no test can change a drive letter:
// here they are directories under `sandboxRoot`, over an in-memory library.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '../../library';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { createRelocate } from './createRelocate';

const FILMS = ['Heat (1995)/Heat.mkv', 'Alien (1979)/Alien.mkv'];
const OTHER_FILMS = ['Brazil (1985)/Brazil.mkv', 'Ran (1985)/Ran.mkv'];

/** Put films in a folder on disk, answering its path. */
function placeFilms(root: string, films: readonly string[] = FILMS): string {
  for (const film of films) {
    mkdirSync(dirname(join(root, film)), { recursive: true });
    writeFileSync(join(root, film), 'a film');
  }
  return root;
}

/** List a folder with films linked into it, answering its id. */
function listWithFilms(
  storage: LibraryStorage,
  path: string,
  films: readonly string[] = FILMS
): string {
  const { id } = storage.addLibraryFolder(path);
  for (const videoPath of films) {
    storage.addMovie(newMovie({ videoPath, videoFolderId: id }));
  }
  return id;
}

/** Every listed folder, as its id and path. */
const listed = (storage: LibraryStorage) =>
  storage.libraryFolders().map(({ id, path }) => ({ id, path }));

/**
 * An empty library with a folder per drive, `drive('E')`, and the paths the
 * candidates were asked for, in order. The candidates are the same path under
 * each of the drives named.
 */
function sandbox(drives: readonly string[]) {
  const root = sandboxRoot('familyflix-look-');
  const media = join(root, 'media');
  mkdirSync(media);
  const drive = (letter: string) => join(root, letter);
  const asked: string[] = [];
  const candidatePaths = (path: string): string[] => {
    asked.push(path);
    const within = path.slice(drive('D').length);
    return drives.map((letter) => drive(letter) + within);
  };
  return { storage: freshStorage(), media, drive, asked, candidatePaths };
}

describe('lookForMoved: one Moved folder', () => {
  it('Relocates the folder to it, its id kept', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E', 'F']);
    const id = listWithFilms(storage, join(drive('D'), 'Movies'));
    const moved = placeFilms(join(drive('F'), 'Movies'));

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: moved }]);
  });

  it('Relocates each of two Unreachable folders to its own', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E', 'F']);
    const first = listWithFilms(storage, join(drive('D'), 'Movies'));
    const second = listWithFilms(
      storage,
      join(drive('D'), 'More'),
      OTHER_FILMS
    );
    const movies = placeFilms(join(drive('E'), 'Movies'));
    const more = placeFilms(join(drive('F'), 'More'), OTHER_FILMS);

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([
      { id: first, path: movies },
      { id: second, path: more },
    ]);
  });
});

describe('lookForMoved: the folder left as it was', () => {
  it('with two Moved folders', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E', 'F']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    placeFilms(join(drive('E'), 'Movies'));
    placeFilms(join(drive('F'), 'Movies'));

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: old }]);
  });

  it('with none', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E', 'F']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: old }]);
  });

  it('with a folder of the same name without the videos', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    placeFilms(join(drive('E'), 'Movies'), OTHER_FILMS);

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: old }]);
  });

  it('while it is reachable, its candidates never asked for', async () => {
    const { storage, media, drive, asked, candidatePaths } = sandbox(['E']);
    const here = placeFilms(join(drive('D'), 'Movies'));
    const id = listWithFilms(storage, here);
    placeFilms(join(drive('E'), 'Movies'));

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: here }]);
    expect(asked).toEqual([]);
  });
});

describe('lookForMoved: a candidate that overlaps', () => {
  it.each([
    ['is a listed folder', 'Movies'],
    ['is inside a listed folder', ''],
    ['holds a listed folder', join('Movies', 'Heat (1995)')],
  ])('is refused when it %s', async (_case, other) => {
    const { storage, media, drive, candidatePaths } = sandbox(['E']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    placeFilms(join(drive('E'), 'Movies'));
    const listedPath = join(drive('E'), other);
    const listedId = storage.addLibraryFolder(listedPath).id;

    await createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([
      { id, path: old },
      { id: listedId, path: listedPath },
    ]);
  });

  it.each([
    ['is the Managed media directory', 'Movies'],
    ['is inside the Managed media directory', ''],
    ['holds the Managed media directory', join('Movies', 'media')],
  ])('is refused when it %s', async (_case, media) => {
    const { storage, drive, candidatePaths } = sandbox(['E']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    placeFilms(join(drive('E'), 'Movies'));

    await createRelocate({
      storage,
      mediaPath: join(drive('E'), media),
      candidatePaths,
    }).lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: old }]);
  });
});

describe('lookForMoved: calls at the same time', () => {
  it('share one look, each answered once it is done', async () => {
    const { storage, media, drive, asked, candidatePaths } = sandbox(['E']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    const moved = placeFilms(join(drive('E'), 'Movies'));
    const relocate = createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    });
    const seen = () => listed(storage);

    const answers = await Promise.all([
      relocate.lookForMoved().then(seen),
      relocate.lookForMoved().then(seen),
    ]);

    expect(answers).toEqual([[{ id, path: moved }], [{ id, path: moved }]]);
    expect(asked).toEqual([old]);
  });

  it('are the only ones to share: a later call looks again', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E']);
    const id = listWithFilms(storage, join(drive('D'), 'Movies'));
    const relocate = createRelocate({
      storage,
      mediaPath: media,
      candidatePaths,
    });
    await relocate.lookForMoved();
    const moved = placeFilms(join(drive('E'), 'Movies'));

    await relocate.lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: moved }]);
  });
});

describe('lookForMoved: never throws', () => {
  it('leaves the folder as it was when the write is refused', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E']);
    const old = join(drive('D'), 'Movies');
    const id = listWithFilms(storage, old);
    placeFilms(join(drive('E'), 'Movies'));
    const refusing: LibraryStorage = {
      ...storage,
      relocateLibraryFolder: () => {
        throw new Error('UNIQUE constraint failed: library_folders.path');
      },
    };

    await expect(
      createRelocate({
        storage: refusing,
        mediaPath: media,
        candidatePaths,
      }).lookForMoved()
    ).resolves.toBeUndefined();
    expect(listed(storage)).toEqual([{ id, path: old }]);
  });

  it('looks again after a look whose library could not be read', async () => {
    const { storage, media, drive, candidatePaths } = sandbox(['E']);
    const id = listWithFilms(storage, join(drive('D'), 'Movies'));
    const moved = placeFilms(join(drive('E'), 'Movies'));
    let locked = true;
    const relocate = createRelocate({
      storage: {
        ...storage,
        libraryFolders: () => {
          if (locked) {
            throw new Error('database is locked');
          }
          return storage.libraryFolders();
        },
      },
      mediaPath: media,
      candidatePaths,
    });

    await expect(relocate.lookForMoved()).resolves.toBeUndefined();
    locked = false;
    await relocate.lookForMoved();

    expect(listed(storage)).toEqual([{ id, path: moved }]);
  });
});
