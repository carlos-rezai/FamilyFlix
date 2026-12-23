// @vitest-environment node
//
// 89, Playlists, Phase 2 (issue #837): `GET /api/playlists`,
// `POST /api/playlists` and `GET /api/playlists/:id`. A name is trimmed, not
// blank and unique whatever the case; an item is a movie, a whole series or a
// season, once each; and a refusal writes nothing. Over a real listener and a
// real `:memory:` library, `routes.watchMarks`' harness.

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
import type { Playlist, PlaylistItemRef } from '@/types';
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

/** What a read answers of one playlist, as far as this phase draws it. */
interface PlaylistRead {
  playlist: Playlist;
  titleCount: number;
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
