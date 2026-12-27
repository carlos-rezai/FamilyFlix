// @vitest-environment node
//
// 94, Library sync, Phase 15: "a replacement video by its path" (issue #927).
//
// An edit takes a video only from inside a linked folder, by its path, and the
// server checks for itself that it lies in one. The video replaced becomes a
// **Left-out video**; one taken is forgotten as one; one another title plays is
// refused. No route takes a video's bytes, and a title an older version copied
// in reads as a missing video, its row and its copy left where they are.
//
// End to end over the real router: a real library, a real `Media` over a
// sandbox managed directory, and one listed Library folder.

import express from 'express';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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
import { createSync } from '../sync/createSync/createSync';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { copiedIn } from '../test-support/copiedIn/copiedIn';
import {
  filedToResolve,
  postResolve,
} from '../test-support/filedToResolve/filedToResolve';
import { syncToEnd } from '../test-support/syncToEnd/syncToEnd';
import type {
  Episode,
  LibraryMovieTitle,
  LibrarySeriesTitle,
  LibraryTree,
  Movie,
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

/** The bytes of an MP4 that reports its own length (`ftyp`, `moov`/`mvhd`). */
function mp4Of(seconds: number): Buffer {
  const mvhd = Buffer.alloc(100);
  mvhd.writeUInt8(0, 0);
  mvhd.writeUInt32BE(1000, 12);
  mvhd.writeUInt32BE(Math.round(seconds * 1000), 16);

  const box = (type: string, payload: Buffer): Buffer => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(8 + payload.length, 0);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, payload]);
  };

  return Buffer.concat([
    box('ftyp', Buffer.from('isom', 'latin1')),
    box('moov', box('mvhd', mvhd)),
  ]);
}

/** A video at a path under a root, its directories made; its absolute path. */
function place(root: string, relative: string): string {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, mp4Of(2520));
  return file;
}

/**
 * A fresh library behind the router, one Library folder listed, the last sync
 * holding Problems of one kind when `filed` names it.
 */
async function freshApi(filed: 'no-video' | 'unplaced' | null = null) {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  // Before the sync is made: it reads the last one as it starts.
  if (filed !== null) {
    filedToResolve(storage, filed);
  }

  const root = sandboxRoot('familyflix-left-out-hand-add-');
  const media = join(root, 'media');
  const library = join(root, 'Library');
  mkdirSync(media);
  mkdirSync(library);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );

  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  const enrichment = createEnrichment({
    storage,
    client: offlineTmdb(),
    media: mediaDomain,
    playback,
    layoutFill: createLayoutFill({
      storage,
      media: mediaDomain,
      librarySheet: idleLibrarySheet(),
    }),
  });

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      importer,
      enrichment,
      createLayoutFill({
        storage,
        media: mediaDomain,
        librarySheet: idleLibrarySheet(),
      }),
      idleFrameFill(),
      idleRelocate(),
      idleClipSweep(),
      createSync({ storage, importer, enrichment })
    )
  );
  const server = app.listen(0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const listed = await fetch(`${baseUrl}/api/library-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: library }),
  });
  expect(listed.status).toBe(201);
  const folderId = storage.libraryFolders()[0].id;

  return { baseUrl, storage, library, media, folderId };
}

type Api = Awaited<ReturnType<typeof freshApi>>;

/**
 * The **Library tree**'s titles split by kind, as the retired
 * `GET /api/library-titles` answered them.
 */
async function titles(
  api: Api
): Promise<{ movies: LibraryMovieTitle[]; series: LibrarySeriesTitle[] }> {
  const response = await fetch(`${api.baseUrl}/api/library-tree`);
  expect(response.status).toBe(200);
  const tree = (await response.json()) as LibraryTree;
  return {
    movies: tree.titles.flatMap((t) => (t.kind === 'movie' ? [t] : [])),
    series: tree.titles.flatMap((t) => (t.kind === 'series' ? [t] : [])),
  };
}

async function seriesId(api: Api, title: string): Promise<string> {
  const found = (await titles(api)).series.find((s) => s.title === title);
  if (found === undefined) {
    throw new Error(`the library holds no ${title}`);
  }
  return found.id;
}

const leftOut = (api: Api): string[] =>
  [...api.storage.leftOut(api.folderId)].sort();

type Part = [name: string, value: string | File];

function send(
  api: Api,
  method: 'PATCH' | 'POST',
  path: string,
  parts: Part[]
): Promise<Response> {
  const body = new FormData();
  for (const [name, value] of parts) {
    body.append(name, value);
  }
  return fetch(`${api.baseUrl}/api/${path}`, { method, body });
}

const seriesFields = (title: string, year: string): Part[] => [
  ['title', title],
  ['year', year],
  ['creator', ''],
  ['description', ''],
  ['rating', ''],
];

/** A held episode's `episode` field, its video as the path it has. */
const heldEpisode = (episode: Episode): Part => [
  'episode',
  JSON.stringify({
    id: episode.id,
    season: episode.season,
    number: episode.number,
    title: episode.title ?? '',
    videoPath: episode.videoPath,
    storedSubtitles: [],
    subtitleLanguages: [],
  }),
];

const HEAT = 'Heat (1995)/Heat.mp4';
const BETTER = 'Heat 4K (1995)/Heat.4K.mp4';
const PILOT = 'Tidewater (2018)/Season 01/Tidewater.S01E01.mp4';
const SECOND = 'Tidewater (2018)/Season 01/Tidewater.S01E02.mp4';
const THIRD = 'Tidewater (2018)/Season 01/Tidewater.S01E03.mp4';

const movieNamed = (api: Api, title: string): Movie => {
  const found = api.storage
    .listMovies({ sort: 'a-z' })
    .find((movie) => movie.title === title);
  if (found === undefined) {
    throw new Error(`the library holds no ${title}`);
  }
  return found;
};

const filmTitles = (api: Api): string[] =>
  api.storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title);

/** Where a film or an episode plays from. */
const linkOf = (video: { videoPath: string; videoFolderId: string | null }) => [
  video.videoFolderId,
  video.videoPath,
];

/** The film's edit, its fields as they are, `video` its part or field. */
const editFilm = (api: Api, movie: Movie, video: Part[]): Promise<Response> =>
  send(api, 'PATCH', `movies/${movie.id}`, [
    ['title', movie.title],
    ['year', String(movie.year ?? '')],
    ['director', ''],
    ['description', ''],
    ['rating', ''],
    ...video,
  ]);

/** A picked episode, sent as its path. */
const pickedEpisode = (number: number, videoPath: string): Part => [
  'episode',
  JSON.stringify({ season: 1, number, subtitleLanguages: [], videoPath }),
];

const editShow = (api: Api, id: string, episodes: Part[]): Promise<Response> =>
  send(api, 'PATCH', `series/${id}`, [
    ...seriesFields('Tidewater', '2018'),
    ...episodes,
  ]);

const errorOf = async (response: Response): Promise<string> =>
  ((await response.json()) as { error: string }).error;

/** _Heat_, linked by a sync. */
async function heldHeat() {
  const api = await freshApi();
  place(api.library, HEAT);
  await syncToEnd(api.baseUrl);
  return { api, heat: movieNamed(api, 'Heat') };
}

/** _Tidewater_ of two episodes, linked by a sync. */
async function heldTidewater() {
  const api = await freshApi();
  place(api.library, PILOT);
  place(api.library, SECOND);
  await syncToEnd(api.baseUrl);
  const id = await seriesId(api, 'Tidewater');
  return { api, id, held: api.storage.listEpisodes(id) };
}

describe('a film’s video replaced by its path', () => {
  it('links the video picked inside a linked folder where it lies, copying nothing', async () => {
    const { api, heat } = await heldHeat();
    const better = place(api.library, BETTER);

    const response = await editFilm(api, heat, [['videoPath', better]]);

    expect(response.status).toBe(200);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, BETTER]);
    const stream = await fetch(`${api.baseUrl}/api/movies/${heat.id}/stream`);
    expect(stream.status).toBe(200);
  });

  it('refuses one outside every linked folder, the old video kept', async () => {
    const { api, heat } = await heldHeat();
    const outside = place(join(api.library, '..', 'Downloads'), 'Heat.4K.mp4');

    const response = await editFilm(api, heat, [['videoPath', outside]]);

    expect(response.status).toBe(400);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
    expect(leftOut(api)).toEqual([]);
  });

  it('leaves the replaced video out, so the next sync adds no second film', async () => {
    const { api, heat } = await heldHeat();
    const better = place(api.library, BETTER);
    await editFilm(api, heat, [['videoPath', better]]);

    expect(leftOut(api)).toEqual([HEAT]);
    const run = await syncToEnd(api.baseUrl);

    expect(run).toMatchObject({ added: 0, problems: [] });
    expect(filmTitles(api)).toEqual(['Heat']);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, BETTER]);
  });

  it('forgets that the video taken was left out', async () => {
    const { api, heat } = await heldHeat();
    const better = place(api.library, BETTER);
    await editFilm(api, heat, [['videoPath', better]]);

    const back = await editFilm(api, movieNamed(api, 'Heat'), [
      ['videoPath', join(api.library, HEAT)],
    ]);

    expect(back.status).toBe(200);
    expect(leftOut(api)).toEqual([BETTER]);
  });

  it('leaves nothing out when the film’s own video is picked again', async () => {
    const { api, heat } = await heldHeat();

    const response = await editFilm(api, heat, [
      ['videoPath', join(api.library, HEAT)],
    ]);

    expect(response.status).toBe(200);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
    expect(leftOut(api)).toEqual([]);
  });

  it('refuses a video another title plays, naming it', async () => {
    const { api, heat } = await heldHeat();
    const ronin = place(api.library, 'Ronin (1998)/Ronin.mp4');
    await syncToEnd(api.baseUrl);

    const response = await editFilm(api, heat, [['videoPath', ronin]]);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('Ronin already plays this file.');
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
    expect(leftOut(api)).toEqual([]);
  });

  it('links a copied film to its original, leaving neither out', async () => {
    const api = await freshApi();
    const original = place(api.library, HEAT);
    copiedIn(api, api.storage.libraryFolders()[0], [HEAT]);

    const response = await editFilm(api, movieNamed(api, 'Heat'), [
      ['videoPath', original],
    ]);

    expect(response.status).toBe(200);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
    expect(leftOut(api)).toEqual([]);
  });
});

describe('episode files by their paths', () => {
  it('links an episode added from inside a linked folder', async () => {
    const { api, id, held } = await heldTidewater();
    const third = place(api.library, THIRD);

    const response = await editShow(api, id, [
      ...held.map(heldEpisode),
      pickedEpisode(3, third),
    ]);

    expect(response.status).toBe(200);
    expect(api.storage.listEpisodes(id).map(linkOf)).toEqual(
      [PILOT, SECOND, THIRD].map((path) => [api.folderId, path])
    );
  });

  it('refuses one outside every linked folder, writing nothing', async () => {
    const { api, id, held } = await heldTidewater();
    const outside = place(
      join(api.library, '..', 'Downloads'),
      'Tidewater.S01E03.mp4'
    );

    const response = await editShow(api, id, [
      heldEpisode(held[0]),
      pickedEpisode(3, outside),
    ]);

    expect(response.status).toBe(400);
    expect(api.storage.listEpisodes(id)).toEqual(held);
    expect(leftOut(api)).toEqual([]);
  });

  it('refuses one another title plays, naming it', async () => {
    const { api, id, held } = await heldTidewater();
    const heat = place(api.library, HEAT);
    await syncToEnd(api.baseUrl);

    const response = await editShow(api, id, [
      ...held.map(heldEpisode),
      pickedEpisode(3, heat),
    ]);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('Heat already plays this file.');
    expect(api.storage.listEpisodes(id)).toEqual(held);
  });

  it('forgets that an episode taken back was left out', async () => {
    const { api, id, held } = await heldTidewater();
    await editShow(api, id, [heldEpisode(held[0])]);
    expect(leftOut(api)).toEqual([SECOND]);

    const response = await editShow(api, id, [
      heldEpisode(held[0]),
      pickedEpisode(2, join(api.library, SECOND)),
    ]);

    expect(response.status).toBe(200);
    expect(leftOut(api)).toEqual([]);
  });

  it('does not leave out an episode removed and picked again in one edit', async () => {
    const { api, id, held } = await heldTidewater();

    const response = await editShow(api, id, [
      heldEpisode(held[0]),
      pickedEpisode(2, join(api.library, SECOND)),
    ]);

    expect(response.status).toBe(200);
    expect(api.storage.listEpisodes(id).map(linkOf)).toEqual(
      [PILOT, SECOND].map((path) => [api.folderId, path])
    );
    expect(leftOut(api)).toEqual([]);
  });

  it('leaves out the video a held episode’s new one replaces', async () => {
    const { api, id, held } = await heldTidewater();
    const recut = 'Tidewater (2018)/Season 01/Tidewater.S01E02.Recut.mp4';
    const picked = { ...held[1], videoPath: place(api.library, recut) };

    const response = await editShow(api, id, [
      heldEpisode(held[0]),
      heldEpisode(picked),
    ]);

    expect(response.status).toBe(200);
    expect(api.storage.listEpisodes(id).map(linkOf)).toEqual(
      [PILOT, recut].map((path) => [api.folderId, path])
    );
    expect(leftOut(api)).toEqual([SECOND]);
  });
});

describe('no route takes a video’s bytes', () => {
  const bytes = () => new File([new Uint8Array(mp4Of(60))], 'Heat.4K.mp4');
  const episode: Part = [
    'episode',
    JSON.stringify({ season: 1, number: 9, subtitleLanguages: [] }),
  ];

  it('refuses them on a film’s edit, storing nothing', async () => {
    const { api, heat } = await heldHeat();
    const before = readdirSync(api.media, { recursive: true });

    const response = await editFilm(api, heat, [['video', bytes()]]);

    expect(response.status).toBe(400);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
    expect(readdirSync(api.media, { recursive: true })).toEqual(before);
  });

  it('refuses them on a show’s edit, storing nothing', async () => {
    const { api, id, held } = await heldTidewater();
    const before = readdirSync(api.media, { recursive: true });

    const response = await editShow(api, id, [
      ...held.map(heldEpisode),
      episode,
      ['episodeVideo', bytes()],
    ]);

    expect(response.status).toBe(400);
    expect(api.storage.listEpisodes(id)).toEqual(held);
    expect(readdirSync(api.media, { recursive: true })).toEqual(before);
  });

  it.each<['no-video' | 'unplaced', string, Part[]]>([
    ['no-video', 'film', [['video', bytes()]]],
    ['unplaced', 'show', [episode, ['episodeVideo', bytes()]]],
  ])(
    'refuses them on the Resolve of a %s Problem, a %s’s, storing nothing',
    async (kind, _of, video) => {
      const api = await freshApi(kind);
      const body = new FormData();
      body.append('title', 'Heat');
      for (const [name, value] of video) {
        body.append(name, value);
      }

      const response = await postResolve(api.baseUrl, body);

      expect(response.status).toBe(400);
      expect(filmTitles(api)).toEqual([]);
      expect(readdirSync(api.media)).toEqual([]);
    }
  );
});

describe('a title an older version copied in', () => {
  it('does not play, and its film, its page and its copy stay', async () => {
    const api = await freshApi();
    place(api.library, HEAT);
    const id = copiedIn(api, api.storage.libraryFolders()[0], [HEAT]);
    const { videoPath } = movieNamed(api, 'Heat');

    const stream = await fetch(`${api.baseUrl}/api/movies/${id}/stream`);
    const page = await fetch(`${api.baseUrl}/api/movies/${id}`);

    expect(stream.status).toBe(404);
    expect(page.status).toBe(200);
    expect((await titles(api)).movies.map((film) => film.title)).toEqual([
      'Heat',
    ]);
    expect(existsSync(join(api.media, videoPath))).toBe(true);
  });

  it('plays none of a show’s episodes, and its rows stay', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    const id = copiedIn(api, api.storage.libraryFolders()[0], [PILOT]);
    const [pilot] = api.storage.listEpisodes(id);

    const stream = await fetch(
      `${api.baseUrl}/api/episodes/${pilot.id}/stream`
    );
    const page = await fetch(`${api.baseUrl}/api/series/${id}`);

    expect(stream.status).toBe(404);
    expect(page.status).toBe(200);
    expect(existsSync(join(api.media, pilot.videoPath))).toBe(true);
  });

  it('ends a sync of the same film in a linked folder as one title, linked', async () => {
    const api = await freshApi();
    place(api.library, HEAT);
    const id = copiedIn(api, api.storage.libraryFolders()[0], [HEAT]);

    const run = await syncToEnd(api.baseUrl);

    expect(run.problems).toEqual([]);
    expect(filmTitles(api)).toEqual(['Heat']);
    expect(movieNamed(api, 'Heat').id).toBe(id);
    expect(linkOf(movieNamed(api, 'Heat'))).toEqual([api.folderId, HEAT]);
  });

  it('ends a sync of the same show in a linked folder as one show, still missing', async () => {
    const api = await freshApi();
    place(api.library, PILOT);
    place(api.library, SECOND);
    copiedIn(api, api.storage.libraryFolders()[0], [PILOT, SECOND]);

    const run = await syncToEnd(api.baseUrl);

    expect((await titles(api)).series.map((show) => show.title)).toEqual([
      'Tidewater',
    ]);
    expect(run.problems).toMatchObject([
      { kind: 'missing', title: 'Tidewater' },
    ]);
  });
});
