// @vitest-environment node
//
// 90, Drive handover, Phase 5 (issue #868): the folders slice re-points a
// **Library folder** and lists its **Linked videos**.
//
// - `linkedVideoPaths(id)`: the relative paths of every film and episode whose
//   video is linked into that folder;
// - `relocateLibraryFolder(id, path)`: the path changed and the id kept, so
//   Linked videos, **Source folders**, **Left-out videos** and **Fill
//   records** follow. A **Library change** of that folder. A path already
//   listed throws, as an add's does, and changes nothing.
//
// A real in-memory SQLite library through the public `LibraryStorage`.

import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

const OLD = join('E:', 'Movies');
const NEW = join('F:', 'Movies');

describe('library: linkedVideoPaths', () => {
  it('lists the films and the episodes linked into that folder only', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);
    const kids = storage.addLibraryFolder(join('D:', 'Kids'));
    storage.addMovie(
      newMovie({ videoPath: 'Heat (1995)/Heat.mkv', videoFolderId: movies.id })
    );
    storage.addMovie(
      newMovie({ videoPath: 'Up (2009)/Up.mkv', videoFolderId: kids.id })
    );
    storage.addMovie(newMovie({ videoPath: 'copied-2001/Copied.mkv' }));
    storage.addSeries({ title: 'Tidewater' }, [
      {
        season: 1,
        number: 1,
        videoPath: 'T/e01.mp4',
        videoFolderId: movies.id,
      },
      {
        season: 1,
        number: 2,
        videoPath: 'T/e02.mp4',
        videoFolderId: movies.id,
      },
    ]);

    expect([...storage.linkedVideoPaths(movies.id)].sort()).toEqual([
      'Heat (1995)/Heat.mkv',
      'T/e01.mp4',
      'T/e02.mp4',
    ]);
  });

  it('is empty for a folder nothing is linked into', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);

    expect(storage.linkedVideoPaths(movies.id)).toEqual([]);
  });
});

describe('library: relocateLibraryFolder', () => {
  it('changes the path, and keeps the id, the order, the count and the mark', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);
    const kids = storage.addLibraryFolder(join('D:', 'Kids'));
    const heat = storage.addMovie(newMovie({ title: 'Heat' }));
    storage.setSourceFolder(heat.id, movies.id, 'Heat (1995)');
    storage.markScanned([movies.id], '2026-10-28T09:30:00.000Z');
    const [, kidsBefore] = storage.libraryFolders();

    storage.relocateLibraryFolder(movies.id, NEW);

    expect(storage.libraryFolders()).toEqual([
      {
        id: movies.id,
        path: NEW,
        titleCount: 1,
        scannedAt: '2026-10-28T09:30:00.000Z',
      },
      kidsBefore,
    ]);
    expect(kidsBefore?.id).toBe(kids.id);
  });

  it('keeps the Linked videos, Source folders, Left-out videos, Fill records and sheet hash', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);
    const heat = storage.addMovie(
      newMovie({
        title: 'Heat',
        videoPath: 'Heat (1995)/Heat.mkv',
        videoFolderId: movies.id,
      })
    );
    storage.setSourceFolder(heat.id, movies.id, 'Heat (1995)');
    storage.leaveOut([{ folderId: movies.id, videoPath: 'Gone/Gone.mkv' }]);
    const fill = {
      path: 'Heat (1995)/poster.jpg',
      stored: 'heat-1995/poster.jpg',
      source: { size: 10, mtimeMs: 1000 },
      written: { size: 10, mtimeMs: 2000 },
    };
    storage.recordFills(movies.id, [fill]);
    storage.setSheetHash(movies.id, 'a'.repeat(64));

    storage.relocateLibraryFolder(movies.id, NEW);

    expect(storage.linkedVideoPaths(movies.id)).toEqual([
      'Heat (1995)/Heat.mkv',
    ]);
    expect(storage.sourcePath(heat.id)).toBe(join(NEW, 'Heat (1995)'));
    expect([...storage.leftOut(movies.id)]).toEqual(['Gone/Gone.mkv']);
    expect(storage.fillRecordsIn(movies.id, [fill.path])).toEqual([fill]);
    expect(storage.sheetHash(movies.id)).toBe('a'.repeat(64));
  });

  it('is a Library change of that folder', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);
    storage.addLibraryFolder(join('D:', 'Kids'));
    const heard = vi.fn<(folderIds: string[]) => void>();
    storage.onChange((folderIds) => heard(folderIds));

    storage.relocateLibraryFolder(movies.id, NEW);

    expect(heard.mock.calls).toEqual([[[movies.id]]]);
  });

  it('throws on a path already listed, changing nothing and telling no one', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(OLD);
    storage.addLibraryFolder(NEW);
    const before = storage.libraryFolders();
    const heard = vi.fn();
    storage.onChange(heard);

    expect(() => storage.relocateLibraryFolder(movies.id, NEW)).toThrow(
      /unique/i
    );

    expect(storage.libraryFolders()).toEqual(before);
    expect(heard).not.toHaveBeenCalled();
  });
});
