// @vitest-environment node
//
// 89, Playlists, Phases 3 to 5 (issues #840, #841 and #842): what the playlist
// reads answer. Both add up the known runtimes and answer the first four
// titles' art; the detail says what each row draws. A series and a season
// follow the library's episodes, and a season with none left is hidden, not
// lost. The detail answers the **Playlist queue**, worked out on every read.
// Moved whole out of `routes.playlists.test.ts` (issue #860), whose harness
// this carries.

import express from 'express';
import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { newMovie } from '../test-support/newMovie/newMovie';
import type { Playlist, PlaylistItemRef, QueueEntry } from '@/types';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';

const storages: LibraryStorage[] = [];
const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** A fresh library behind a listening API, composed the way `main.ts` does. */
function freshApi(): { storage: LibraryStorage; baseUrl: string } {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-playlists-'), 'media');
  mkdirSync(media);
  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), () => null);

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      createImporter({
        storage,
        media: mediaDomain,
        playback,
        librarySheet: idleLibrarySheet(),
        layoutFill: idleLayoutFill(),
        frameFill: idleFrameFill(),
      }),
      createEnrichment({
        storage,
        client: offlineTmdb(),
        media: mediaDomain,
        playback,
        layoutFill: createLayoutFill({
          storage,
          media: mediaDomain,
          librarySheet: idleLibrarySheet(),
        }),
      }),
      createLayoutFill({
        storage,
        media: mediaDomain,
        librarySheet: idleLibrarySheet(),
      }),
      idleFrameFill(),
      idleRelocate(),
      idleClipSweep(),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { storage, baseUrl: `http://127.0.0.1:${port}` };
}

/** A title's art, as a collage tile and a row's picture draw it. */
interface ArtRead {
  titleId: string;
  posterPath: string | null;
  backdropPath: string | null;
}

/** What a read answers of one playlist, as far as this phase draws it. */
interface PlaylistRead {
  playlist: Playlist;
  titleCount: number;
  runtimeMinutes: number | null;
  collage: ArtRead[];
}

/** The detail, as far as this phase draws it. */
interface PlaylistDetailRead extends PlaylistRead {
  items: Array<{
    key: string;
    ref: PlaylistItemRef;
    title: string;
    year: number | null;
    seasonCount: number | null;
    episodeCount: number | null;
    runtimeMinutes: number | null;
    art: ArtRead;
  }>;
  queue: QueueEntry[];
}

async function listPlaylists(baseUrl: string): Promise<PlaylistRead[]> {
  const response = await fetch(`${baseUrl}/api/playlists`);
  expect(response.status).toBe(200);
  return (await response.json()) as PlaylistRead[];
}

const readPlaylist = (baseUrl: string, id: string) =>
  fetch(`${baseUrl}/api/playlists/${id}`);

const postPlaylist = (baseUrl: string, body: unknown) =>
  fetch(`${baseUrl}/api/playlists`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Makes a playlist that must be accepted, and answers it. */
async function make(
  baseUrl: string,
  name: string,
  items: PlaylistItemRef[] = []
): Promise<Playlist> {
  const response = await postPlaylist(baseUrl, { name, items });
  expect(response.status).toBe(201);
  return (await response.json()) as Playlist;
}

/** The detail of a playlist that must be there. */
async function readDetail(
  baseUrl: string,
  id: string
): Promise<PlaylistDetailRead> {
  const response = await readPlaylist(baseUrl, id);
  expect(response.status).toBe(200);
  return (await response.json()) as PlaylistDetailRead;
}

const putItems = (baseUrl: string, id: string, body: unknown) =>
  fetch(`${baseUrl}/api/playlists/${id}/items`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Three films, as items in the order added: _Heat_, _Ronin_, _Amelie_. */
function seedFilms(storage: LibraryStorage): PlaylistItemRef[] {
  return ['Heat', 'Ronin', 'Amelie'].map((title) => ({
    kind: 'movie',
    movieId: storage.addMovie(newMovie({ title })).id,
  }));
}

const titles = ({ items }: PlaylistDetailRead) =>
  items.map(({ title }) => title);

/**
 * _Harbor & Vine_: two seasons and a special. Season 1 runs 40 and 45 minutes,
 * season 2 runs 50 and an unknown, the special 20. Only season 2 has a poster
 * of its own.
 */
function seedHarbor(storage: LibraryStorage): string {
  const { id } = storage.addSeries({
    title: 'Harbor & Vine',
    year: 2019,
    posterPath: 'harbor/poster.jpg',
    backdropPath: 'harbor/backdrop.jpg',
  });
  const episodes: Array<[number, number, number | undefined]> = [
    [1, 1, 40],
    [1, 2, 45],
    [2, 1, 50],
    [2, 2, undefined],
    [0, 1, 20],
  ];
  for (const [season, number, runtimeMinutes] of episodes) {
    storage.addEpisode(id, {
      season,
      number,
      videoPath: `harbor/season-0${season}/e${number}.mp4`,
      runtimeMinutes,
    });
  }
  storage.setSeasonPoster(id, 2, 'harbor/s02-poster.jpg');
  return id;
}

/** _Heat_, of 170 minutes, with its art. */
function seedHeat(storage: LibraryStorage): string {
  return storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      runtimeMinutes: 170,
      posterPath: 'heat/poster.jpg',
      backdropPath: 'heat/backdrop.jpg',
    })
  ).id;
}

describe('the playlist reads: how long it is', () => {
  /** The length both reads answer of a playlist of these items. */
  async function lengthOf(
    api: ReturnType<typeof freshApi>,
    items: PlaylistItemRef[]
  ): Promise<number | null> {
    const { id } = await make(api.baseUrl, 'Friday', items);
    const detail = await readDetail(api.baseUrl, id);
    const [summary] = await listPlaylists(api.baseUrl);
    expect(summary.runtimeMinutes).toBe(detail.runtimeMinutes);
    return detail.runtimeMinutes;
  }

  it('adds up a film, a whole series with its specials, and a season', async () => {
    const api = freshApi();
    const seriesId = seedHarbor(api.storage);
    const movieId = seedHeat(api.storage);

    expect(
      await lengthOf(api, [
        { kind: 'movie', movieId },
        { kind: 'series', seriesId },
        { kind: 'season', seriesId, season: 1 },
      ])
    ).toBe(170 + 155 + 85);
  });

  it('leaves an unknown runtime out of the sum', async () => {
    const api = freshApi();
    const movieId = seedHeat(api.storage);
    const [unknown] = seedFilms(api.storage);

    expect(await lengthOf(api, [unknown, { kind: 'movie', movieId }])).toBe(
      170
    );
  });

  it('answers null when none is known, and when it is empty', async () => {
    const api = freshApi();

    expect(await lengthOf(api, seedFilms(api.storage))).toBeNull();
    const { id } = await make(api.baseUrl, 'Empty');
    expect((await readDetail(api.baseUrl, id)).runtimeMinutes).toBeNull();
  });
});

describe('the playlist reads: the collage', () => {
  it('answers the first four titles’ art, in the playlist’s order', async () => {
    const { storage, baseUrl } = freshApi();
    const films = seedFilms(storage);
    const movieId = seedHeat(storage);
    const { id } = await make(baseUrl, 'Friday', [
      films[2],
      { kind: 'movie', movieId },
      films[0],
      films[1],
      { kind: 'series', seriesId: seedHarbor(storage) },
    ]);

    const { collage } = await readDetail(baseUrl, id);

    const bare = (film: PlaylistItemRef) => ({
      titleId: (film as { movieId: string }).movieId,
      posterPath: null,
      backdropPath: null,
    });
    expect(collage).toEqual([
      bare(films[2]),
      {
        titleId: movieId,
        posterPath: 'heat/poster.jpg',
        backdropPath: 'heat/backdrop.jpg',
      },
      bare(films[0]),
      bare(films[1]),
    ]);
    expect((await listPlaylists(baseUrl))[0].collage).toEqual(collage);
  });

  it('answers a season’s own poster, or its series’ when it has none', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'season', seriesId, season: 2 },
      { kind: 'season', seriesId, season: 1 },
      { kind: 'series', seriesId },
    ]);

    const { collage } = await readDetail(baseUrl, id);

    const art = (posterPath: string) => ({
      titleId: seriesId,
      posterPath,
      backdropPath: 'harbor/backdrop.jpg',
    });
    expect(collage).toEqual([
      art('harbor/s02-poster.jpg'),
      art('harbor/poster.jpg'),
      art('harbor/poster.jpg'),
    ]);
  });

  it('answers none for an empty playlist', async () => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');

    expect((await readDetail(baseUrl, id)).collage).toEqual([]);
  });
});

describe('GET /api/playlists/:id: what each row draws', () => {
  it('answers a movie’s year, length and art', async () => {
    const { storage, baseUrl } = freshApi();
    const movieId = seedHeat(storage);
    const { id } = await make(baseUrl, 'Friday', [{ kind: 'movie', movieId }]);

    expect((await readDetail(baseUrl, id)).items).toEqual([
      {
        key: `movie:${movieId}`,
        ref: { kind: 'movie', movieId },
        title: 'Heat',
        year: 1995,
        seasonCount: null,
        episodeCount: null,
        runtimeMinutes: 170,
        art: {
          titleId: movieId,
          posterPath: 'heat/poster.jpg',
          backdropPath: 'heat/backdrop.jpg',
        },
      },
    ]);
  });

  it('answers null for what isn’t known of a movie', async () => {
    const { storage, baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday', seedFilms(storage));

    const [heat] = (await readDetail(baseUrl, id)).items;

    expect(heat).toMatchObject({ year: null, runtimeMinutes: null });
  });

  it('counts a series’ seasons and episodes, and a season’s own episodes', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = storage.addSeries({ title: 'Tidewater' }).id;
    const other = seedHarbor(storage);
    for (const [season, number] of [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
    ]) {
      storage.addEpisode(seriesId, {
        season,
        number,
        videoPath: `tidewater/season-0${season}/e${number}.mp4`,
        runtimeMinutes: 30,
      });
    }
    const refs: PlaylistItemRef[] = [
      { kind: 'series', seriesId },
      { kind: 'season', seriesId, season: 1 },
      { kind: 'season', seriesId: other, season: 2 },
    ];
    const { id } = await make(baseUrl, 'Friday', refs);

    const { items } = await readDetail(baseUrl, id);

    expect(items.map(({ ref }) => ref)).toEqual(refs);
    expect(
      items.map(({ seasonCount, episodeCount, runtimeMinutes }) => [
        seasonCount,
        episodeCount,
        runtimeMinutes,
      ])
    ).toEqual([
      [2, 4, 120],
      [null, 3, 90],
      [null, 2, 50],
    ]);
  });
});

/** Removes every episode of one season, as the **Series edit job** may. */
function emptySeason(
  storage: LibraryStorage,
  seriesId: string,
  season: number
) {
  const held = storage
    .getSeriesDetail(seriesId)
    ?.seasons.find(({ number }) => number === season);
  if (held === undefined) throw new Error(`no season ${season}`);
  storage.removeEpisodes(
    seriesId,
    held.episodes.map(({ id }) => id)
  );
}

describe('the playlist reads: a show’s items follow the library', () => {
  it('counts a new episode in its series, its season and the total', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'series', seriesId },
      { kind: 'season', seriesId, season: 1 },
    ]);
    const before = await readDetail(baseUrl, id);

    storage.addEpisode(seriesId, {
      season: 1,
      number: 3,
      videoPath: 'harbor/season-01/e3.mp4',
      runtimeMinutes: 30,
    });

    const after = await readDetail(baseUrl, id);
    const drawn = ({ items }: PlaylistDetailRead) =>
      items.map(({ episodeCount, runtimeMinutes }) => [
        episodeCount,
        runtimeMinutes,
      ]);
    expect(drawn(before)).toEqual([
      [5, 155],
      [2, 85],
    ]);
    expect(drawn(after)).toEqual([
      [6, 185],
      [3, 115],
    ]);
    expect(after.runtimeMinutes).toBe(185 + 115);
    expect((await listPlaylists(baseUrl))[0].runtimeMinutes).toBe(185 + 115);
    expect(after.playlist.items).toEqual(before.playlist.items);
  });

  it('keeps the row of a series with no episodes left', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'series', seriesId },
    ]);

    for (const season of [0, 1, 2]) emptySeason(storage, seriesId, season);

    const read = await readDetail(baseUrl, id);
    expect(read.titleCount).toBe(1);
    expect(read.items).toMatchObject([
      { title: 'Harbor & Vine', episodeCount: 0, runtimeMinutes: null },
    ]);
  });

  it('drops a deleted series and its seasons, an empty one with them', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const [heat] = seedFilms(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'season', seriesId, season: 2 },
      heat,
      { kind: 'series', seriesId },
      { kind: 'season', seriesId, season: 1 },
    ]);
    emptySeason(storage, seriesId, 2);

    storage.deleteSeries(seriesId);

    const read = await readDetail(baseUrl, id);
    expect(titles(read)).toEqual(['Heat']);
    expect(read.playlist.items).toEqual([heat]);
  });
});

describe('a season with no episodes left', () => {
  /** _Friday_: season 2, emptied, before a film and season 1. */
  async function withEmptySeason() {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const [heat, ronin] = seedFilms(storage);
    const second: PlaylistItemRef = { kind: 'season', seriesId, season: 2 };
    const first: PlaylistItemRef = { kind: 'season', seriesId, season: 1 };
    const { id } = await make(baseUrl, 'Friday', [second, heat, first]);
    emptySeason(storage, seriesId, 2);
    return { storage, baseUrl, id, seriesId, second, first, heat, ronin };
  }

  const refs = ({ items }: PlaylistDetailRead) => items.map(({ ref }) => ref);

  it('is not listed, counted or drawn in the collage by either read', async () => {
    const { baseUrl, id, seriesId, first, heat } = await withEmptySeason();

    const read = await readDetail(baseUrl, id);
    const [summary] = await listPlaylists(baseUrl);

    expect(refs(read)).toEqual([heat, first]);
    for (const { titleCount, runtimeMinutes, collage } of [read, summary]) {
      expect(titleCount).toBe(2);
      expect(runtimeMinutes).toBe(85);
      expect(collage.map(({ titleId }) => titleId)).toEqual([
        (heat as { movieId: string }).movieId,
        seriesId,
      ]);
    }
  });

  it('stays in the list as stored, which an edit is made from', async () => {
    const { baseUrl, id, second, first, heat } = await withEmptySeason();
    const stored = [second, heat, first];

    expect((await readDetail(baseUrl, id)).playlist.items).toEqual(stored);
    expect((await listPlaylists(baseUrl))[0].playlist.items).toEqual(stored);
  });

  it('is kept by an edit of the other titles, and still hidden', async () => {
    const { baseUrl, id, second, first, heat, ronin } = await withEmptySeason();
    const edited = [second, first, ronin, heat];

    const response = await putItems(baseUrl, id, { items: edited });

    expect(response.status).toBe(200);
    const { before, detail } = (await response.json()) as {
      before: Playlist;
      detail: PlaylistDetailRead;
    };
    expect(before.items).toEqual([second, heat, first]);
    expect(detail.playlist.items).toEqual(edited);
    expect(refs(detail)).toEqual([first, ronin, heat]);
    expect(detail.titleCount).toBe(3);
  });

  it('is back in its place when an episode is', async () => {
    const { storage, baseUrl, id, seriesId, second, first, heat } =
      await withEmptySeason();
    expect(refs(await readDetail(baseUrl, id))).toEqual([heat, first]);

    storage.addEpisode(seriesId, {
      season: 2,
      number: 1,
      videoPath: 'harbor/season-02/e1.mp4',
      runtimeMinutes: 50,
    });

    const read = await readDetail(baseUrl, id);
    expect(refs(read)).toEqual([second, heat, first]);
    expect(read.titleCount).toBe(3);
    expect(read.runtimeMinutes).toBe(50 + 85);
  });
});

describe('GET /api/playlists/:id: its queue', () => {
  /** Each entry as its item and the code of its episode, a movie's `null`. */
  const order = ({ queue }: PlaylistDetailRead) =>
    queue.map(({ itemKey, episode }) => [
      itemKey,
      episode && [episode.season, episode.number],
    ]);

  it('plays a series through, specials last, then a film, then a season of it again', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const movieId = seedHeat(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'series', seriesId },
      { kind: 'movie', movieId },
      { kind: 'season', seriesId, season: 1 },
    ]);

    expect(order(await readDetail(baseUrl, id))).toEqual([
      [`series:${seriesId}`, [1, 1]],
      [`series:${seriesId}`, [1, 2]],
      [`series:${seriesId}`, [2, 1]],
      [`series:${seriesId}`, [2, 2]],
      [`series:${seriesId}`, [0, 1]],
      [`movie:${movieId}`, null],
      [`season:${seriesId}:1`, [1, 1]],
      [`season:${seriesId}:1`, [1, 2]],
    ]);
  });

  it('answers a film’s entry with its place, length and art', async () => {
    const { storage, baseUrl } = freshApi();
    const movieId = seedHeat(storage);
    storage.setResumePosition(movieId, 1800);
    const { id } = await make(baseUrl, 'Friday', [{ kind: 'movie', movieId }]);

    expect((await readDetail(baseUrl, id)).queue).toEqual([
      {
        itemKey: `movie:${movieId}`,
        playable: { kind: 'movie', id: movieId },
        title: 'Heat',
        episode: null,
        resumePositionSeconds: 1800,
        runtimeMinutes: 170,
        art: {
          titleId: movieId,
          posterPath: 'heat/poster.jpg',
          backdropPath: 'heat/backdrop.jpg',
        },
      },
    ]);
  });

  it('answers an episode’s entry with its own place and length, under its series’ title', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const episode = storage.addEpisode(seriesId, {
      season: 3,
      number: 1,
      title: 'The Auction',
      videoPath: 'harbor/season-03/e1.mp4',
      runtimeMinutes: 44,
    });
    storage.setEpisodeResumePosition(episode.id, 660);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'season', seriesId, season: 3 },
    ]);

    expect((await readDetail(baseUrl, id)).queue).toEqual([
      {
        itemKey: `season:${seriesId}:3`,
        playable: { kind: 'episode', id: episode.id },
        title: 'Harbor & Vine',
        episode: {
          id: episode.id,
          season: 3,
          number: 1,
          title: 'The Auction',
          stillPath: null,
        },
        resumePositionSeconds: 660,
        runtimeMinutes: 44,
        art: {
          titleId: seriesId,
          posterPath: 'harbor/poster.jpg',
          backdropPath: 'harbor/backdrop.jpg',
        },
      },
    ]);
  });

  it('is empty for an empty playlist, and for a series with no episodes', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = storage.addSeries({ title: 'Tidewater' }).id;
    const empty = await make(baseUrl, 'Friday');
    const bare = await make(baseUrl, 'Sunday', [{ kind: 'series', seriesId }]);

    expect((await readDetail(baseUrl, empty.id)).queue).toEqual([]);
    expect((await readDetail(baseUrl, bare.id)).queue).toEqual([]);
  });

  it('gives a season with no episodes left nothing, and an episode added since its place', async () => {
    const { storage, baseUrl } = freshApi();
    const seriesId = seedHarbor(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'season', seriesId, season: 2 },
      { kind: 'season', seriesId, season: 1 },
    ]);
    emptySeason(storage, seriesId, 2);
    storage.addEpisode(seriesId, {
      season: 1,
      number: 3,
      videoPath: 'harbor/season-01/e3.mp4',
    });

    expect(order(await readDetail(baseUrl, id))).toEqual([
      [`season:${seriesId}:1`, [1, 1]],
      [`season:${seriesId}:1`, [1, 2]],
      [`season:${seriesId}:1`, [1, 3]],
    ]);
  });

  it('is in the detail a write of the items answers', async () => {
    const { storage, baseUrl } = freshApi();
    const movieId = seedHeat(storage);
    const { id } = await make(baseUrl, 'Friday');

    const response = await putItems(baseUrl, id, {
      items: [{ kind: 'movie', movieId }],
    });

    const { detail } = (await response.json()) as {
      detail: PlaylistDetailRead;
    };
    expect(order(detail)).toEqual([[`movie:${movieId}`, null]]);
  });
});
