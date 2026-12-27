// @vitest-environment node
//
// 58, Folder layout, Phase 7 (issue #540): the writes that touch a Library
// sheet.
//
// `LibraryStorage.onChange(listener) => unsubscribe` calls its listener with
// the **Library folders** touched by every write that changes a cell of a
// **Library sheet**: an add, an edit, a delete, Clear details, a Fetch details,
// an import or a scan (the Source folder recorded), a rating, a heart, a Status
// crossing. A **Watch tick** that crosses no Status calls nothing.
//
// Real in-memory SQLite through the public seam; each write is made against
// a title recorded under folder A, and the test reads which folders the
// listener was handed.

import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '..';
import { openDatabase } from '../../db';
import {
  closeTracked,
  freshStorage,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { createChanges } from './changes';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** A library with folder A listed, a film and a series recorded under it. */
function world() {
  const storage = freshStorage();
  const folder = storage.addLibraryFolder('E:\\Movies');
  const film = storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: folder.id,
    })
  );
  storage.setSourceFolder(film.id, folder.id, 'Heat (1995)');
  const series = storage.addSeries({ title: 'Harbor', year: 2020 }, [
    {
      season: 1,
      number: 1,
      videoPath: 'Harbor (2020)/Season 01/Harbor S01E01.mkv',
      videoFolderId: folder.id,
      sourceFile: 'Season 01/Harbor S01E01.mkv',
    },
  ]);
  storage.setSourceFolder(series.id, folder.id, 'Harbor (2020)');
  const episode = storage.listEpisodes(series.id).at(0);
  expect(episode).toBeDefined();
  if (episode === undefined) {
    throw new Error('the world holds no episode');
  }
  return { storage, folderId: folder.id, film, series, episode };
}

/** Every folder id the listener was handed while `write` ran. */
function touchedBy(storage: LibraryStorage, write: () => void): string[] {
  const listener = vi.fn<(folderIds: string[]) => void>();
  const unsubscribe = storage.onChange(listener);
  try {
    write();
  } finally {
    unsubscribe();
  }
  return listener.mock.calls.flatMap(([folderIds]) => folderIds);
}

describe('LibraryStorage.onChange: a write that changes a sheet cell', () => {
  it('an add (the import and the scan recording its Source folder) touches its folder', () => {
    const { storage, folderId } = world();

    const touched = touchedBy(storage, () => {
      const added = storage.addMovie(
        newMovie({
          title: 'Ronin',
          year: 1998,
          videoPath: 'Ronin (1998)/Ronin.mkv',
          videoFolderId: folderId,
        })
      );
      storage.setSourceFolder(added.id, folderId, 'Ronin (1998)');
    });

    expect(touched).toContain(folderId);
  });

  it('a series add with its episodes touches its folder', () => {
    const { storage, folderId, series } = world();

    expect(
      touchedBy(storage, () =>
        storage.addEpisode(series.id, {
          season: 1,
          number: 2,
          videoPath: 'Harbor (2020)/Season 01/Harbor S01E02.mkv',
          videoFolderId: folderId,
          sourceFile: 'Season 01/Harbor S01E02.mkv',
        })
      )
    ).toContain(folderId);
  });

  it('a film edit touches its folder', () => {
    const { storage, folderId, film } = world();

    expect(
      touchedBy(storage, () =>
        storage.updateMovie(film.id, { synopsis: 'A heist.' })
      )
    ).toContain(folderId);
  });

  it('a series edit touches its folder', () => {
    const { storage, folderId, series, episode } = world();

    expect(
      touchedBy(storage, () =>
        storage.updateSeries(series.id, {
          title: 'Harbor',
          year: 2020,
          endYear: null,
          synopsis: 'A port town.',
          creator: null,
          cast: [],
          rating: null,
          genres: [],
          posterPath: null,
          backdropPath: null,
          episodes: [
            {
              id: episode.id,
              season: 1,
              number: 1,
              videoPath: episode.videoPath,
            },
          ],
        })
      )
    ).toContain(folderId);
  });

  it('a film delete and a series delete touch their folder', () => {
    const { storage, folderId, film, series } = world();

    expect(touchedBy(storage, () => storage.deleteMovie(film.id))).toContain(
      folderId
    );
    expect(touchedBy(storage, () => storage.deleteSeries(series.id))).toContain(
      folderId
    );
  });

  it('Clear details on a film and on a series touch their folder', () => {
    const { storage, folderId, film, series } = world();

    expect(
      touchedBy(storage, () => storage.clearMovieDetails(film.id))
    ).toContain(folderId);
    expect(
      touchedBy(storage, () => storage.clearSeriesDetails(series.id))
    ).toContain(folderId);
  });

  it('a Fetch details of a film, a series, an episode and a Season poster touches their folder', () => {
    const { storage, folderId, film, series, episode } = world();

    expect(
      touchedBy(storage, () =>
        storage.enrichMovie(film.id, { synopsis: 'A heist.' })
      )
    ).toContain(folderId);
    expect(
      touchedBy(storage, () =>
        storage.enrichSeries(series.id, { synopsis: 'A port town.' })
      )
    ).toContain(folderId);
    expect(
      touchedBy(storage, () =>
        storage.enrichEpisode(episode.id, { title: 'Arrivals' })
      )
    ).toContain(folderId);
    expect(
      touchedBy(storage, () =>
        storage.setSeasonPoster(series.id, 1, 'harbor/season-01.jpg')
      )
    ).toContain(folderId);
  });

  it('a rating on a film and on a series touches their folder', () => {
    const { storage, folderId, film, series } = world();

    expect(touchedBy(storage, () => storage.setRating(film.id, 8))).toContain(
      folderId
    );
    expect(
      touchedBy(storage, () => storage.setSeriesRating(series.id, 6))
    ).toContain(folderId);
  });

  it('a heart on a film and on a series touches their folder', () => {
    const { storage, folderId, film, series } = world();

    expect(
      touchedBy(storage, () => storage.setFavorite(film.id, true))
    ).toContain(folderId);
    expect(
      touchedBy(storage, () => storage.setSeriesFavorite(series.id, true))
    ).toContain(folderId);
  });

  it('a film crossing a Status touches its folder: started, finished, unwatched', () => {
    const { storage, folderId, film } = world();

    expect(
      touchedBy(storage, () => storage.setResumePosition(film.id, 30))
    ).toContain(folderId);
    expect(touchedBy(storage, () => storage.markWatched(film.id))).toContain(
      folderId
    );
    expect(touchedBy(storage, () => storage.markUnwatched(film.id))).toContain(
      folderId
    );
  });

  it('an episode crossing a Status touches its folder', () => {
    const { storage, folderId, episode } = world();

    expect(
      touchedBy(storage, () => storage.setEpisodeResumePosition(episode.id, 30))
    ).toContain(folderId);
    expect(
      touchedBy(storage, () => storage.setEpisodeWatched(episode.id, true))
    ).toContain(folderId);
    expect(
      touchedBy(storage, () => storage.setEpisodeWatched(episode.id, false))
    ).toContain(folderId);
  });
});

describe('LibraryStorage.onChange: a Watch tick that crosses no Status', () => {
  it('calls nothing for a film already in progress', () => {
    const { storage, film } = world();
    storage.setResumePosition(film.id, 30);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.setResumePosition(film.id, 60);

    expect(listener).not.toHaveBeenCalled();
  });

  it('calls nothing for an episode already in progress', () => {
    const { storage, episode } = world();
    storage.setEpisodeResumePosition(episode.id, 30);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.setEpisodeResumePosition(episode.id, 60);

    expect(listener).not.toHaveBeenCalled();
  });

  it('calls nothing for a film already watched', () => {
    const { storage, film } = world();
    storage.markWatched(film.id);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.setResumePosition(film.id, 30);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('LibraryStorage.onChange: unsubscribe', () => {
  it('stops calling a listener once it unsubscribes', () => {
    const { storage, film } = world();
    const listener = vi.fn();
    const unsubscribe = storage.onChange(listener);

    unsubscribe();
    storage.setRating(film.id, 8);

    expect(listener).not.toHaveBeenCalled();
  });
});

// 78, Reset round trip, Phase 1 (issue #736): the **Library change**.
//
// Every write names the titles it touched as the listener's second argument:
// `onTitle` and `onCreated` the title, `onEpisode` and an episode's Status
// crossing its series, `beforeTitle` the title it deletes, `setSourceFolder`
// its title. A touch with no folder still tells no one, and a listener
// taking only the folders still hears them.

/** A listener of both arguments, and every call it was handed. */
function libraryChanges() {
  const listener = vi.fn<(folderIds: string[], titleIds: string[]) => void>();
  return {
    listener,
    titleIds: () => listener.mock.calls.flatMap(([, titleIds]) => titleIds),
  };
}

/** The title ids handed to a two-argument listener while `write` ran. */
function titlesTouchedBy(storage: LibraryStorage, write: () => void): string[] {
  const { listener, titleIds } = libraryChanges();
  const unsubscribe = storage.onChange(listener);
  try {
    write();
  } finally {
    unsubscribe();
  }
  return titleIds();
}

/**
 * The world over a database on disk, and a second {@link createChanges} over
 * the same file: the seam a write wrapped by `onCreated` or touched by hand is
 * read through, since no storage write creates a title already in a folder.
 */
function changesOverWorld() {
  const dir = sandboxRoot('familyflix-library-change-');
  const path = join(dir, 'familyflix.db');
  const storage = track(createSqliteStorage(path));
  const folder = storage.addLibraryFolder('E:\\Movies');
  const film = storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: folder.id,
    })
  );
  storage.setSourceFolder(film.id, folder.id, 'Heat (1995)');
  const changes = createChanges(track(openDatabase(path)));
  return { changes, folderId: folder.id, film };
}

describe('LibraryStorage.onChange: the titles a write touched', () => {
  it('a film write and a series write through onTitle name the title', () => {
    const { storage, film, series } = world();

    expect(
      titlesTouchedBy(storage, () => storage.setRating(film.id, 8))
    ).toEqual([film.id]);
    expect(
      titlesTouchedBy(storage, () => storage.setSeriesFavorite(series.id, true))
    ).toEqual([series.id]);
  });

  it('a write through onCreated names the title it made', () => {
    const { changes, folderId, film } = changesOverWorld();
    const { listener } = libraryChanges();
    changes.onChange(listener);

    changes.onCreated(() => ({ id: film.id }))();

    expect(listener).toHaveBeenCalledWith([folderId], [film.id]);
  });

  it('an episode write names its series', () => {
    const { storage, series, episode } = world();

    expect(
      titlesTouchedBy(storage, () =>
        storage.enrichEpisode(episode.id, { title: 'Arrivals' })
      )
    ).toEqual([series.id]);
  });

  it('an episode crossing a Status names its series', () => {
    const { storage, series, episode } = world();

    expect(
      titlesTouchedBy(storage, () =>
        storage.setEpisodeResumePosition(episode.id, 30)
      )
    ).toEqual([series.id]);
  });

  it('a film crossing a Status names the film', () => {
    const { storage, film } = world();

    expect(
      titlesTouchedBy(storage, () => storage.setResumePosition(film.id, 30))
    ).toEqual([film.id]);
  });

  it('a delete names the title it deleted', () => {
    const { storage, film, series } = world();

    expect(
      titlesTouchedBy(storage, () => storage.deleteMovie(film.id))
    ).toEqual([film.id]);
    expect(
      titlesTouchedBy(storage, () => storage.deleteSeries(series.id))
    ).toEqual([series.id]);
  });

  it('setSourceFolder names its title', () => {
    const { storage, folderId } = world();
    const ronin = storage.addMovie(
      newMovie({
        title: 'Ronin',
        year: 1998,
        videoPath: 'Ronin (1998)/Ronin.mkv',
        videoFolderId: folderId,
      })
    );

    expect(
      titlesTouchedBy(storage, () =>
        storage.setSourceFolder(ronin.id, folderId, 'Ronin (1998)')
      )
    ).toEqual([ronin.id]);
  });

  it('a touch with no folder tells no one, its titles with it', () => {
    const { changes, folderId, film } = changesOverWorld();
    const { listener } = libraryChanges();
    changes.onChange(listener);

    changes.touch([null], [film.id]);
    changes.touch([folderId], [film.id]);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith([folderId], [film.id]);
  });

  it('a one-argument listener still hears the folders beside a two-argument one', () => {
    const { storage, folderId, film } = world();
    const folders = vi.fn<(folderIds: string[]) => void>();
    const { listener } = libraryChanges();
    storage.onChange(folders);
    storage.onChange(listener);

    storage.setRating(film.id, 8);

    expect(folders.mock.calls.map(([folderIds]) => folderIds)).toEqual([
      [folderId],
    ]);
    expect(listener).toHaveBeenCalledWith([folderId], [film.id]);
  });
});

// 88, Watched edit, Phase 3 (issue #825): a press over many episodes is one
// change to the title, so its sheet is rewritten once.
describe('LibraryStorage.onChange: a Watch mark over several episodes', () => {
  it('is one change, naming the series and its folder once', () => {
    const { storage, folderId, series, episode } = world();
    const second = storage.addEpisode(series.id, {
      season: 1,
      number: 2,
      videoPath: 'Harbor (2020)/Season 01/Harbor S01E02.mkv',
      videoFolderId: folderId,
      sourceFile: 'Season 01/Harbor S01E02.mkv',
    });
    const listener = vi.fn();
    storage.onChange(listener);

    storage.markEpisodes(series.id, [episode.id, second.id], 'watched');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith([folderId], [series.id]);
  });
});

// 88, Watched edit, Phase 3 (issue #826): an _Undo_ is one change too.
describe('LibraryStorage.onChange: an Undo over several episodes', () => {
  it('is one change, naming the series and its folder once', () => {
    const { storage, folderId, series, episode } = world();
    const second = storage.addEpisode(series.id, {
      season: 1,
      number: 2,
      videoPath: 'Harbor (2020)/Season 01/Harbor S01E02.mkv',
      videoFolderId: folderId,
      sourceFile: 'Season 01/Harbor S01E02.mkv',
    });
    const before = storage.markEpisodes(
      series.id,
      [episode.id, second.id],
      'watched'
    );
    expect(before).toHaveLength(2);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.restoreEpisodes(series.id, before ?? []);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith([folderId], [series.id]);
  });
});

// 88, Watched edit, Phase 6 (issue #831): a film's _Undo_, one change as well.
describe('LibraryStorage.onChange: an Undo on a film', () => {
  it('is one change, naming the film and its folder once', () => {
    const { storage, folderId, film } = world();
    storage.markWatched(film.id);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.restoreWatchState(film.id, {
      watched: false,
      resumePositionSeconds: 600,
      lastWatchedAt: '2020-06-01T00:00:00.000Z',
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith([folderId], [film.id]);
  });
});
