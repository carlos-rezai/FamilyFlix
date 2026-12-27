// @vitest-environment node
//
// 90, Drive handover, Phase 6 (issue #870): Play finds the drive.
//
// A film's or an episode's playback read that meets an **Unreachable** folder
// looks for it once and resolves the video again, so a drive back under another
// letter plays with no restart. Still Unreachable, it is the `503` of
// `routes.unreachableFolder`. A read whose folder is reachable makes no look.
//
// `routes.relocate`'s harness, the look's candidate paths injected: no test can
// change a drive letter.

import express from 'express';
import { copyFileSync, mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-backup/createImporter/createImporter';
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
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';
import {
  createRelocate,
  type Relocate,
} from '../import-backup/createRelocate/createRelocate';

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
 * Library folder, `D/Movies`, with a linked film and a linked episode. The look
 * is the real one, its one candidate `E/Movies`, and `looks()` counts it.
 */
function freshApi(): {
  storage: LibraryStorage;
  baseUrl: string;
  library: string;
  moved: string;
  looks: () => number;
  filmId: string;
  episodeId: string;
} {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-look-api-');
  const media = join(root, 'media');
  const library = join(root, 'D', 'Movies');
  const moved = join(root, 'E', 'Movies');
  mkdirSync(media);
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

  const relocate = createRelocate({
    storage,
    mediaPath: media,
    candidatePaths: () => [moved],
  });
  let looks = 0;
  const counted: Relocate = {
    lookForMoved: () => {
      looks += 1;
      return relocate.lookForMoved();
    },
  };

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
      counted,
      idleClipSweep(),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return {
    storage,
    baseUrl: `http://127.0.0.1:${port}`,
    library,
    moved,
    looks: () => looks,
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

/** Both videos on disk under a root. */
function placeBoth(root: string): void {
  placeFixture(root, LINKED_FILM);
  placeFixture(root, LINKED_EPISODE);
}

const readOf = (api: Api, kind: 'film' | 'episode'): Promise<Response> =>
  fetch(
    kind === 'film'
      ? `${api.baseUrl}/api/movies/${api.filmId}/playback`
      : `${api.baseUrl}/api/episodes/${api.episodeId}/playback`
  );

describe.each(['film', 'episode'] as const)('the %s playback read', (kind) => {
  it('answers the video after a look that finds its folder', async () => {
    const api = freshApi();
    placeBoth(api.moved);

    const response = await readOf(api, kind);

    expect(response.status).toBe(200);
    expect(api.looks()).toBe(1);
    expect(api.storage.libraryFolders().map(({ path }) => path)).toEqual([
      api.moved,
    ]);
  });

  it('plays again with no restart, once the drive is back', async () => {
    const api = freshApi();
    expect((await readOf(api, kind)).status).toBe(503);
    placeBoth(api.moved);

    expect((await readOf(api, kind)).status).toBe(200);
  });

  it('answers the 503 of today when still Unreachable after one look', async () => {
    const api = freshApi();
    const id = kind === 'film' ? api.filmId : api.episodeId;

    const response = await readOf(api, kind);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: `The video's Library folder is out of reach: ${id}`,
    });
    expect(api.looks()).toBe(1);
  });

  it('makes no look when its folder is reachable', async () => {
    const api = freshApi();
    placeBoth(api.library);

    const response = await readOf(api, kind);

    expect(response.status).toBe(200);
    expect(api.looks()).toBe(0);
  });
});
