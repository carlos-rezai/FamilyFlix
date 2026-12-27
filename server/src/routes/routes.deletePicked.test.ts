// @vitest-environment node
//
// 85, Library tree, Phase 6 (issue #799): `POST /api/library-tree/delete`, body
// a `TitlePick` (`{ movieIds, seriesIds }`) → `200 LibraryTree`: every picked
// title deleted by the bulk **Delete** domain unit, as `DELETE
// /api/movies|series/:id` does it, and the **Library tree** answered as it now
// stands. A linked title's videos stay where they lie, recorded as **Left-out
// videos**; a copied title's Media folder goes; an unreachable title is still
// deleted. Since the refactor (issue #804) a body that isn't a Pick, or a
// Pick naming no title, is refused `400 { error }`, deleting nothing.
//
// Over a real listener, a real `:memory:` library, a sandboxed media root and
// a sandboxed Library folder (`routes.linkedDelete`' harness).

import express from 'express';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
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
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';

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

/** A file at a path under a root, its directories made. */
function place(root: string, relative: string): void {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, 'bytes');
}

/**
 * A fresh library behind a listening API, a managed media root, one listed
 * Library folder, `Movies/`.
 */
function freshApi() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const root = sandboxRoot('familyflix-delete-picked-route-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;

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
    baseUrl: `http://127.0.0.1:${port}`,
    storage,
    root,
    media,
    library,
    folderId,
  };
}

type Api = ReturnType<typeof freshApi>;

const leftOut = (api: Api): string[] =>
  [...api.storage.leftOut(api.folderId)].sort();

/** A copied film added by hand, its Media folder on disk. */
function copiedFilm(api: Api, title = 'Coco', folder = 'coco-2017') {
  place(api.media, `${folder}/film.mkv`);
  return api.storage.addMovie({
    title,
    videoPath: `${folder}/film.mkv`,
    mediaFolder: folder,
  });
}

/** A copied show added by hand. */
function copiedShow(api: Api) {
  place(api.media, 'bluey/season-01/e01.mkv');
  return api.storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' }, [
    { season: 1, number: 1, videoPath: 'bluey/season-01/e01.mkv' },
  ]);
}

/** A film linked where it lies, its managed art in a Media folder. */
function linkedFilm(api: Api) {
  place(api.library, 'Heat (1995)/Heat.mkv');
  place(api.media, 'heat-managed/poster.jpg');
  const film = api.storage.addMovie({
    title: 'Heat',
    videoPath: 'Heat (1995)/Heat.mkv',
    videoFolderId: api.folderId,
    mediaFolder: 'heat-managed',
  });
  api.storage.setSourceFolder(film.id, api.folderId, 'Heat (1995)');
  return film;
}

interface WireTree {
  folders: unknown[];
  titles: { kind: string; id: string; title: string }[];
}

const send = (api: Api, body: unknown) =>
  fetch(`${api.baseUrl}/api/library-tree/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const removePicked = (
  api: Api,
  pick: { movieIds?: string[]; seriesIds?: string[] }
) => send(api, { movieIds: [], seriesIds: [], ...pick });

const readTree = async (api: Api) =>
  (await (await fetch(`${api.baseUrl}/api/library-tree`)).json()) as WireTree;

describe('POST /api/library-tree/delete — the pick', () => {
  it('answers 200 with the Library tree, the picked titles off it', async () => {
    const api = freshApi();
    const coco = copiedFilm(api, 'Coco', 'coco-2017');
    copiedFilm(api, 'Up', 'up-2009');
    const show = copiedShow(api);

    const response = await removePicked(api, {
      movieIds: [coco.id],
      seriesIds: [show.id],
    });

    expect(response.status).toBe(200);
    const tree = (await response.json()) as WireTree;
    expect(tree.titles.map((title) => title.title)).toEqual(['Up']);
    expect(tree).toEqual(await readTree(api));
  });

  it('deletes the rows of both kinds', async () => {
    const api = freshApi();
    const film = copiedFilm(api);
    const show = copiedShow(api);

    await removePicked(api, { movieIds: [film.id], seriesIds: [show.id] });

    expect(api.storage.getMovie(film.id)).toBeNull();
    expect(api.storage.getSeries(show.id)).toBeNull();
  });

  it('removes a copied title’s Media folder', async () => {
    const api = freshApi();
    const film = copiedFilm(api);

    await removePicked(api, { movieIds: [film.id] });

    expect(existsSync(join(api.media, 'coco-2017'))).toBe(false);
  });
});

describe('POST /api/library-tree/delete — a body that isn’t a Pick', () => {
  it('refuses an id list that isn’t one, deleting nothing', async () => {
    const api = freshApi();
    const film = copiedFilm(api);

    const response = await send(api, { movieIds: film.id, seriesIds: 7 });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'A pick names its movies and series',
    });
    expect(api.storage.getMovie(film.id)).not.toBeNull();
    expect(existsSync(join(api.media, 'coco-2017'))).toBe(true);
  });

  it('refuses a body with no lists, deleting nothing', async () => {
    const api = freshApi();
    const film = copiedFilm(api);

    const response = await send(api, {});

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'A pick names its movies and series',
    });
    expect(api.storage.getMovie(film.id)).not.toBeNull();
  });

  it('refuses an empty Pick, deleting nothing', async () => {
    const api = freshApi();
    const film = copiedFilm(api);

    const response = await removePicked(api, {});

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'A pick names a title' });
    expect(api.storage.getMovie(film.id)).not.toBeNull();
  });
});

describe('POST /api/library-tree/delete — a Delete keeps originals', () => {
  it('leaves a linked film’s video where it lies, recorded as Left-out', async () => {
    const api = freshApi();
    const film = linkedFilm(api);

    const response = await removePicked(api, { movieIds: [film.id] });

    expect(response.status).toBe(200);
    expect(api.storage.getMovie(film.id)).toBeNull();
    expect(existsSync(join(api.library, 'Heat (1995)', 'Heat.mkv'))).toBe(true);
    expect(leftOut(api)).toEqual(['Heat (1995)/Heat.mkv']);
  });

  it('still deletes a title whose Library folder can’t be reached', async () => {
    const api = freshApi();
    const film = linkedFilm(api);
    renameSync(api.library, join(api.root, 'Unplugged'));

    const response = await removePicked(api, { movieIds: [film.id] });

    expect(response.status).toBe(200);
    expect(api.storage.getMovie(film.id)).toBeNull();
    expect(
      existsSync(join(api.root, 'Unplugged', 'Heat (1995)', 'Heat.mkv'))
    ).toBe(true);
  });
});
