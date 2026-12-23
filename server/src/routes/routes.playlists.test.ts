// @vitest-environment node
//
// 89, Playlists, Phase 2 (issue #837): `GET /api/playlists`,
// `POST /api/playlists` and `GET /api/playlists/:id`. A name is trimmed, not
// blank and unique whatever the case; an item is a movie, a whole series or a
// season, once each; and a refusal writes nothing. Over a real listener and a
// real `:memory:` library, `routes.watchMarks`' harness. Phase 3 (issue #839):
// the detail lists its items by title, and `PUT /api/playlists/:id/items`
// writes the whole list or nothing. Issue #840: both reads add up the known
// runtimes and answer the first four titles' art, and the detail says what
// each row draws. Phase 4 (issue #841): a series and a season follow the
// library's episodes, and a season with none left is hidden, not lost. Phase 5
// (issue #842): the detail answers the **Playlist queue**, worked out on every
// read. Phase 6 (issue #844): `POST /api/playlists/:id/cursor` keeps the place,
// and stamps when it was last played. Phase 7 (issue #846):
// `POST /api/playlists/:id/loop` keeps the **Loop** switch. Phase 8 (issue
// #847): `PUT /api/playlists/:id` puts a whole playlist back, for an _Undo_.
// Phase 9 (issue #848): `POST /api/playlists/:id/name` renames one.
// Issue #849: `DELETE /api/playlists/:id` answers the playlist as it was, and
// `PUT /api/playlists/:id` makes a deleted one again.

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
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { newMovie } from '../test-support/newMovie/newMovie';
import type {
  Playlist,
  PlaylistCursor,
  PlaylistItemRef,
  QueueEntry,
} from '@/types';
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
      idleFrameFill()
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

const deletePlaylist = (baseUrl: string, id: string) =>
  fetch(`${baseUrl}/api/playlists/${id}`, { method: 'DELETE' });

/** Deletes a playlist that must be there, and answers it as it was. */
async function remove(baseUrl: string, id: string): Promise<Playlist> {
  const response = await deletePlaylist(baseUrl, id);
  expect(response.status).toBe(200);
  return ((await response.json()) as { before: Playlist }).before;
}

/** A refusal: its status, and a sentence saying why. */
async function expectRefusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  const { error } = (await response.json()) as { error?: unknown };
  expect(error).toEqual(expect.stringMatching(/\S/));
}

/** One film, and one show with an episode in each of two seasons. */
function seedTitles(storage: LibraryStorage) {
  const movieId = storage.addMovie(newMovie({ title: 'Heat' })).id;
  const seriesId = storage.addSeries({ title: 'Harbor & Vine' }).id;
  for (const season of [1, 2]) {
    storage.addEpisode(seriesId, {
      season,
      number: 1,
      videoPath: `harbor-vine/season-0${season}/e1.mp4`,
    });
  }
  const items: PlaylistItemRef[] = [
    { kind: 'season', seriesId, season: 2 },
    { kind: 'movie', movieId },
    { kind: 'series', seriesId },
  ];
  return { movieId, seriesId, items };
}

describe('GET /api/playlists', () => {
  it('answers an empty list when none is made', async () => {
    const { baseUrl } = freshApi();

    expect(await listPlaylists(baseUrl)).toEqual([]);
  });

  it('answers them in the order made, each with its name and count', async () => {
    const { storage, baseUrl } = freshApi();
    const { items } = seedTitles(storage);
    await make(baseUrl, 'Sunday');
    await make(baseUrl, 'Friday family night', items);
    await make(baseUrl, 'Christmas', items.slice(0, 1));

    const read = await listPlaylists(baseUrl);

    expect(
      read.map(({ playlist, titleCount }) => [playlist.name, titleCount])
    ).toEqual([
      ['Sunday', 0],
      ['Friday family night', 3],
      ['Christmas', 1],
    ]);
  });

  it('answers none after a Factory reset', async () => {
    const { storage, baseUrl } = freshApi();
    await make(baseUrl, 'Friday', seedTitles(storage).items);

    storage.reset();

    expect(await listPlaylists(baseUrl)).toEqual([]);
  });
});

describe('POST /api/playlists', () => {
  it('answers the playlist it made: empty, not looping, not started', async () => {
    const { baseUrl } = freshApi();

    const playlist = await make(baseUrl, 'Friday');

    expect(playlist).toEqual({
      id: expect.stringMatching(/\S/) as string,
      name: 'Friday',
      loop: false,
      items: [],
      cursor: null,
      lastPlayedAt: null,
      continueRemovedAt: null,
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/) as string,
    });
  });

  it('stores a movie, a series and one of its seasons, in the order given', async () => {
    const { storage, baseUrl } = freshApi();
    const { items } = seedTitles(storage);

    const made = await make(baseUrl, 'Friday', items);

    expect(made.items).toEqual(items);
    const [read] = await listPlaylists(baseUrl);
    expect(read.playlist).toEqual(made);
  });

  it('trims the name', async () => {
    const { baseUrl } = freshApi();

    expect((await make(baseUrl, '  Friday night \t')).name).toBe(
      'Friday night'
    );
  });

  it.each([
    ['no name', { items: [] }],
    ['a name that is not text', { name: 7, items: [] }],
    ['an empty name', { name: '', items: [] }],
    ['a blank name', { name: '  \t ', items: [] }],
    ['no items', { name: 'Friday' }],
    ['items that are not a list', { name: 'Friday', items: 'heat' }],
    ['an item that is not one', { name: 'Friday', items: ['heat'] }],
    [
      'an item of an unknown kind',
      { name: 'Friday', items: [{ kind: 'episode', episodeId: 'e1' }] },
    ],
    ['a movie with no id', { name: 'Friday', items: [{ kind: 'movie' }] }],
    ['a body that is a list', ['Friday']],
  ])('refuses %s with a 400 and writes nothing', async (_, body) => {
    const { baseUrl } = freshApi();

    await expectRefusal(await postPlaylist(baseUrl, body), 400);

    expect(await listPlaylists(baseUrl)).toEqual([]);
  });

  it.each([
    ['missing', undefined],
    ['text', '2'],
    ['a fraction', 1.5],
    ['negative', -1],
  ])(
    'refuses a season whose number is %s with a 400 and writes nothing',
    async (_, season) => {
      const { storage, baseUrl } = freshApi();
      const { seriesId } = seedTitles(storage);

      await expectRefusal(
        await postPlaylist(baseUrl, {
          name: 'Friday',
          items: [{ kind: 'season', seriesId, season }],
        }),
        400
      );

      expect(await listPlaylists(baseUrl)).toEqual([]);
    }
  );

  it.each([0, 1, 2])(
    'refuses item %i named twice with a 400 and writes nothing',
    async (index) => {
      const { storage, baseUrl } = freshApi();
      const { items } = seedTitles(storage);

      await expectRefusal(
        await postPlaylist(baseUrl, {
          name: 'Friday',
          items: [...items, items[index]],
        }),
        400
      );

      expect(await listPlaylists(baseUrl)).toEqual([]);
    }
  );

  it.each<[string, PlaylistItemRef]>([
    ['movie', { kind: 'movie', movieId: 'gone' }],
    ['series', { kind: 'series', seriesId: 'gone' }],
    ['season’s series', { kind: 'season', seriesId: 'gone', season: 1 }],
  ])(
    'answers 404 for an unknown %s after known titles, and writes nothing',
    async (_, unknown) => {
      const { storage, baseUrl } = freshApi();
      const { items } = seedTitles(storage);

      await expectRefusal(
        await postPlaylist(baseUrl, {
          name: 'Friday',
          items: [...items, unknown],
        }),
        404
      );

      expect(await listPlaylists(baseUrl)).toEqual([]);
    }
  );

  it('answers 404 for a movie’s id given as a series', async () => {
    const { storage, baseUrl } = freshApi();
    const { movieId } = seedTitles(storage);

    await expectRefusal(
      await postPlaylist(baseUrl, {
        name: 'Friday',
        items: [{ kind: 'series', seriesId: movieId }],
      }),
      404
    );
  });

  it.each([
    ['the same name', 'Friday', 'Friday'],
    ['another case', 'Friday', 'fRIDAY'],
    ['another case beyond ASCII', 'Été', 'éTÉ'],
    ['spaces around it', 'Friday', '  Friday '],
  ])(
    'answers 409 for a name in use: %s, and writes nothing',
    async (_, held, asked) => {
      const { baseUrl } = freshApi();
      await make(baseUrl, held);

      await expectRefusal(
        await postPlaylist(baseUrl, { name: asked, items: [] }),
        409
      );

      expect(
        (await listPlaylists(baseUrl)).map(({ playlist }) => playlist.name)
      ).toEqual([held]);
    }
  );
});

describe('GET /api/playlists/:id', () => {
  it('answers the playlist named, with its count', async () => {
    const { storage, baseUrl } = freshApi();
    await make(baseUrl, 'Sunday');
    const friday = await make(baseUrl, 'Friday', seedTitles(storage).items);

    const response = await readPlaylist(baseUrl, friday.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      playlist: friday,
      titleCount: 3,
    });
  });

  it('no longer holds a title deleted from the library', async () => {
    const { storage, baseUrl } = freshApi();
    const { movieId, seriesId, items } = seedTitles(storage);
    const { id } = await make(baseUrl, 'Friday', items);

    storage.deleteSeries(seriesId);

    expect(await (await readPlaylist(baseUrl, id)).json()).toMatchObject({
      playlist: { items: [{ kind: 'movie', movieId }] },
      titleCount: 1,
    });
  });

  it('answers 404 for a playlist that isn’t there', async () => {
    const { baseUrl } = freshApi();

    await expectRefusal(await readPlaylist(baseUrl, 'gone'), 404);
  });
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

describe('GET /api/playlists/:id: its items', () => {
  it('lists them by key and title, in the playlist’s order', async () => {
    const { storage, baseUrl } = freshApi();
    const [heat, ronin] = seedFilms(storage);
    const seriesId = storage.addSeries({ title: 'Harbor & Vine' }).id;
    const { id } = await make(baseUrl, 'Friday', [
      ronin,
      { kind: 'series', seriesId },
      heat,
    ]);

    const { items } = await readDetail(baseUrl, id);

    expect(items.map(({ key, title }) => [key, title])).toEqual([
      [expect.stringMatching(/^movie:/), 'Ronin'],
      [`series:${seriesId}`, 'Harbor & Vine'],
      [expect.stringMatching(/^movie:/), 'Heat'],
    ]);
  });

  it('lists none for an empty playlist', async () => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');

    expect((await readDetail(baseUrl, id)).items).toEqual([]);
  });

  it('no longer lists a movie deleted from the library, in any playlist', async () => {
    const { storage, baseUrl } = freshApi();
    const [heat, ronin, amelie] = seedFilms(storage);
    const friday = await make(baseUrl, 'Friday', [amelie, heat, ronin]);
    const sunday = await make(baseUrl, 'Sunday', [heat]);

    storage.deleteMovie((heat as { movieId: string }).movieId);

    const read = await readDetail(baseUrl, friday.id);
    expect(titles(read)).toEqual(['Amelie', 'Ronin']);
    expect(read.titleCount).toBe(2);
    expect(titles(await readDetail(baseUrl, sunday.id))).toEqual([]);
  });
});

describe('PUT /api/playlists/:id/items', () => {
  it('writes the whole list, and answers it as it was and as it is', async () => {
    const { storage, baseUrl } = freshApi();
    const [heat, ronin, amelie] = seedFilms(storage);
    const made = await make(baseUrl, 'Friday', [heat, ronin]);

    const response = await putItems(baseUrl, made.id, {
      items: [amelie, ronin, heat],
    });

    expect(response.status).toBe(200);
    const { before, detail } = (await response.json()) as {
      before: Playlist;
      detail: PlaylistDetailRead;
    };
    expect(before).toEqual(made);
    expect(titles(detail)).toEqual(['Amelie', 'Ronin', 'Heat']);
    expect(detail.titleCount).toBe(3);
    expect(detail.playlist).toEqual({ ...made, items: [amelie, ronin, heat] });
    expect(await readDetail(baseUrl, made.id)).toEqual(detail);
  });

  it('empties a playlist, and leaves every other alone', async () => {
    const { storage, baseUrl } = freshApi();
    const films = seedFilms(storage);
    const friday = await make(baseUrl, 'Friday', films);
    const sunday = await make(baseUrl, 'Sunday', films);

    const response = await putItems(baseUrl, friday.id, { items: [] });

    expect(response.status).toBe(200);
    expect(
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist)
    ).toEqual([{ ...friday, items: [] }, sunday]);
  });

  it('takes a series and one of its seasons beside a movie', async () => {
    const { storage, baseUrl } = freshApi();
    const { items } = seedTitles(storage);
    const { id } = await make(baseUrl, 'Friday');

    const response = await putItems(baseUrl, id, { items });

    expect(response.status).toBe(200);
    expect((await readDetail(baseUrl, id)).playlist.items).toEqual(items);
  });

  /** _Friday_, holding _Heat_ and _Ronin_, which a refusal must leave be. */
  async function madeFriday() {
    const { storage, baseUrl } = freshApi();
    const [heat, ronin, amelie] = seedFilms(storage);
    const friday = await make(baseUrl, 'Friday', [heat, ronin]);
    const expectUntouched = async () =>
      expect((await readDetail(baseUrl, friday.id)).playlist).toEqual(friday);
    return { baseUrl, friday, heat, amelie, expectUntouched };
  }

  it.each([
    ['no items', {}],
    ['items that are not a list', { items: 'heat' }],
    ['an item that is not one', { items: ['heat'] }],
    ['an item of an unknown kind', { items: [{ kind: 'episode', id: 'e1' }] }],
    ['a movie with no id', { items: [{ kind: 'movie' }] }],
    ['a body that is a list', []],
  ])('refuses %s with a 400 and writes nothing', async (_, body) => {
    const { baseUrl, friday, expectUntouched } = await madeFriday();

    await expectRefusal(await putItems(baseUrl, friday.id, body), 400);

    await expectUntouched();
  });

  it('refuses an item named twice with a 400 and writes nothing', async () => {
    const { baseUrl, friday, heat, amelie, expectUntouched } =
      await madeFriday();

    await expectRefusal(
      await putItems(baseUrl, friday.id, { items: [amelie, heat, amelie] }),
      400
    );

    await expectUntouched();
  });

  it.each<[string, PlaylistItemRef]>([
    ['movie', { kind: 'movie', movieId: 'gone' }],
    ['series', { kind: 'series', seriesId: 'gone' }],
    ['season’s series', { kind: 'season', seriesId: 'gone', season: 1 }],
  ])(
    'answers 404 for an unknown %s after a known title, and writes nothing',
    async (_, unknown) => {
      const { baseUrl, friday, amelie, expectUntouched } = await madeFriday();

      await expectRefusal(
        await putItems(baseUrl, friday.id, { items: [amelie, unknown] }),
        404
      );

      await expectUntouched();
    }
  );

  it('answers 404 for a playlist that isn’t there', async () => {
    const { baseUrl, heat } = await madeFriday();

    await expectRefusal(
      await putItems(baseUrl, 'gone', { items: [heat] }),
      404
    );
  });
});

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

describe('POST /api/playlists/:id/cursor', () => {
  const postCursor = (baseUrl: string, id: string, body: unknown) =>
    fetch(`${baseUrl}/api/playlists/${id}/cursor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  /** Writes a cursor that must be accepted, and checks it is echoed. */
  async function putOn(
    baseUrl: string,
    id: string,
    value: PlaylistCursor | null
  ) {
    const response = await postCursor(baseUrl, id, { value });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value });
  }

  /** _Friday_, of _Heat_ and season 1 of _Harbor & Vine_, never played. */
  async function madeFriday() {
    const { storage, baseUrl } = freshApi();
    const movieId = seedHeat(storage);
    const seriesId = seedHarbor(storage);
    const { id } = await make(baseUrl, 'Friday', [
      { kind: 'movie', movieId },
      { kind: 'season', seriesId, season: 1 },
    ]);
    const stored = async () => (await readDetail(baseUrl, id)).playlist;
    const [heat, episode] = (await readDetail(baseUrl, id)).queue.map(
      ({ itemKey, playable }): PlaylistCursor => ({
        itemKey,
        episodeId: playable.kind === 'episode' ? playable.id : null,
      })
    );
    return { baseUrl, id, heat, episode, stored };
  }

  it('keeps a film, then an episode, then nothing, answering each', async () => {
    const { baseUrl, id, heat, episode, stored } = await madeFriday();

    for (const value of [heat, episode, null]) {
      await putOn(baseUrl, id, value);
      expect((await stored()).cursor).toEqual(value);
    }
  });

  it('stamps last played at on every write, a clearing one too', async () => {
    const { baseUrl, id, heat, stored } = await madeFriday();
    expect((await stored()).lastPlayedAt).toBeNull();

    let last = '';
    for (const value of [heat, null]) {
      // A stamp is to the millisecond, so the second is made in a later one.
      await new Promise((resolve) => setTimeout(resolve, 5));
      const before = new Date().toISOString();
      await putOn(baseUrl, id, value);
      const after = new Date().toISOString();

      const { lastPlayedAt } = await stored();
      expect(lastPlayedAt).toEqual(expect.any(String));
      expect(lastPlayedAt! >= before && lastPlayedAt! <= after).toBe(true);
      expect(lastPlayedAt! > last).toBe(true);
      last = lastPlayedAt!;
    }
  });

  it('leaves the rest of the playlist, and every other, alone', async () => {
    const { baseUrl, id, heat, stored } = await madeFriday();
    const sunday = await make(baseUrl, 'Sunday');
    const before = await stored();

    await putOn(baseUrl, id, heat);

    expect(await stored()).toEqual({
      ...before,
      cursor: heat,
      lastPlayedAt: expect.any(String) as string,
    });
    expect((await readDetail(baseUrl, sunday.id)).playlist).toEqual(sunday);
  });

  it.each([
    ['no value', {}],
    ['a body that is a list', []],
    ['a value that is text', { value: 'movie:heat' }],
    ['a value that is a list', { value: [] }],
    ['no item key', { value: { episodeId: null } }],
    ['an empty item key', { value: { itemKey: '', episodeId: null } }],
    [
      'an item key that is not text',
      { value: { itemKey: 7, episodeId: null } },
    ],
    ['no episode', { value: { itemKey: 'movie:heat' } }],
    [
      'an empty episode',
      { value: { itemKey: 'series:harbor', episodeId: '' } },
    ],
    [
      'an episode that is not text',
      { value: { itemKey: 'series:harbor', episodeId: 7 } },
    ],
  ])('refuses %s with a 400 and writes nothing', async (_, body) => {
    const { baseUrl, id, heat, stored } = await madeFriday();
    await putOn(baseUrl, id, heat);
    const before = await stored();

    await expectRefusal(await postCursor(baseUrl, id, body), 400);

    expect(await stored()).toEqual(before);
  });

  it('answers 404 for a playlist that isn’t there, and writes nothing', async () => {
    const { baseUrl, id, heat, stored } = await madeFriday();
    await putOn(baseUrl, id, heat);
    const before = await stored();

    await expectRefusal(
      await postCursor(baseUrl, 'gone', { value: null }),
      404
    );

    expect(await stored()).toEqual(before);
  });
});

describe('POST /api/playlists/:id/loop', () => {
  const postLoop = (baseUrl: string, id: string, body: unknown) =>
    fetch(`${baseUrl}/api/playlists/${id}/loop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  /** Turns Loop on or off, which must be accepted and echoed. */
  async function turn(baseUrl: string, id: string, value: boolean) {
    const response = await postLoop(baseUrl, id, { value });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value });
  }

  it('turns it on, then off, as both reads then say', async () => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');

    for (const value of [true, false]) {
      await turn(baseUrl, id, value);

      expect((await readDetail(baseUrl, id)).playlist.loop).toBe(value);
      const [listed] = await listPlaylists(baseUrl);
      expect(listed.playlist.loop).toBe(value);
    }
  });

  it('leaves the rest of the playlist, and every other, alone', async () => {
    const { storage, baseUrl } = freshApi();
    const { items } = seedTitles(storage);
    const friday = await make(baseUrl, 'Friday', items);
    const sunday = await make(baseUrl, 'Sunday');

    await turn(baseUrl, friday.id, true);

    expect((await readDetail(baseUrl, friday.id)).playlist).toEqual({
      ...friday,
      loop: true,
    });
    expect((await readDetail(baseUrl, sunday.id)).playlist).toEqual(sunday);
  });

  it.each([
    ['no value', {}],
    ['a body that is a list', []],
    ['a value that is text', { value: 'false' }],
    ['a value that is a number', { value: 0 }],
    ['a value that is null', { value: null }],
  ])('refuses %s with a 400 and writes nothing', async (_, body) => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');
    await turn(baseUrl, id, true);

    await expectRefusal(await postLoop(baseUrl, id, body), 400);

    expect((await readDetail(baseUrl, id)).playlist.loop).toBe(true);
  });

  it('answers 404 for a playlist that isn’t there, and writes nothing', async () => {
    const { baseUrl } = freshApi();
    const friday = await make(baseUrl, 'Friday');

    await expectRefusal(await postLoop(baseUrl, 'gone', { value: true }), 404);

    expect((await readDetail(baseUrl, friday.id)).playlist).toEqual(friday);
  });
});

describe('POST /api/playlists/:id/name', () => {
  const postValue = (baseUrl: string, path: string, body: unknown) =>
    fetch(`${baseUrl}/api/playlists/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  /**
   * _Friday_, looping and on _Heat_, and _Sunday_ beside it. `read` answers
   * both as they are stored.
   */
  async function fridayAndSunday() {
    const { storage, baseUrl } = freshApi();
    const { movieId, items } = seedTitles(storage);
    const { id } = await make(baseUrl, 'Friday', items);
    await make(baseUrl, 'Sunday');
    for (const [part, value] of [
      ['loop', true],
      ['cursor', { itemKey: `movie:${movieId}`, episodeId: null }],
    ] as const) {
      const response = await postValue(baseUrl, `${id}/${part}`, { value });
      expect(response.status).toBe(200);
    }
    const read = async () =>
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist);
    const [friday, sunday] = await read();
    return { baseUrl, id, read, friday, sunday };
  }

  it.each([
    ['another name', 'Film night', 'Film night'],
    ['a name with room round it, trimmed', '  Film night\t', 'Film night'],
    ['its own name in other capitals', 'FRIDAY', 'FRIDAY'],
    ['its own name again', 'Friday', 'Friday'],
  ])(
    'stores %s, answers it, and leaves the rest alone',
    async (_, value, name) => {
      const { baseUrl, id, read, friday, sunday } = await fridayAndSunday();

      const response = await postValue(baseUrl, `${id}/name`, { value });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ value: name });
      expect(await read()).toEqual([{ ...friday, name }, sunday]);
      expect((await readDetail(baseUrl, id)).playlist).toEqual({
        ...friday,
        name,
      });
    }
  );

  it.each(['Sunday', 'SUNDAY', ' sunday '])(
    'refuses “%s”, another’s name, with a 409 and writes nothing',
    async (value) => {
      const { baseUrl, id, read, friday, sunday } = await fridayAndSunday();

      await expectRefusal(
        await postValue(baseUrl, `${id}/name`, { value }),
        409
      );

      expect(await read()).toEqual([friday, sunday]);
    }
  );

  it.each([
    ['no value', {}],
    ['a body that is a list', []],
    ['a value that is a number', { value: 7 }],
    ['a value that is null', { value: null }],
    ['an empty name', { value: '' }],
    ['a blank name', { value: ' \t ' }],
  ])('refuses %s with a 400 and writes nothing', async (_, body) => {
    const { baseUrl, id, read, friday, sunday } = await fridayAndSunday();

    await expectRefusal(await postValue(baseUrl, `${id}/name`, body), 400);

    expect(await read()).toEqual([friday, sunday]);
  });

  it('answers 404 for a playlist that isn’t there, and writes nothing', async () => {
    const { baseUrl, read, friday, sunday } = await fridayAndSunday();

    await expectRefusal(
      await postValue(baseUrl, 'gone/name', { value: 'Film night' }),
      404
    );

    expect(await read()).toEqual([friday, sunday]);
  });
});

describe('PUT /api/playlists/:id', () => {
  const putBack = (baseUrl: string, id: string, body: unknown) =>
    fetch(`${baseUrl}/api/playlists/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  const post = async (url: string, value: unknown) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    });
    expect(response.status).toBe(200);
  };

  /** Puts a playlist back, which must be accepted, and answers it. */
  async function restore(baseUrl: string, whole: Playlist): Promise<Playlist> {
    const response = await putBack(baseUrl, whole.id, whole);
    expect(response.status).toBe(200);
    return (await response.json()) as Playlist;
  }

  /** Whether the playlist's cursor is in its queue. */
  const started = ({ playlist: { cursor }, queue }: PlaylistDetailRead) =>
    queue.some(
      ({ itemKey, playable }) =>
        itemKey === cursor?.itemKey &&
        (playable.kind === 'episode' ? playable.id : null) === cursor.episodeId
    );

  /**
   * _Friday_, looping: _Ronin_, season 1 of _Harbor & Vine_, _Heat_ and season
   * 2, on the second episode of season 1; beside it _Sunday_, of _Heat_.
   */
  async function startedFriday() {
    const { storage, baseUrl } = freshApi();
    const [heat, ronin, amelie] = seedFilms(storage);
    const seriesId = seedHarbor(storage);
    const first: PlaylistItemRef = { kind: 'season', seriesId, season: 1 };
    const second: PlaylistItemRef = { kind: 'season', seriesId, season: 2 };
    const { id } = await make(baseUrl, 'Friday', [ronin, first, heat, second]);
    const sunday = await make(baseUrl, 'Sunday', [heat]);
    const { queue } = await readDetail(baseUrl, id);
    const { itemKey, playable } = queue[2];
    await post(`${baseUrl}/api/playlists/${id}/loop`, true);
    await post(`${baseUrl}/api/playlists/${id}/cursor`, {
      itemKey,
      episodeId: playable.id,
    });

    /** Writes the items, and answers the playlist as it was. */
    const edit = async (items: PlaylistItemRef[]): Promise<Playlist> => {
      const response = await putItems(baseUrl, id, { items });
      expect(response.status).toBe(200);
      return ((await response.json()) as { before: Playlist }).before;
    };
    const read = () => readDetail(baseUrl, id);
    const friday = await read();
    return {
      storage,
      baseUrl,
      id,
      seriesId,
      heat,
      ronin,
      amelie,
      first,
      second,
      sunday,
      friday,
      edit,
      read,
    };
  }

  it('puts back the order and the place, and starts it again', async () => {
    const { baseUrl, heat, ronin, second, friday, edit, read } =
      await startedFriday();
    expect(started(friday)).toBe(true);
    const before = await edit([second, heat, ronin]);
    expect(started(await read())).toBe(false);

    const answered = await restore(baseUrl, before);

    expect(answered).toEqual(friday.playlist);
    expect(await read()).toEqual(friday);
    expect(started(await read())).toBe(true);
  });

  it('has no cursor to keep once its title is out: adding that again does not start it', async () => {
    const { heat, ronin, first, second, friday, edit, read } =
      await startedFriday();

    await edit([ronin, heat, second]);

    const { playlist } = await read();
    expect(playlist.cursor).toBeNull();
    expect(playlist.lastPlayedAt).toBe(friday.playlist.lastPlayedAt);
    await edit([ronin, heat, second, first]);
    expect(started(await read())).toBe(false);
  });

  it('keeps the place on a season that is only hidden, through an edit', async () => {
    const { storage, seriesId, heat, first, second, friday, edit, read } =
      await startedFriday();
    emptySeason(storage, seriesId, 1);

    await edit([first, heat, second]);

    expect((await read()).playlist.cursor).toEqual(friday.playlist.cursor);
  });

  it('makes a deleted one again, with its id, order, Loop and place', async () => {
    const { baseUrl, id, friday, read } = await startedFriday();
    const before = await remove(baseUrl, id);
    expect((await readPlaylist(baseUrl, id)).status).toBe(404);

    const answered = await restore(baseUrl, before);

    expect(answered).toEqual(friday.playlist);
    expect(await read()).toEqual(friday);
    expect(started(await read())).toBe(true);
  });

  it('makes a deleted one again in its old spot', async () => {
    const { baseUrl } = freshApi();
    const ids: string[] = [];
    for (const name of ['Sunday', 'Friday', 'Christmas']) {
      ids.push((await make(baseUrl, name)).id);
      // So that no two are made in one millisecond.
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    await restore(baseUrl, await remove(baseUrl, ids[1]));

    expect(
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist.id)
    ).toEqual(ids);
  });

  it('makes a deleted one again without a title deleted meanwhile', async () => {
    const { storage, baseUrl, id, heat, ronin, first, second, read } =
      await startedFriday();
    const before = await remove(baseUrl, id);
    storage.deleteMovie((ronin as { movieId: string }).movieId);

    const answered = await restore(baseUrl, before);

    expect(answered.items).toEqual([first, heat, second]);
    expect((await read()).playlist).toEqual(answered);
  });

  it('refuses a deleted one whose name is taken since with a 409, and makes nothing', async () => {
    const { baseUrl, id, sunday } = await startedFriday();
    const before = await remove(baseUrl, id);
    const taker = await make(baseUrl, 'FRIDAY');

    await expectRefusal(await putBack(baseUrl, id, before), 409);

    expect(
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist.id)
    ).toEqual([sunday.id, taker.id]);
  });

  it('puts back Loop and when it was last played', async () => {
    const { baseUrl, id, friday, read } = await startedFriday();
    await post(`${baseUrl}/api/playlists/${id}/loop`, false);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await post(`${baseUrl}/api/playlists/${id}/cursor`, null);

    await restore(baseUrl, friday.playlist);

    expect((await read()).playlist).toEqual(friday.playlist);
  });

  it('leaves every other playlist alone', async () => {
    const { baseUrl, sunday, edit } = await startedFriday();

    await restore(baseUrl, await edit([]));

    expect((await readDetail(baseUrl, sunday.id)).playlist).toEqual(sunday);
  });

  it('leaves out a movie deleted meanwhile', async () => {
    const { storage, baseUrl, heat, ronin, first, second, edit, read } =
      await startedFriday();
    const before = await edit([heat]);
    storage.deleteMovie((ronin as { movieId: string }).movieId);

    const answered = await restore(baseUrl, before);

    expect(answered.items).toEqual([first, heat, second]);
    const after = await read();
    expect(after.playlist).toEqual(answered);
    expect(started(after)).toBe(true);
  });

  it('leaves out the seasons of a series deleted meanwhile, no longer started', async () => {
    const { storage, baseUrl, seriesId, heat, ronin, edit, read } =
      await startedFriday();
    const before = await edit([heat]);
    storage.deleteSeries(seriesId);

    const answered = await restore(baseUrl, before);

    expect(answered.items).toEqual([ronin, heat]);
    const after = await read();
    expect(after.playlist).toEqual(answered);
    expect(started(after)).toBe(false);
  });

  it('keeps a season with no episodes left, still hidden', async () => {
    const { storage, baseUrl, seriesId, heat, friday, second, edit, read } =
      await startedFriday();
    emptySeason(storage, seriesId, 2);
    const before = await edit([heat]);

    await restore(baseUrl, before);

    const after = await read();
    expect(after.playlist.items).toEqual(friday.playlist.items);
    expect(after.items.map(({ ref }) => ref)).not.toContainEqual(second);
  });

  it('refuses an id that isn’t its own with a 400 and writes nothing', async () => {
    const { baseUrl, id, sunday, friday, read } = await startedFriday();

    await expectRefusal(
      await putBack(baseUrl, id, { ...friday.playlist, id: sunday.id }),
      400
    );

    expect(await read()).toEqual(friday);
    expect((await readDetail(baseUrl, sunday.id)).playlist).toEqual(sunday);
  });

  it.each(['Sunday', 'SUNDAY', ' sunday '])(
    'refuses the name “%s”, taken since, with a 409 and writes nothing',
    async (name) => {
      const { baseUrl, id, heat, friday, read } = await startedFriday();

      await expectRefusal(
        await putBack(baseUrl, id, {
          ...friday.playlist,
          name,
          items: [heat],
          cursor: null,
        }),
        409
      );

      expect(await read()).toEqual(friday);
    }
  );

  it.each<[string, (whole: Playlist) => unknown]>([
    ['a body that is a list', () => []],
    ['no id', (whole) => ({ ...whole, id: undefined })],
    ['no name', (whole) => ({ ...whole, name: undefined })],
    ['a blank name', (whole) => ({ ...whole, name: ' \t ' })],
    ['a Loop that is text', (whole) => ({ ...whole, loop: 'true' })],
    ['no items', (whole) => ({ ...whole, items: undefined })],
    ['an item that is not one', (whole) => ({ ...whole, items: ['heat'] })],
    [
      'an item named twice',
      (whole) => ({ ...whole, items: [...whole.items, whole.items[0]] }),
    ],
    ['no cursor', (whole) => ({ ...whole, cursor: undefined })],
    ['a cursor that is text', (whole) => ({ ...whole, cursor: 'movie:m1' })],
    [
      'a last played at that is a number',
      (whole) => ({ ...whole, lastPlayedAt: 7 }),
    ],
    [
      'a removed from Continue at that is a number',
      (whole) => ({ ...whole, continueRemovedAt: 7 }),
    ],
    ['no created at', (whole) => ({ ...whole, createdAt: undefined })],
  ])('refuses %s with a 400 and writes nothing', async (_, spoil) => {
    const { baseUrl, id, friday, read } = await startedFriday();

    await expectRefusal(
      await putBack(baseUrl, id, spoil(friday.playlist)),
      400
    );

    expect(await read()).toEqual(friday);
  });
});

describe('DELETE /api/playlists/:id', () => {
  it('answers the playlist as it was, and both reads no longer hold it', async () => {
    const { storage, baseUrl } = freshApi();
    const { items } = seedTitles(storage);
    const friday = await make(baseUrl, 'Friday', items);
    const sunday = await make(baseUrl, 'Sunday', items);

    const response = await deletePlaylist(baseUrl, friday.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ before: friday });
    expect((await readPlaylist(baseUrl, friday.id)).status).toBe(404);
    expect(
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist)
    ).toEqual([sunday]);
  });

  it('leaves its titles in the library with their watch history', async () => {
    const { storage, baseUrl } = freshApi();
    const { movieId, seriesId, items } = seedTitles(storage);
    const { id } = await make(baseUrl, 'Friday', items);
    storage.markWatched(movieId);
    const [first, second] =
      storage.getSeriesDetail(seriesId)?.seasons.flatMap((s) => s.episodes) ??
      [];
    storage.setEpisodeWatched(first.id, true);
    storage.setEpisodeResumePosition(second.id, 300);
    const held = () => ({
      movie: storage.getMovie(movieId),
      series: storage.getSeriesDetail(seriesId),
    });
    const before = held();
    expect(before.movie?.watched).toBe(true);

    await remove(baseUrl, id);

    expect(held()).toEqual(before);
  });

  it('frees its name', async () => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');

    await remove(baseUrl, id);

    expect((await make(baseUrl, 'Friday')).id).not.toBe(id);
  });

  it('answers 404 for a playlist that isn’t there, one just deleted too, and deletes nothing', async () => {
    const { baseUrl } = freshApi();
    const { id } = await make(baseUrl, 'Friday');
    const sunday = await make(baseUrl, 'Sunday');

    await expectRefusal(await deletePlaylist(baseUrl, 'gone'), 404);
    expect(await listPlaylists(baseUrl)).toHaveLength(2);
    await remove(baseUrl, id);
    await expectRefusal(await deletePlaylist(baseUrl, id), 404);

    expect(
      (await listPlaylists(baseUrl)).map(({ playlist }) => playlist)
    ).toEqual([sunday]);
  });
});
