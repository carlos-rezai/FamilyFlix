// @vitest-environment node
//
// 92, Moving backdrop, Phase 2 (issue #891): the Setting and the movie's read.
//
// _Moving backdrop_ is `Settings.movingBackdrop`, off until set.
// `POST /api/settings/moving-backdrop { value: boolean }` is a **Single-signal
// write** answering `200 { value }`; anything but a boolean is a `400` that
// stores nothing. On, it starts the **Clip sweep** and answers without waiting
// for its run; off, it stops it.
//
// `GET /api/movies/:id` alone carries `backdropClipPath`: the movie's
// **Backdrop clip**, `null` for none or for one of another video. Of the
// series reads (Phase 3, issue #893), `GET /api/series/:id` alone carries it.
//
// The clip outlives what leaves its video alone (Phase 4, issue #894): an edit
// of the details, _Clear details_, its drive unplugged. A Delete takes it.
//
// Over a real listener, a real `fetch` and a real library.

import express from 'express';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import {
  type ClipSweep,
  createClipSweep,
} from '../playback/createClipSweep/createClipSweep';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import type { PlaybackComponent } from '../playback/ffmpegComponent/ffmpegComponent';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { newMovie } from '../test-support/newMovie/newMovie';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { scriptedProcess } from '../test-support/scriptedProcess/scriptedProcess';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { linkedRoot } from '../test-support/linkedRoot/linkedRoot';
import type { Movie, Series, SeriesDetail, Settings } from '@/types';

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

/** A **Clip sweep** that cuts nothing and says what it was asked. */
function recordingSweep(): ClipSweep & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    start: async () => {
      asked.push('start');
    },
    stop: async () => {
      asked.push('stop');
    },
  };
}

/** A component whose every cut is the same few bytes. */
const cuttingComponent = (): PlaybackComponent => ({
  hardwareEncoder: null,
  decoders: () => null,
  probe: () => ({
    container: 'matroska',
    videoCodec: 'h264',
    frameSize: { width: 1920, height: 1080 },
    audioStreams: [],
    durationSeconds: 8100,
  }),
  spawn: () => {
    const cut = scriptedProcess();
    cut.stdout.end('ten silent seconds');
    setImmediate(() => cut.exit(0));
    return cut;
  },
});

/** A fresh library behind a listening API, composed the way `main.ts` does. */
function freshApi(
  path = ':memory:',
  clipSweep?: ClipSweep
): {
  storage: LibraryStorage;
  baseUrl: string;
  media: string;
} {
  const storage = createSqliteStorage(path);
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-moving-backdrop-'), 'media');
  mkdirSync(media);

  const playback = createPlayback(
    media,
    fixedSlot(cuttingComponent()),
    folderPathIn(storage)
  );
  const mediaDomain = createMedia(media, unfittedArt());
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
      clipSweep ??
        createClipSweep({
          storage,
          media: mediaDomain,
          playback,
          isShuttingDown: () => false,
        }),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { storage, baseUrl: `http://127.0.0.1:${port}`, media };
}

const readSettings = async (baseUrl: string): Promise<Settings> =>
  (await (await fetch(`${baseUrl}/api/settings`)).json()) as Settings;

const readMovie = async (baseUrl: string, id: string): Promise<Movie> =>
  (await (await fetch(`${baseUrl}/api/movies/${id}`)).json()) as Movie;

/** The write, with whatever body the test wants on the wire. */
const post = (baseUrl: string, body: unknown) =>
  fetch(`${baseUrl}/api/settings/moving-backdrop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const SOLO = { videoPath: 'solo-2018/Solo.mkv', videoFolderId: null };
const CLIP = 'solo-2018/backdrop.clip.mp4';

const addSolo = (storage: LibraryStorage): Movie =>
  storage.addMovie(
    newMovie({
      title: 'Solo',
      year: 2018,
      videoPath: SOLO.videoPath,
      mediaFolder: 'solo-2018',
    })
  );

describe('the Moving backdrop Setting', () => {
  it('is off on a new library', async () => {
    const { baseUrl } = freshApi();

    expect((await readSettings(baseUrl)).movingBackdrop).toBe(false);
  });

  it('echoes each write as JSON, and the next read carries it', async () => {
    const { baseUrl } = freshApi(':memory:', recordingSweep());

    for (const value of [true, false]) {
      const response = await post(baseUrl, { value });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ value });
      expect((await readSettings(baseUrl)).movingBackdrop).toBe(value);
    }
  });

  it('stays on across a restart', async () => {
    const path = join(sandboxRoot('familyflix-moving-backdrop-db-'), 'f.db');
    const first = freshApi(path, recordingSweep());
    await post(first.baseUrl, { value: true });
    first.storage.close();
    storages.splice(storages.indexOf(first.storage), 1);

    const second = freshApi(path, recordingSweep());

    expect((await readSettings(second.baseUrl)).movingBackdrop).toBe(true);
  });

  it.each([
    ['no body', undefined, false],
    ['a missing value', {}, false],
    ['the string "true"', { value: 'true' }, false],
    ['the string "false"', { value: 'false' }, true],
    ['the number 1', { value: 1 }, false],
    ['the number 0', { value: 0 }, true],
    ['a null', { value: null }, true],
  ])(
    'answers 400 for %s, storing nothing and leaving the sweep alone',
    async (_, body, stored) => {
      const clipSweep = recordingSweep();
      const { storage, baseUrl } = freshApi(':memory:', clipSweep);
      storage.setMovingBackdrop(stored);

      const response = await post(baseUrl, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: expect.stringMatching(/./),
      });
      expect(storage.settings().movingBackdrop).toBe(stored);
      expect(clipSweep.asked).toEqual([]);
    }
  );
});

describe('the Moving backdrop switch and the Clip sweep', () => {
  it('starts it going on, once the Setting is stored, and stops it going off', async () => {
    const clipSweep = recordingSweep();
    const { storage, baseUrl } = freshApi(':memory:', clipSweep);
    const start = vi.fn(async () => {
      clipSweep.asked.push(`start, on: ${storage.settings().movingBackdrop}`);
    });
    clipSweep.start = start;

    await post(baseUrl, { value: true });
    expect(clipSweep.asked).toEqual(['start, on: true']);

    await post(baseUrl, { value: false });
    expect(clipSweep.asked).toEqual(['start, on: true', 'stop']);
  });

  it('answers without waiting for the run', async () => {
    const { baseUrl } = freshApi(':memory:', {
      start: () => new Promise(() => undefined),
      stop: async () => undefined,
    });

    expect((await post(baseUrl, { value: true })).status).toBe(200);
  });

  it('on, Solo’s clip appears and its read names a file the images route serves', async () => {
    const { storage, baseUrl, media } = freshApi();
    mkdirSync(join(media, 'solo-2018'));
    writeFileSync(join(media, SOLO.videoPath), 'a film');
    const solo = addSolo(storage);
    storage.updateMovie(solo.id, { videoFolderId: linkedRoot(storage, media) });

    await post(baseUrl, { value: true });

    await vi.waitFor(async () =>
      expect((await readMovie(baseUrl, solo.id)).backdropClipPath).toBe(CLIP)
    );
    const clip = await fetch(`${baseUrl}/api/images/${CLIP}`);
    expect(clip.status).toBe(200);
    expect(clip.headers.get('content-type')).toContain('video/mp4');
    expect(await clip.text()).toBe('ten silent seconds');
  });
});

describe('GET /api/movies/:id: backdropClipPath', () => {
  it('is null for a movie with no clip', async () => {
    const { storage, baseUrl } = freshApi();
    const solo = addSolo(storage);

    expect((await readMovie(baseUrl, solo.id)).backdropClipPath).toBeNull();
  });

  it('names the clip, with the switch off too', async () => {
    const { storage, baseUrl } = freshApi();
    const solo = addSolo(storage);
    storage.recordBackdropClip('movie', solo.id, SOLO, CLIP);

    expect((await readMovie(baseUrl, solo.id)).backdropClipPath).toBe(CLIP);
  });

  it('is null for an out-of-date clip', async () => {
    const { storage, baseUrl } = freshApi();
    const solo = addSolo(storage);
    storage.recordBackdropClip('movie', solo.id, SOLO, CLIP);
    storage.updateMovie(solo.id, { videoPath: 'solo-2018/Solo.4K.mkv' });

    expect((await readMovie(baseUrl, solo.id)).backdropClipPath).toBeNull();
  });

  it('is on no movie list', async () => {
    const { storage, baseUrl } = freshApi();
    const solo = addSolo(storage);
    storage.setFavorite(solo.id, true);
    storage.recordBackdropClip('movie', solo.id, SOLO, CLIP);
    expect((await readMovie(baseUrl, solo.id)).backdropClipPath).toBe(CLIP);

    for (const list of ['/api/movies', '/api/home']) {
      const text = await (await fetch(`${baseUrl}${list}`)).text();
      expect(text, list).toContain(solo.id);
      expect(text, list).not.toContain('backdropClipPath');
    }
  });
});

describe('GET /api/series/:id: backdropClipPath', () => {
  const PILOT = { videoPath: 'harbor-2019/s01e02.mkv', videoFolderId: null };
  const HARBOR_CLIP = 'harbor-2019/backdrop.clip.mp4';

  /** _Harbor_, its first episode the second of season 1. */
  const addHarbor = (
    storage: LibraryStorage,
    videoFolderId: string | null = null
  ): Series =>
    storage.addSeries(
      {
        title: 'Harbor',
        year: 2019,
        genres: ['Drama'],
        mediaFolder: 'harbor-2019',
      },
      [
        { season: 1, number: 2, videoPath: PILOT.videoPath, videoFolderId },
        { season: 2, number: 1, videoPath: 'harbor-2019/s02e01.mkv' },
      ]
    );

  const readSeries = async (
    baseUrl: string,
    id: string
  ): Promise<SeriesDetail> =>
    (await (await fetch(`${baseUrl}/api/series/${id}`)).json()) as SeriesDetail;

  it('is null for a show with no clip, and for one with no episode', async () => {
    const { storage, baseUrl } = freshApi();
    const harbor = addHarbor(storage);
    const empty = storage.addSeries({ title: 'Empty' });

    for (const { id } of [harbor, empty]) {
      expect((await readSeries(baseUrl, id)).backdropClipPath).toBeNull();
    }
  });

  it('names the clip, with the switch off too', async () => {
    const { storage, baseUrl } = freshApi();
    const { id } = addHarbor(storage);
    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    expect((await readSeries(baseUrl, id)).backdropClipPath).toBe(HARBOR_CLIP);
  });

  it('is null once its episode is no longer first', async () => {
    const { storage, baseUrl } = freshApi();
    const { id } = addHarbor(storage);
    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);
    storage.addEpisode(id, {
      season: 1,
      number: 1,
      videoPath: 'harbor-2019/s01e01.mkv',
    });

    expect((await readSeries(baseUrl, id)).backdropClipPath).toBeNull();
  });

  it('is on the detail itself, and on no season, episode or list read', async () => {
    const { storage, baseUrl } = freshApi();
    const { id } = addHarbor(storage);
    storage.setSeriesFavorite(id, true);
    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    const { backdropClipPath, ...rest } = await readSeries(baseUrl, id);
    expect(backdropClipPath).toBe(HARBOR_CLIP);
    expect(JSON.stringify(rest)).not.toContain('backdropClipPath');

    const [first] = storage.listEpisodes(id);
    // Part-watched, it is in the Continue row too.
    storage.setEpisodeResumePosition(first.id, 600);
    for (const read of [
      `/api/episodes/${first.id}`,
      '/api/series',
      '/api/series/rows',
      '/api/series/genre/Drama',
    ]) {
      const response = await fetch(`${baseUrl}${read}`);
      expect(response.status, read).toBe(200);
      const text = await response.text();
      expect(text, read).toContain(id);
      expect(text, read).not.toContain('backdropClipPath');
    }
  });

  it('switched on, a show’s clip appears and its read names a file the images route serves', async () => {
    const { storage, baseUrl, media } = freshApi();
    mkdirSync(join(media, 'harbor-2019'));
    writeFileSync(join(media, PILOT.videoPath), 'an episode');
    const { id } = addHarbor(storage, linkedRoot(storage, media));

    await post(baseUrl, { value: true });

    await vi.waitFor(async () =>
      expect((await readSeries(baseUrl, id)).backdropClipPath).toBe(HARBOR_CLIP)
    );
    const clip = await fetch(`${baseUrl}/api/images/${HARBOR_CLIP}`);
    expect(clip.status).toBe(200);
    expect(await clip.text()).toBe('ten silent seconds');
  });
});

describe('a Backdrop clip and its title', () => {
  const HARBOR_CLIP = 'harbor-2019/backdrop.clip.mp4';

  /** A file in managed storage, its folder made. */
  const place = (media: string, path: string, bytes: string): string => {
    mkdirSync(join(media, path, '..'), { recursive: true });
    writeFileSync(join(media, path), bytes);
    return path;
  };

  /** _Solo_, its video and its clip on disk. */
  const clippedSolo = (storage: LibraryStorage, media: string): Movie => {
    place(media, SOLO.videoPath, 'a film');
    const solo = addSolo(storage);
    const clip = place(media, CLIP, 'solo, moving');
    storage.recordBackdropClip('movie', solo.id, SOLO, clip);
    return solo;
  };

  /** _Harbor_, its one episode and its clip on disk. */
  const clippedHarbor = (storage: LibraryStorage, media: string): Series => {
    const videoPath = place(media, 'harbor-2019/s01e01.mkv', 'an episode');
    const harbor = storage.addSeries(
      { title: 'Harbor', year: 2019, mediaFolder: 'harbor-2019' },
      [{ season: 1, number: 1, videoPath }]
    );
    storage.recordBackdropClip(
      'series',
      harbor.id,
      { videoPath, videoFolderId: null },
      place(media, HARBOR_CLIP, 'harbor, moving')
    );
    return harbor;
  };

  const clipOf = async (baseUrl: string, read: string) =>
    (
      (await (await fetch(`${baseUrl}/api/${read}`)).json()) as {
        backdropClipPath: string | null;
      }
    ).backdropClipPath;

  const served = async (baseUrl: string, clip: string): Promise<string> =>
    (await fetch(`${baseUrl}/api/images/${clip}`)).text();

  it('is kept by an edit of the movie’s details', async () => {
    const { storage, baseUrl, media } = freshApi();
    const solo = clippedSolo(storage, media);
    const body = new FormData();
    for (const [name, value] of [
      ['title', 'Solo: A Star Wars Story'],
      ['year', '2019'],
      ['director', 'Ron Howard'],
      ['description', ''],
      ['rating', ''],
      ['videoPath', SOLO.videoPath],
    ]) {
      body.append(name, value);
    }

    const response = await fetch(`${baseUrl}/api/movies/${solo.id}`, {
      method: 'PATCH',
      body,
    });

    expect(response.status).toBe(200);
    const edited = await readMovie(baseUrl, solo.id);
    expect(edited.title).toBe('Solo: A Star Wars Story');
    expect(edited.backdropClipPath).toBe(CLIP);
    expect(await served(baseUrl, CLIP)).toBe('solo, moving');
  });

  it('is kept by Clear details, a movie’s and a show’s', async () => {
    const { storage, baseUrl, media } = freshApi();
    const solo = clippedSolo(storage, media);
    const harbor = clippedHarbor(storage, media);

    const response = await fetch(`${baseUrl}/api/library-tree/clear-details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ movieIds: [solo.id], seriesIds: [harbor.id] }),
    });

    expect(response.status).toBe(200);
    expect(await clipOf(baseUrl, `movies/${solo.id}`)).toBe(CLIP);
    expect(await clipOf(baseUrl, `series/${harbor.id}`)).toBe(HARBOR_CLIP);
    expect(await served(baseUrl, CLIP)).toBe('solo, moving');
    expect(await served(baseUrl, HARBOR_CLIP)).toBe('harbor, moving');
  });

  it('is still answered and served with its video’s drive unplugged', async () => {
    const { storage, baseUrl, media } = freshApi();
    const unplugged = storage.addLibraryFolder(join(media, '..', 'Unplugged'));
    const video = {
      videoPath: 'Solo (2018)/Solo.mkv',
      videoFolderId: unplugged.id,
    };
    const solo = storage.addMovie(newMovie({ title: 'Solo', ...video }));
    storage.recordBackdropClip(
      'movie',
      solo.id,
      video,
      place(media, CLIP, 'solo, moving')
    );

    expect(await clipOf(baseUrl, `movies/${solo.id}`)).toBe(CLIP);
    expect(await served(baseUrl, CLIP)).toBe('solo, moving');
  });

  it('goes with its title when it is deleted, file and row', async () => {
    const { storage, baseUrl, media } = freshApi();
    const solo = clippedSolo(storage, media);
    const harbor = clippedHarbor(storage, media);

    for (const title of [`movies/${solo.id}`, `series/${harbor.id}`]) {
      const response = await fetch(`${baseUrl}/api/${title}`, {
        method: 'DELETE',
      });
      expect(response.status, title).toBe(204);
    }

    for (const folder of ['solo-2018', 'harbor-2019']) {
      expect(existsSync(join(media, folder)), folder).toBe(false);
    }
    expect(storage.backdropClipOf('movie', solo.id)).toBeNull();
    expect(storage.backdropClipOf('series', harbor.id)).toBeNull();
  });
});
