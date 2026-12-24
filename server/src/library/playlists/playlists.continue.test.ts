// @vitest-environment node
//
// 89, Playlists, Phase 12 (issue #852): `continuePlaylists` on the four browse
// payloads: the started playlists not **Removed from Continue**, last played
// first, on top of the row's 15. A search narrows them by name; a **Rating
// band** leaves them out. Through `LibraryStorage`, over a real `:memory:`
// database; a removal is seeded by putting the whole playlist back, at an
// instant of its own. The route that sets one is `routes.continueRemoved`'s.

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LibraryStorage } from '../index';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import {
  DEFAULT_MOVIE_SORT,
  type LibraryQuery,
  type NewMovie,
  type PlaylistCursor,
  type PlaylistItemRef,
} from '@/types';

afterEach(() => {
  vi.useRealTimers();
});

const PAYLOADS: Array<
  [string, (storage: LibraryStorage, query: LibraryQuery) => unknown]
> = [
  ['movies by genre', (storage, query) => storage.getHome(query)],
  ['all movies', (storage, query) => storage.getMovieGrid(query)],
  ['all series', (storage, query) => storage.getSeriesHome(query)],
  ['series by genre', (storage, query) => storage.getSeriesRows(query)],
];

const query = (narrowed: Partial<LibraryQuery> = {}): LibraryQuery => ({
  sort: DEFAULT_MOVIE_SORT,
  ...narrowed,
});

/** What a payload holding exactly these playlists, in this order, matches. */
const holding = (...names: string[]) => ({
  continuePlaylists: names.map((name) => ({ name })),
});

function at<T>(instant: string, act: () => T): T {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(instant));
  const result = act();
  vi.useRealTimers();
  return result;
}

const EVENING = '2026-12-10T20:00:00.000Z';

function addFilm(
  storage: LibraryStorage,
  title: string,
  extra: Partial<NewMovie> = {}
): PlaylistItemRef & { kind: 'movie' } {
  const { id } = storage.addMovie(
    newMovie({ title, videoPath: `${title}/film.mkv`, ...extra })
  );
  return { kind: 'movie', movieId: id };
}

/** A show with `count` episodes in season 1: its id and theirs. */
function addShow(storage: LibraryStorage, title: string, count: number) {
  const { id: seriesId } = storage.addSeries({ title });
  const episodeIds = Array.from(
    { length: count },
    (_, i) =>
      storage.addEpisode(seriesId, {
        season: 1,
        number: i + 1,
        videoPath: `${title}/s01e0${i + 1}.mkv`,
      }).id
  );
  return { seriesId, episodeIds };
}

function addPlaylist(
  storage: LibraryStorage,
  name: string,
  items: PlaylistItemRef[]
): string {
  const making = storage.addPlaylist({ name, items });
  if (making.kind !== 'made') throw new Error(`no playlist: ${making.kind}`);
  return making.playlist.id;
}

const onFilm = ({ movieId }: { movieId: string }): PlaylistCursor => ({
  itemKey: `movie:${movieId}`,
  episodeId: null,
});

/** A playlist of one new film, played at `instant`. */
function addStarted(
  storage: LibraryStorage,
  name: string,
  instant = EVENING
): string {
  const film = addFilm(storage, `A film in ${name}`);
  const id = addPlaylist(storage, name, [film]);
  at(instant, () => storage.savePlaylistCursor(id, onFilm(film)));
  return id;
}

describe.each(PAYLOADS)('continuePlaylists: %s', (_name, read) => {
  it('holds a started playlist, and not one never played', () => {
    const storage = freshStorage();
    addStarted(storage, 'Friday');
    addPlaylist(storage, 'Sunday', [addFilm(storage, 'Heat')]);

    expect(read(storage, query())).toMatchObject(holding('Friday'));
  });

  it('says where a playlist is: its entry, its place in the queue and its collage', () => {
    const storage = freshStorage();
    const { seriesId, episodeIds } = addShow(storage, 'Harbor & Vine', 2);
    const film = addFilm(storage, 'Heat', { posterPath: 'Heat/poster.jpg' });
    storage.setEpisodeResumePosition(episodeIds[0], 600);
    const id = addPlaylist(storage, 'Friday', [
      { kind: 'series', seriesId },
      film,
      { kind: 'season', seriesId, season: 1 },
    ]);
    // The same episode is in the queue twice: the cursor's item tells which.
    storage.savePlaylistCursor(id, {
      itemKey: `season:${seriesId}:1`,
      episodeId: episodeIds[0],
    });
    const detail = storage.getPlaylist(id);

    expect(read(storage, query())).toMatchObject({
      continuePlaylists: [
        {
          id,
          name: 'Friday',
          position: 4,
          total: 5,
          current: {
            itemKey: `season:${seriesId}:1`,
            playable: { kind: 'episode', id: episodeIds[0] },
            title: 'Harbor & Vine',
            episode: { season: 1, number: 1 },
            resumePositionSeconds: 600,
          },
          collage: detail?.collage,
        },
      ],
    });
    expect(detail?.collage).toHaveLength(3);
  });

  it('leaves out a finished playlist, and one whose title is gone', () => {
    const storage = freshStorage();
    const finished = addStarted(storage, 'Finished');
    storage.savePlaylistCursor(finished, null);
    const heat = addFilm(storage, 'Heat');
    const orphaned = addPlaylist(storage, 'Orphaned', [
      heat,
      addFilm(storage, 'Ronin'),
    ]);
    storage.savePlaylistCursor(orphaned, onFilm(heat));
    storage.deleteMovie(heat.movieId);
    addStarted(storage, 'Friday');

    expect(read(storage, query())).toMatchObject(holding('Friday'));
  });

  it('leaves out one Removed from Continue, until it is played again', () => {
    const storage = freshStorage();
    const film = addFilm(storage, 'Heat');
    const id = addPlaylist(storage, 'Friday', [film]);
    at(EVENING, () => storage.savePlaylistCursor(id, onFilm(film)));
    addStarted(storage, 'Sunday', '2026-12-09T20:00:00.000Z');
    const played = storage.getPlaylist(id)?.playlist;
    if (played === undefined) throw new Error('the playlist is not held');

    storage.restorePlaylist({
      ...played,
      continueRemovedAt: '2026-12-11T09:00:00.000Z',
    });
    expect(read(storage, query())).toMatchObject(holding('Sunday'));

    at('2026-12-11T20:00:00.000Z', () =>
      storage.savePlaylistCursor(id, onFilm(film))
    );
    expect(read(storage, query())).toMatchObject(holding('Friday', 'Sunday'));
  });

  it('puts the last played first, however they were made or named', () => {
    const storage = freshStorage();
    addStarted(storage, 'Bravo', '2026-12-02T20:00:00.000Z');
    addStarted(storage, 'Charlie', '2026-12-03T20:00:00.000Z');
    addStarted(storage, 'Alpha', '2026-12-01T20:00:00.000Z');

    expect(read(storage, query({ sort: 'a-z' }))).toMatchObject(
      holding('Charlie', 'Bravo', 'Alpha')
    );
  });

  it('costs the row none of its 15', () => {
    const storage = freshStorage();
    for (let n = 1; n <= 16; n += 1) {
      addFilm(storage, `Film ${n}`, { resumePositionSeconds: 600 });
      const { episodeIds } = addShow(storage, `Show ${n}`, 1);
      storage.setEpisodeResumePosition(episodeIds[0], 600);
    }
    addStarted(storage, 'Friday', '2026-12-10T20:00:00.000Z');
    addStarted(storage, 'Sunday', '2026-12-09T20:00:00.000Z');

    const payload = read(storage, query());

    expect(payload).toMatchObject(holding('Friday', 'Sunday'));
    expect(
      (payload as { continueWatching: unknown[] }).continueWatching
    ).toHaveLength(15);
  });

  it.each([
    ['part of a name', 'family'],
    ['a name in other capitals', 'FRIDAY'],
  ])('is narrowed by a search for %s', (_what, search) => {
    const storage = freshStorage();
    addStarted(storage, 'Friday family night');
    addStarted(storage, 'Sunday');

    expect(read(storage, query({ search }))).toMatchObject(
      holding('Friday family night')
    );
  });

  it('is empty under a search that only a title in the playlist matches', () => {
    const storage = freshStorage();
    addStarted(storage, 'Friday');

    // “A film in Friday” is what the playlist holds.
    expect(read(storage, query({ search: 'a film' }))).toMatchObject(holding());
  });

  it('is empty under a Rating band, its films’ own ratings included', () => {
    const storage = freshStorage();
    const film = addFilm(storage, 'Heat', { rating: 7 });
    const id = addPlaylist(storage, 'Friday', [film]);
    storage.savePlaylistCursor(id, onFilm(film));

    expect(
      read(storage, query({ ratingBand: { from: 6, below: 8 } }))
    ).toMatchObject(holding());
  });
});

describe('continuePlaylists: a film being watched through a playlist', () => {
  it.each(PAYLOADS.slice(0, 2))('keeps its own card: %s', (_name, read) => {
    const storage = freshStorage();
    const film = addFilm(storage, 'Heat', { resumePositionSeconds: 600 });
    const id = addPlaylist(storage, 'Friday', [film]);
    storage.savePlaylistCursor(id, onFilm(film));

    expect(read(storage, query())).toMatchObject({
      ...holding('Friday'),
      continueWatching: [{ title: 'Heat' }],
    });
  });
});
