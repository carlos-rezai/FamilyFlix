// @vitest-environment node
//
// 79, Replaced art, Phase 1 (issue #743): the Fill records.
//
// The fill-record storage over migration 18's `fill_records`, keyed by a
// Library folder's id and a path relative to it, `/`-joined. Each entry a
// **Fill record**: the file the **Layout fill** wrote, the **Stored path** it
// was copied from, that source's **File stamp** at the write and the written
// file's right after it.
//
// - `recordFills(folderId, records)` upserts them by path and tells no
//   **Library change**, like `markScanned`;
// - `fillRecordsIn(folderId, paths)` reads back the records for those paths;
// - unlisting a Library folder drops its records (`ON DELETE CASCADE`), and
//   deleting a title keeps them.
//
// A real in-memory SQLite library through the public `LibraryStorage`.

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FillRecord } from '..';
import {
  closeTracked,
  freshStorage,
} from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

afterEach(closeTracked);

const SEASON_POSTER = 'Tidewater (2018)/Season 01/Images/poster.jpg';
const POSTER = 'Tidewater (2018)/Images/poster.jpg';

const record = (
  path: string,
  stored: string,
  size: number,
  mtimeMs: number
): FillRecord => ({
  path,
  stored,
  source: { size, mtimeMs },
  written: { size, mtimeMs: mtimeMs + 0.5 },
});

const byPath = (records: readonly FillRecord[]): FillRecord[] =>
  [...records].sort((a, b) => a.path.localeCompare(b.path));

describe('library: the Fill records', () => {
  it('reads back the records recordFills saved, only for the paths asked', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    const season = record(
      SEASON_POSTER,
      'tidewater-2018/S01-poster.jpg',
      12,
      1_700_000_000_000.25
    );
    const poster = record(
      POSTER,
      'tidewater-2018/poster.jpg',
      20,
      1_700_000_000_100
    );

    storage.recordFills(folder.id, [season, poster]);

    expect(
      byPath(storage.fillRecordsIn(folder.id, [SEASON_POSTER, POSTER]))
    ).toEqual(byPath([season, poster]));
    expect(storage.fillRecordsIn(folder.id, [SEASON_POSTER])).toEqual([season]);
    expect(
      storage.fillRecordsIn(folder.id, ['Heat (1995)/Images/poster.jpg'])
    ).toEqual([]);
  });

  it('upserts by path: a second record of a path replaces the first', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    storage.recordFills(folder.id, [
      record(
        SEASON_POSTER,
        'tidewater-2018/S01-poster.jpg',
        12,
        1_700_000_000_000
      ),
    ]);
    const again = record(
      SEASON_POSTER,
      'tidewater-2018/S01-poster-2.jpg',
      30,
      1_700_000_500_000
    );

    storage.recordFills(folder.id, [again]);

    expect(storage.fillRecordsIn(folder.id, [SEASON_POSTER])).toEqual([again]);
  });

  it('keeps one folder’s records apart from another’s at the same path', () => {
    const storage = freshStorage();
    const films = storage.addLibraryFolder('E:\\Movies');
    const other = storage.addLibraryFolder('F:\\More movies');
    const season = record(
      SEASON_POSTER,
      'tidewater-2018/S01-poster.jpg',
      12,
      1_700_000_000_000
    );

    storage.recordFills(films.id, [season]);

    expect(storage.fillRecordsIn(other.id, [SEASON_POSTER])).toEqual([]);
  });

  it('tells no Library change', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    const listener = vi.fn();
    storage.onChange(listener);

    storage.recordFills(folder.id, [
      record(
        SEASON_POSTER,
        'tidewater-2018/S01-poster.jpg',
        12,
        1_700_000_000_000
      ),
    ]);

    expect(listener).not.toHaveBeenCalled();
  });

  it('drops a Library folder’s records when the folder is unlisted', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    storage.recordFills(folder.id, [
      record(
        SEASON_POSTER,
        'tidewater-2018/S01-poster.jpg',
        12,
        1_700_000_000_000
      ),
    ]);

    expect(storage.removeLibraryFolder(folder.id)).toEqual({ kind: 'removed' });

    expect(storage.fillRecordsIn(folder.id, [SEASON_POSTER])).toEqual([]);
    // Listed again at the same path: a new folder, holding no records.
    const again = storage.addLibraryFolder('E:\\Movies');
    expect(storage.fillRecordsIn(again.id, [SEASON_POSTER])).toEqual([]);
  });

  it('keeps the records when a title in the folder is deleted', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    const heat = storage.addMovie(
      newMovie({
        title: 'Heat',
        year: 1995,
        videoPath: 'Heat (1995)/Heat.mkv',
        videoFolderId: folder.id,
      })
    );
    storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');
    const poster = record(
      'Heat (1995)/Images/poster.jpg',
      'heat-1995/poster.jpg',
      11,
      1_700_000_000_000
    );
    storage.recordFills(folder.id, [poster]);

    storage.deleteMovie(heat.id);

    expect(storage.fillRecordsIn(folder.id, [poster.path])).toEqual([poster]);
  });
});
