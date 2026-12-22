// @vitest-environment node
//
// Series read — the series page's read, the player's read of one episode, and
// a series' episode list, through `LibraryStorage` over a real `:memory:`
// database. The storage half of what the router suites asserted of
// `GET /api/series/:id` and `GET /api/episodes/:id`; they keep the 404 and the
// payload.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '../..';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

/** `S01E02`, the way the assertions below read an episode. */
const tag = (episode: { season: number; number: number } | null) =>
  episode === null
    ? null
    : `S${String(episode.season).padStart(2, '0')}E${String(
        episode.number
      ).padStart(2, '0')}`;

/** Harbor & Vine: two episodes in season 1, three in season 2, added out of order. */
function seedHarbor(storage: LibraryStorage): string {
  const series = storage.addSeries({
    title: 'Harbor & Vine',
    year: 2019,
    genres: ['Drama', 'Comedy'],
  });
  for (const [season, number] of [
    [2, 1],
    [1, 2],
    [2, 3],
    [1, 1],
    [2, 2],
  ]) {
    storage.addEpisode(series.id, {
      season,
      number,
      videoPath: `harbor-vine-2019/season-0${season}/e${number}.mp4`,
    });
  }
  return series.id;
}

/**
 * Harbor & Vine for the player's read: S01E01–S01E02, then S02E01 _The Return_
 * and S02E04 _The Auction_ — a gap in the numbers, so "next" is the next held,
 * not number + 1.
 */
function seedWithGap(storage: LibraryStorage): Record<string, string> {
  const series = storage.addSeries({ title: 'Harbor & Vine', year: 2019 });
  const shape: [string, number, number, string | undefined][] = [
    ['S01E01', 1, 1, undefined],
    ['S01E02', 1, 2, 'Low Tide'],
    ['S02E01', 2, 1, 'The Return'],
    ['S02E04', 2, 4, 'The Auction'],
  ];
  const ids: Record<string, string> = {};
  for (const [code, season, number, title] of shape) {
    ids[code] = storage.addEpisode(series.id, {
      season,
      number,
      title,
      videoPath: `harbor-vine-2019/season-0${season}/${code}.mp4`,
    }).id;
  }
  return ids;
}

describe('series read: listEpisodes', () => {
  it('answers a series’ episodes in season, then episode order', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);

    expect(storage.listEpisodes(id).map(tag)).toEqual([
      'S01E01',
      'S01E02',
      'S02E01',
      'S02E02',
      'S02E03',
    ]);
  });

  it('answers no episodes for a series with none, or an id it does not hold', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Lighthouse Keepers' });

    expect(storage.listEpisodes(series.id)).toEqual([]);
    expect(storage.listEpisodes('no-such-series')).toEqual([]);
  });
});

describe('series read: getSeriesDetail', () => {
  it('answers the seasons in order, each with its episodes in order', () => {
    const storage = freshStorage();
    const detail = storage.getSeriesDetail(seedHarbor(storage));

    expect(detail?.seasons.map((season) => season.number)).toEqual([1, 2]);
    expect(detail?.seasons[0].episodes.map(tag)).toEqual(['S01E01', 'S01E02']);
    expect(detail?.seasons[1].episodes.map(tag)).toEqual([
      'S02E01',
      'S02E02',
      'S02E03',
    ]);
  });

  it('answers each episode with its derived watch status', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    storage.setEpisodeWatched(storage.listEpisodes(id)[0].id, true);

    const detail = storage.getSeriesDetail(id);

    expect(
      detail?.seasons[0].episodes.map((episode) => episode.status)
    ).toEqual(['watched', 'unwatched']);
  });

  it('answers the first episode as next for a show nobody has started', () => {
    const storage = freshStorage();
    const detail = storage.getSeriesDetail(seedHarbor(storage));

    expect(tag(detail?.next ?? null)).toBe('S01E01');
    expect(detail?.seasons.map((season) => tag(season.next))).toEqual([
      'S01E01',
      'S02E01',
    ]);
  });

  it('answers the series’ next episode across a season boundary', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    const [s1e1, s1e2, s2e1] = storage.listEpisodes(id);
    for (const episode of [s1e1, s1e2, s2e1]) {
      storage.setEpisodeWatched(episode.id, true);
    }

    expect(tag(storage.getSeriesDetail(id)?.next ?? null)).toBe('S02E02');
  });

  it('answers each season’s own next episode', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    const [s1e1, s1e2, s2e1] = storage.listEpisodes(id);
    for (const episode of [s1e1, s1e2, s2e1]) {
      storage.setEpisodeWatched(episode.id, true);
    }

    // Season 1 is finished, so its next is its first; season 2 picks up at E02.
    expect(
      storage.getSeriesDetail(id)?.seasons.map((season) => tag(season.next))
    ).toEqual(['S01E01', 'S02E02']);
  });

  it('answers the series watched once every episode is, and not before', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    const episodes = storage.listEpisodes(id);
    for (const episode of episodes.slice(0, -1)) {
      storage.setEpisodeWatched(episode.id, true);
    }

    expect(storage.getSeriesDetail(id)?.series.watched).toBe(false);

    storage.setEpisodeWatched(episodes[episodes.length - 1].id, true);

    const detail = storage.getSeriesDetail(id);
    expect(detail?.series.watched).toBe(true);
    expect(tag(detail?.next ?? null)).toBe('S01E01');
  });

  it('answers the ticket’s show a series next and season nexts that agree, specials last', () => {
    // QA ticket 580: S01E01 and S01E02 watched, one special. Play offers
    // S01E03 on the series page and on Season 1; the Season 0 page, a
    // specials-only list, keeps today's rule and offers its special.
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Tidewater', year: 2018 });
    for (const [season, number] of [
      [0, 1],
      [1, 1],
      [1, 2],
      [1, 3],
    ]) {
      storage.addEpisode(series.id, {
        season,
        number,
        videoPath: `tidewater-2018/season-0${season}/e${number}.mp4`,
      });
    }
    const [, s1e1, s1e2] = storage.listEpisodes(series.id);
    storage.setEpisodeWatched(s1e1.id, true);
    storage.setEpisodeWatched(s1e2.id, true);

    const detail = storage.getSeriesDetail(series.id);

    expect(tag(detail?.next ?? null)).toBe('S01E03');
    expect(detail?.seasons.map((season) => tag(season.next))).toEqual([
      'S00E01',
      'S01E03',
    ]);
  });

  it('answers a series with no episodes as no seasons and no next episode', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Lighthouse Keepers' });

    expect(storage.getSeriesDetail(series.id)).toMatchObject({
      seasons: [],
      next: null,
    });
  });

  it('answers only the series asked for', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    const other = storage.addSeries({ title: 'Lighthouse Keepers' });
    storage.addEpisode(other.id, {
      season: 1,
      number: 1,
      videoPath: 'lighthouse/e1.mp4',
    });

    const detail = storage.getSeriesDetail(id);

    expect(detail?.series.title).toBe('Harbor & Vine');
    expect(
      detail?.seasons
        .flatMap((season) => season.episodes)
        .map((e) => e.seriesId)
    ).toEqual([id, id, id, id, id]);
  });

  it('answers null for an id it does not hold, a movie’s among them', () => {
    const storage = freshStorage();
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.getSeriesDetail('no-such-series')).toBeNull();
    expect(storage.getSeriesDetail(movie.id)).toBeNull();
  });
});

// --- 39 — Season posters, Slice 2 (issue #322) ------------------------------
//
// The series page's read joins `season_posters`, driven by the seasons that
// have episodes: each `SeasonSummary` carries `posterPath`, `null` with no
// row. A row for a season with no episodes is never read (log 39 Q10), and a
// Series edit never touches the rows, so a poster stays on its number.

/** Each season the read answers, as `[number, posterPath]`. */
function posters(storage: LibraryStorage, id: string) {
  return (storage.getSeriesDetail(id)?.seasons ?? []).map((season) => [
    season.number,
    season.posterPath,
  ]);
}

/** The edit the form sends with nothing changed; a test overrides episodes. */
function unchangedEdit(storage: LibraryStorage, seriesId: string) {
  const detail = storage.getSeriesDetail(seriesId);
  if (detail === null) throw new Error(`No series ${seriesId}`);
  const { series } = detail;
  return {
    title: series.title,
    year: series.year,
    endYear: series.endYear,
    synopsis: series.synopsis,
    creator: series.creator,
    cast: series.cast,
    rating: series.rating,
    genres: series.genres.map((genre) => genre.name),
    posterPath: series.posterPath,
    backdropPath: series.backdropPath,
    episodes: storage.listEpisodes(seriesId).map((episode) => ({
      id: episode.id,
      season: episode.season,
      number: episode.number,
      title: episode.title,
      videoPath: episode.videoPath,
      subtitles: episode.subtitles.map(({ path, language }) => ({
        path,
        language,
      })),
    })),
  };
}

describe('series read: getSeriesDetail — the Season poster', () => {
  it('answers a null posterPath for every season with no poster stored', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);

    expect(posters(storage, id)).toEqual([
      [1, null],
      [2, null],
    ]);
  });

  it('answers the Stored path for a season with one, and null beside it', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);

    storage.setSeasonPoster(id, 2, 'harbor-vine-2019/S02-poster.jpg');

    expect(posters(storage, id)).toEqual([
      [1, null],
      [2, 'harbor-vine-2019/S02-poster.jpg'],
    ]);
  });

  it('adds no season for a poster stored on a season with no episodes', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);

    storage.setSeasonPoster(id, 3, 'harbor-vine-2019/S03-poster.jpg');

    expect(posters(storage, id)).toEqual([
      [1, null],
      [2, null],
    ]);
  });

  it('keeps each poster on its number when an edit renumbers an episode into another season', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    storage.setSeasonPoster(id, 1, 'harbor-vine-2019/S01-poster.jpg');
    storage.setSeasonPoster(id, 3, 'harbor-vine-2019/S03-poster.jpg');
    const edit = unchangedEdit(storage, id);

    storage.updateSeries(id, {
      ...edit,
      episodes: edit.episodes.map((episode) =>
        episode.season === 1 && episode.number === 2
          ? { ...episode, season: 3, number: 1 }
          : episode
      ),
    });

    expect(posters(storage, id)).toEqual([
      [1, 'harbor-vine-2019/S01-poster.jpg'],
      [2, null],
      [3, 'harbor-vine-2019/S03-poster.jpg'],
    ]);
  });

  it('keeps a season’s poster through an edit that removes every episode of it', () => {
    const storage = freshStorage();
    const id = seedHarbor(storage);
    storage.setSeasonPoster(id, 1, 'harbor-vine-2019/S01-poster.jpg');
    const edit = unchangedEdit(storage, id);

    storage.updateSeries(id, {
      ...edit,
      episodes: edit.episodes.filter((episode) => episode.season !== 1),
    });
    expect(posters(storage, id)).toEqual([[2, null]]);

    const after = unchangedEdit(storage, id);
    storage.updateSeries(id, {
      ...after,
      episodes: [
        ...after.episodes,
        {
          season: 1,
          number: 1,
          title: null,
          videoPath: 'harbor-vine-2019/season-01/e1-again.mp4',
          subtitles: [],
        },
      ],
    });
    expect(posters(storage, id)).toEqual([
      [1, 'harbor-vine-2019/S01-poster.jpg'],
      [2, null],
    ]);
  });
});

describe('series read: getEpisodeRead', () => {
  it('answers an episode with no title as a null title', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S01E01)?.episode.title).toBeNull();
  });

  it('answers the next episode in the season as its id, numbers and title', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S01E01)?.next).toEqual({
      id: ids.S01E02,
      season: 1,
      number: 2,
      title: 'Low Tide',
      stillPath: null,
    });
  });

  it('answers the next episode’s still, the Up next card’s thumbnail', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    storage.enrichEpisode(ids.S01E02, {
      stillPath: 'harbor-vine-2019/season-01/S01E02-still.jpg',
    });

    expect(storage.getEpisodeRead(ids.S01E01)?.next?.stillPath).toBe(
      'harbor-vine-2019/season-01/S01E02-still.jpg'
    );
  });

  it('answers the first episode of the next season after a season’s last', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S01E02)?.next).toEqual({
      id: ids.S02E01,
      season: 2,
      number: 1,
      title: 'The Return',
      stillPath: null,
    });
  });

  it('answers the next episode the library holds, across a gap in the numbers', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S02E01)?.next?.id).toBe(ids.S02E04);
  });

  it('answers the next episode whether or not the family has watched it', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    storage.setEpisodeWatched(ids.S01E02, true);

    expect(storage.getEpisodeRead(ids.S01E01)?.next?.id).toBe(ids.S01E02);
  });

  it('answers a null next after the show’s last episode', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S02E04)?.next).toBeNull();
  });

  it('answers a null next title for a next episode with no title', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Lighthouse Keepers' });
    const first = storage.addEpisode(series.id, {
      season: 1,
      number: 1,
      videoPath: 'lighthouse/e1.mp4',
    });
    const second = storage.addEpisode(series.id, {
      season: 1,
      number: 2,
      videoPath: 'lighthouse/e2.mp4',
    });

    expect(storage.getEpisodeRead(first.id)?.next).toEqual({
      id: second.id,
      season: 1,
      number: 2,
      title: null,
      stillPath: null,
    });
  });

  it('answers the next episode within its own series, never another show’s', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    const other = storage.addSeries({ title: 'Aardvark Street' });
    storage.addEpisode(other.id, {
      season: 3,
      number: 1,
      videoPath: 'aardvark/s3e1.mp4',
    });

    expect(storage.getEpisodeRead(ids.S02E04)?.next).toBeNull();
  });

  it('answers the previous episode in the season as its id, numbers, title and still', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    storage.enrichEpisode(ids.S01E01, {
      stillPath: 'harbor-vine-2019/season-01/S01E01-still.jpg',
    });

    expect(storage.getEpisodeRead(ids.S01E02)?.previous).toEqual({
      id: ids.S01E01,
      season: 1,
      number: 1,
      title: null,
      stillPath: 'harbor-vine-2019/season-01/S01E01-still.jpg',
    });
  });

  it('answers the last episode of the season before a season’s first', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S02E01)?.previous).toEqual({
      id: ids.S01E02,
      season: 1,
      number: 2,
      title: 'Low Tide',
      stillPath: null,
    });
  });

  it('answers the previous episode the library holds, across a gap in the numbers', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);

    expect(storage.getEpisodeRead(ids.S02E04)?.previous?.id).toBe(ids.S02E01);
  });

  it('answers the previous episode whether or not the family has watched it', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    storage.setEpisodeWatched(ids.S01E01, true);

    expect(storage.getEpisodeRead(ids.S01E02)?.previous?.id).toBe(ids.S01E01);
  });

  it('answers a null previous at the show’s first episode, another show’s beside it', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    const other = storage.addSeries({ title: 'Aardvark Street' });
    storage.addEpisode(other.id, {
      season: 0,
      number: 1,
      videoPath: 'aardvark/s0e1.mp4',
    });

    expect(storage.getEpisodeRead(ids.S01E01)?.previous).toBeNull();
  });

  it('walks the show both ways as exact inverses, from Season 0 to its last', () => {
    const storage = freshStorage();
    const ids = seedWithGap(storage);
    const seriesId = storage.getEpisodeRead(ids.S01E01)?.series.id ?? '';
    for (const number of [2, 1]) {
      ids[`S00E0${number}`] = storage.addEpisode(seriesId, {
        season: 0,
        number,
        videoPath: `harbor-vine-2019/season-00/e${number}.mp4`,
      }).id;
    }
    const walk = ['S00E01', 'S00E02', 'S01E01', 'S01E02', 'S02E01', 'S02E04'];

    expect(
      walk.map((code) => {
        const read = storage.getEpisodeRead(ids[code]);
        return [tag(read?.previous ?? null), code, tag(read?.next ?? null)];
      })
    ).toEqual(
      walk.map((code, at) => [walk[at - 1] ?? null, code, walk[at + 1] ?? null])
    );
  });

  it('answers null for an id it does not hold, a movie’s among them', () => {
    const storage = freshStorage();
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.getEpisodeRead('no-such-episode')).toBeNull();
    expect(storage.getEpisodeRead(movie.id)).toBeNull();
  });
});
