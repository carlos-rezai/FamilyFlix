// @vitest-environment node
//
// 87, Continue edit, Phases 2 and 4 (issues #816, #818):
// `POST /api/movies/:id/continue-removed` and its series twin, **Single-signal
// writes**: body `{ value: boolean }`, answer `{ value }`. `true` takes the
// title out of the Continue Watching row, `false` puts it back. 89, Playlists,
// Phase 12 (issue #853): the playlists' twin, on all four browse payloads,
// until the playlist is next played. Over a real listener and a real `:memory:`
// library, `routes.movieGrid`'s harness.

import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { newMovie } from '../test-support/newMovie/newMovie';
import type {
  HomePayload,
  PlaylistCursor,
  PlaylistDetail,
  SeriesHomePayload,
} from '@/types';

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

/** A fresh library behind a listening API. */
function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-continue-removed-'), 'media');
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
  return { baseUrl: `http://127.0.0.1:${port}`, storage };
}

function post(
  baseUrl: string,
  id: string,
  body: unknown,
  kind: 'movies' | 'series' | 'playlists' = 'movies'
): Promise<Response> {
  return fetch(`${baseUrl}/api/${kind}/${id}/continue-removed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function continueTitles(baseUrl: string): Promise<string[]> {
  const response = await fetch(`${baseUrl}/api/home`);
  const home = (await response.json()) as HomePayload;
  return home.continueWatching.map((movie) => movie.title);
}

describe('POST /api/movies/:id/continue-removed', () => {
  it('takes the film out of the row and puts it back, echoing each value', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);

    const removed = await post(baseUrl, id, { value: true });
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ value: true });
    expect(await continueTitles(baseUrl)).toEqual([]);

    const restored = await post(baseUrl, id, { value: false });
    expect(restored.status).toBe(200);
    expect(await restored.json()).toEqual({ value: false });
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);
  });

  it('accepts a film that is not In-progress', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie());

    const response = await post(baseUrl, id, { value: true });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value: true });
  });

  it.each([
    ['a string', { value: 'true' }],
    ['a number', { value: 1 }],
    ['null', { value: null }],
    ['nothing', {}],
  ])('answers 400 to %s, and removes nothing', async (_name, body) => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));

    const response = await post(baseUrl, id, body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);
  });

  it('answers a JSON 404 to an id the library does not hold', async () => {
    const { baseUrl } = freshApi();

    const response = await post(baseUrl, 'nobody', { value: true });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it('answers a JSON 404 to a series’ id', async () => {
    const { baseUrl, storage } = freshApi();
    const series = storage.addSeries({ title: 'Harbor & Vine' });

    const response = await post(baseUrl, series.id, { value: true });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });
});

describe('POST /api/series/:id/continue-removed', () => {
  /** A show with one part-watched episode, so its card is in the row. */
  function addStarted(storage: LibraryStorage): string {
    const series = storage.addSeries({ title: 'Harbor & Vine' });
    const episode = storage.addEpisode(series.id, {
      season: 1,
      number: 1,
      videoPath: 'harbor-vine/season-01/e1.mp4',
    });
    storage.setEpisodeResumePosition(episode.id, 600);
    return series.id;
  }

  async function continueSeries(baseUrl: string): Promise<string[]> {
    const response = await fetch(`${baseUrl}/api/series`);
    const home = (await response.json()) as SeriesHomePayload;
    return home.continueWatching.map((entry) => entry.series.title);
  }

  it('takes the show out of the row and puts it back, echoing each value', async () => {
    const { baseUrl, storage } = freshApi();
    const id = addStarted(storage);
    expect(await continueSeries(baseUrl)).toEqual(['Harbor & Vine']);

    const removed = await post(baseUrl, id, { value: true }, 'series');
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ value: true });
    expect(await continueSeries(baseUrl)).toEqual([]);

    const restored = await post(baseUrl, id, { value: false }, 'series');
    expect(restored.status).toBe(200);
    expect(await restored.json()).toEqual({ value: false });
    expect(await continueSeries(baseUrl)).toEqual(['Harbor & Vine']);
  });

  it('accepts a show that is not In-progress', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addSeries({ title: 'Nothing Yet' });

    const response = await post(baseUrl, id, { value: true }, 'series');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value: true });
  });

  it.each([
    ['a string', { value: 'true' }],
    ['a number', { value: 1 }],
    ['null', { value: null }],
    ['nothing', {}],
  ])('answers 400 to %s, and removes nothing', async (_name, body) => {
    const { baseUrl, storage } = freshApi();
    const id = addStarted(storage);

    const response = await post(baseUrl, id, body, 'series');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continueSeries(baseUrl)).toEqual(['Harbor & Vine']);
  });

  it('answers a JSON 404 to an id the library does not hold', async () => {
    const { baseUrl } = freshApi();

    const response = await post(baseUrl, 'nobody', { value: true }, 'series');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it('answers a JSON 404 to a movie’s id, and leaves the film in its row', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));

    const response = await post(baseUrl, id, { value: true }, 'series');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continueTitles(baseUrl)).toEqual(['Northwind']);
  });
});

describe('POST /api/playlists/:id/continue-removed', () => {
  /** The four browse payloads: both tabs in both **Row views**. */
  const PAYLOADS = ['home', 'movies', 'series', 'series/rows'];

  /** The playlists' cards each of the four payloads holds, by name. */
  async function continuePlaylists(baseUrl: string): Promise<string[][]> {
    return Promise.all(
      PAYLOADS.map(async (payload) => {
        const response = await fetch(`${baseUrl}/api/${payload}`);
        const body = (await response.json()) as Pick<
          HomePayload,
          'continuePlaylists'
        >;
        return body.continuePlaylists.map(({ name }) => name);
      })
    );
  }

  const onAll = (...names: string[]) => PAYLOADS.map(() => names);

  /** A playlist of one new film, 10 minutes in when `started`. */
  function addPlaylist(storage: LibraryStorage, name: string, started = true) {
    const film = storage.addMovie(
      newMovie({
        title: `A film in ${name}`,
        videoPath: `${name}/film.mkv`,
        resumePositionSeconds: 600,
      })
    );
    const making = storage.addPlaylist({
      name,
      items: [{ kind: 'movie', movieId: film.id }],
    });
    if (making.kind !== 'made') throw new Error(`no playlist: ${making.kind}`);
    const cursor: PlaylistCursor = {
      itemKey: `movie:${film.id}`,
      episodeId: null,
    };
    const { id } = making.playlist;
    if (started) {
      storage.savePlaylistCursor(id, cursor);
    }
    return { id, cursor };
  }

  async function readDetail(baseUrl: string, id: string) {
    const response = await fetch(`${baseUrl}/api/playlists/${id}`);
    return (await response.json()) as PlaylistDetail;
  }

  it('takes that playlist out of every row and puts it back, echoing each value', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = addPlaylist(storage, 'Friday');
    // A stamp is to the millisecond: Sunday is played in a later one.
    await new Promise((resolve) => setTimeout(resolve, 5));
    addPlaylist(storage, 'Sunday');
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Sunday', 'Friday'));

    const removed = await post(baseUrl, id, { value: true }, 'playlists');
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ value: true });
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Sunday'));

    const restored = await post(baseUrl, id, { value: false }, 'playlists');
    expect(restored.status).toBe(200);
    expect(await restored.json()).toEqual({ value: false });
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Sunday', 'Friday'));
  });

  it('keeps the playlist’s place, and changes nothing else of it', async () => {
    const { baseUrl, storage } = freshApi();
    const { id, cursor } = addPlaylist(storage, 'Friday');
    const before = await readDetail(baseUrl, id);
    expect(before.playlist.cursor).toEqual(cursor);

    await post(baseUrl, id, { value: true }, 'playlists');
    expect(await readDetail(baseUrl, id)).toEqual({
      ...before,
      playlist: {
        ...before.playlist,
        continueRemovedAt: expect.any(String) as string,
      },
    });

    await post(baseUrl, id, { value: false }, 'playlists');
    expect(await readDetail(baseUrl, id)).toEqual(before);
  });

  it('lasts until the playlist is played again', async () => {
    const { baseUrl, storage } = freshApi();
    const { id, cursor } = addPlaylist(storage, 'Friday');
    const removal = await post(baseUrl, id, { value: true }, 'playlists');
    expect(removal.status).toBe(200);
    expect(await continuePlaylists(baseUrl)).toEqual(onAll());

    // The player's own write, in a later millisecond, onto the same title.
    await new Promise((resolve) => setTimeout(resolve, 5));
    const played = await fetch(`${baseUrl}/api/playlists/${id}/cursor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: cursor }),
    });

    expect(played.status).toBe(200);
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Friday'));
  });

  it('leaves the card of the film it is on in the row', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = addPlaylist(storage, 'Friday');

    const response = await post(baseUrl, id, { value: true }, 'playlists');

    expect(response.status).toBe(200);
    expect(await continueTitles(baseUrl)).toEqual(['A film in Friday']);
  });

  it('accepts a playlist that is not started', async () => {
    const { baseUrl, storage } = freshApi();
    const { id } = addPlaylist(storage, 'Friday', false);

    const response = await post(baseUrl, id, { value: true }, 'playlists');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ value: true });
  });

  it.each([
    ['a string', { value: 'true' }],
    ['a number', { value: 1 }],
    ['null', { value: null }],
    ['nothing', {}],
  ])('answers 400 to %s, and removes nothing', async (_name, body) => {
    const { baseUrl, storage } = freshApi();
    const { id } = addPlaylist(storage, 'Friday');

    const response = await post(baseUrl, id, body, 'playlists');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Friday'));
  });

  it.each([
    ['an id the library does not hold', () => 'nobody'],
    [
      'a movie’s id',
      ({ cursor }: { cursor: PlaylistCursor }) =>
        cursor.itemKey.replace('movie:', ''),
    ],
  ])('answers a JSON 404 to %s, and removes nothing', async (_name, idOf) => {
    const { baseUrl, storage } = freshApi();
    const friday = addPlaylist(storage, 'Friday');

    const response = await post(
      baseUrl,
      idOf(friday),
      { value: true },
      'playlists'
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(await continuePlaylists(baseUrl)).toEqual(onAll('Friday'));
    expect(await continueTitles(baseUrl)).toEqual(['A film in Friday']);
  });
});
