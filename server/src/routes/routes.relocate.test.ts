// @vitest-environment node
//
// 90, Drive handover, Phase 5 (issue #868): a **Moved folder** added again.
//
// `POST /api/library-folders` with a renamed folder's new path answers `200`
// with the folder it **Relocated**, the body's shape an add's own. Its films
// and episodes play again, and playlists, **Resume positions**, hearts,
// ratings and Watched marks are as they were. An unrelated folder is a `201`,
// a new one, and a refusal keeps its status and words.
//
// `routes.unreachableFolder`'s harness: a real listener, a real `:memory:`
// library, real folders on disk, the Playback's folder reader composed over
// `storage` the way `main.ts` composes it.

import express from 'express';
import { copyFileSync, mkdirSync, renameSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { FIXTURE_VIDEO } from '../test-support/fixtureVideo/fixtureVideo';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import type { LibraryFolder } from '@/types';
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

const LINKED_FILM = 'Heat (1995)/Heat.1995.mp4';
const LINKED_EPISODE = 'Harbor and Vine/Season 01/S01E01.mp4';

/**
 * A fresh library behind a listening API, a managed media root and one listed
 * Library folder, `Movies/`, holding a linked film and a linked episode.
 */
function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  folderId: string;
  seriesId: string;
  library: string;
  filmId: string;
  episodeId: string;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-relocate-api-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;

  const film = storage.addMovie({
    title: 'Heat',
    year: 1995,
    videoPath: LINKED_FILM,
    videoFolderId: folderId,
    mediaFolder: 'heat-1995',
  });
  const series = storage.addSeries(
    {
      title: 'Harbor and Vine',
      year: 2019,
      mediaFolder: 'harbor-and-vine-2019',
    },
    [
      {
        season: 1,
        number: 1,
        title: 'Pilot',
        videoPath: LINKED_EPISODE,
        videoFolderId: folderId,
      },
    ]
  );
  const [episode] = storage.listEpisodes(series.id);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );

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
  return {
    storage,
    folderId,
    seriesId: series.id,
    baseUrl: `http://127.0.0.1:${port}`,
    library,
    filmId: film.id,
    episodeId: episode?.id ?? '',
  };
}

/** Put the ten-second fixture film at a path under a root. */
function placeFixture(root: string, relative: string): void {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  copyFileSync(FIXTURE_VIDEO, file);
}

type Api = ReturnType<typeof freshApi>;

const add = (api: Api, path: string) =>
  fetch(`${api.baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });

const playbackStatus = async (api: Api): Promise<number[]> => {
  const reads = [
    `/api/movies/${api.filmId}/playback`,
    `/api/episodes/${api.episodeId}/playback`,
  ];
  return Promise.all(
    reads.map(async (route) => (await fetch(`${api.baseUrl}${route}`)).status)
  );
};

/** The API with both videos on disk, its folder then renamed to `Films`. */
function renamedFolder(): { api: Api; films: string } {
  const api = freshApi();
  placeFixture(api.library, LINKED_FILM);
  placeFixture(api.library, LINKED_EPISODE);
  const films = join(api.library, '..', 'Films');
  renameSync(api.library, films);
  return { api, films };
}

describe('POST /api/library-folders: a renamed folder added again', () => {
  it('answers 200 with the folder, its id kept, and lists it once', async () => {
    const { api, films } = renamedFolder();

    const response = await add(api, films);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: api.folderId,
      path: films,
      titleCount: 0,
      reachable: true,
      scannedAt: null,
    });
    const list = (await (
      await fetch(`${api.baseUrl}/api/library-folders`)
    ).json()) as LibraryFolder[];
    expect(list).toEqual([
      expect.objectContaining({
        id: api.folderId,
        path: films,
        reachable: true,
      }),
    ]);
  });

  it('plays its film and its episode again', async () => {
    const { api, films } = renamedFolder();
    expect(await playbackStatus(api)).toEqual([503, 503]);

    await add(api, films);

    expect(await playbackStatus(api)).toEqual([200, 200]);
  });

  it('keeps playlists, Resume positions, hearts, ratings and Watched marks', async () => {
    const { api, films } = renamedFolder();
    const { storage, filmId, episodeId, seriesId } = api;
    const seen = storage.addMovie({
      title: 'Alien',
      videoPath: 'Alien (1979)/Alien.mp4',
      videoFolderId: api.folderId,
    });
    storage.setResumePosition(filmId, 61);
    storage.setFavorite(filmId, true);
    storage.setRating(filmId, 9);
    storage.markWatched(seen.id);
    storage.setEpisodeResumePosition(episodeId, 42);
    storage.setSeriesFavorite(seriesId, true);
    storage.setSeriesRating(seriesId, 7);
    const made = storage.addPlaylist({
      name: 'Friday',
      items: [
        { kind: 'movie', movieId: filmId },
        { kind: 'series', seriesId },
      ],
    });
    if (made.kind !== 'made') {
      throw new Error(`The playlist was not made: ${made.kind}`);
    }
    const kept = () => ({
      film: storage.getMovie(filmId),
      seen: storage.getMovie(seen.id),
      series: storage.getSeriesDetail(seriesId),
      playlist: storage.getPlaylist(made.playlist.id),
    });
    const before = kept();

    const response = await add(api, films);

    expect(response.status).toBe(200);
    expect(kept()).toEqual(before);
  });
});

describe('POST /api/library-folders: beside an Unreachable folder', () => {
  it('answers 201 with a new folder for an unrelated one', async () => {
    const { api } = renamedFolder();
    const holidays = join(api.library, '..', 'Holidays');
    mkdirSync(holidays);

    const response = await add(api, holidays);

    expect(response.status).toBe(201);
    const added = (await response.json()) as LibraryFolder;
    expect(added.path).toBe(holidays);
    expect(added.id).not.toBe(api.folderId);
    expect(await playbackStatus(api)).toEqual([503, 503]);
  });

  it('answers a Moved folder inside a listed one 409, its words unchanged', async () => {
    const { api, films } = renamedFolder();
    const all = join(films, '..', 'All');
    mkdirSync(all);
    renameSync(films, join(all, 'Films'));
    await add(api, all);

    const response = await add(api, join(all, 'Films'));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: `That folder is inside ${all}, which is already a library folder.`,
    });
    expect(await playbackStatus(api)).toEqual([503, 503]);
  });
});
