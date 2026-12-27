// @vitest-environment node
//
// 94, Library sync, Phase 4 (issue #914): the sync's routes.
//
// - `POST /api/sync { source: 'folders' }`: `201` with the first snapshot,
//   `400` with no folder listed or a source it doesn't know, `409` while a
//   sync or an import runs;
// - `GET /api/sync/current` and `GET /api/sync/last`: `200`, the run or `null`;
// - an import answers `409` during a sync, and so does `POST /api/reset`,
//   which erases nothing;
// - the old Folder scan's route is gone (issue #922).
//
// - the presses on a run's Problems, under `/api/sync/problems/` (issue
//   #916): `dismiss` and `import-guessed` answer the run, the others `204`,
//   and an id that is not there is a `404`.
//
// - `GET /api/sync/problems/:id` and its `resolve` (issue #917): what the Movie
//   form opens on, and its save. The import's own answers, but over the folders
//   listed now, and `409` for a video a held title already plays.
//
// - `match` and `search` (issue #918): a TMDB match picked, `204`, and a title
//   searched for, `200` with the Problem redrawn.
//
// A real listener over a real `:memory:` library, composed as `main.ts` does.

import express from 'express';
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import type { TmdbClient } from '../enrichment/tmdbClient/tmdbClient';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia, type Media } from '../media/createMedia/createMedia';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSync } from '../sync/createSync/createSync';
import {
  fakeTmdb,
  TMDB_KEY,
  tmdbMovieDetail,
  tmdbMovieResult,
} from '../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { FIXTURE_VIDEO } from '../test-support/fixtureVideo/fixtureVideo';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { heldCopy } from '../test-support/heldCopy/heldCopy';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { libraryFixture } from '../test-support/libraryFixture/libraryFixture';
import { newMovie } from '../test-support/newMovie/newMovie';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import type { Relocate } from '../import-export/createRelocate/createRelocate';
import type { CurrentSync, ImportProblemDetail, ProblemKind } from '@/types';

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

interface Api {
  baseUrl: string;
  storage: LibraryStorage;
  /** The film fixture's folder, not listed yet, and the sheet beside it. */
  films: string;
  sheet: string;
}

function freshApi(
  seam: (real: Media) => Media = (real) => real,
  relocateOver: (storage: LibraryStorage) => Relocate = idleRelocate,
  syncClient: TmdbClient = offlineTmdb()
): Api {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  const sandbox = sandboxRoot('familyflix-sync-api-');
  const mediaPath = join(sandbox, 'media');
  mkdirSync(mediaPath);
  const { root, sheet } = libraryFixture(sandbox);

  const media = createMedia(mediaPath, unfittedArt());
  // A reset takes an uploaded component back, which the fixed slot refuses.
  const slot = { ...fixedSlot(null), remove: () => ({ ok: true }) as const };
  const playback = createPlayback(mediaPath, slot, folderPathIn(storage));
  const layoutFill = idleLayoutFill();
  const importer = createImporter({
    storage,
    media: seam(media),
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill,
    frameFill: idleFrameFill(),
  });

  // Two of them: the routes' own, for a Fetch details, and the sync's.
  const enrichmentOf = (client: TmdbClient) =>
    createEnrichment({
      storage,
      client,
      media,
      playback,
      layoutFill,
    });

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      mediaPath,
      playback,
      media,
      importer,
      enrichmentOf(offlineTmdb()),
      layoutFill,
      idleFrameFill(),
      relocateOver(storage),
      idleClipSweep(),
      createSync({ storage, importer, enrichment: enrichmentOf(syncClient) })
    )
  );
  const server = app.listen(0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, storage, films: root, sheet };
}

const post = (api: Api, path: string, body: unknown = {}) =>
  fetch(`${api.baseUrl}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

async function read<T>(api: Api, path: string): Promise<T> {
  const response = await fetch(`${api.baseUrl}/api${path}`);
  expect(response.status).toBe(200);
  return (await response.json()) as T;
}

const startSync = (api: Api) => post(api, '/sync', { source: 'folders' });
const startScan = (api: Api) =>
  post(api, '/library-folders/scan', {
    enrich: false,
    mode: 'link',
    scope: 'all',
  });
const startImport = (api: Api) =>
  post(api, '/sync', { source: 'sheet', sheetPath: api.sheet });

async function until(ended: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await ended())) {
    if (Date.now() > deadline) {
      throw new Error('the run never ended');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const untilSynced = (api: Api) =>
  until(
    async () =>
      (await read<CurrentSync | null>(api, '/sync/current'))?.phase ===
      'finished'
  );
/** The cancel has reached the server: what it holds may be let go. */
const untilCancelled = (api: Api) =>
  until(
    async () =>
      (await read<CurrentSync | null>(api, '/sync/current'))?.phase ===
      'cancelled'
  );

/** A refusal: its status, and a sentence to draw. */
async function expectRefused(
  response: Response,
  status: number
): Promise<void> {
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({
    error: expect.stringMatching(/^\S.*\.$/),
  });
}

describe('POST /api/sync', () => {
  it('answers 201 with the first snapshot, and the run goes on by itself', async () => {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);

    const response = await startSync(api);

    expect(response.status).toBe(201);
    const first = (await response.json()) as CurrentSync;
    expect(first).toMatchObject({
      source: 'folders',
      phase: 'first',
      total: null,
    });
    await untilSynced(api);
    const current = await read<CurrentSync>(api, '/sync/current');
    expect(current).toMatchObject({ id: first.id, added: 2, done: 2 });
    expect(await read(api, '/sync/last')).toEqual(current);
  });

  it('answers 400 with a sentence when no folder is listed', async () => {
    const api = freshApi();

    await expectRefused(await startSync(api), 400);

    expect(await read(api, '/sync/current')).toBeNull();
  });

  it.each([{}, { source: 'elsewhere' }])(
    'answers 400 for a body it cannot read: %j',
    async (body) => {
      const api = freshApi();
      api.storage.addLibraryFolder(api.films);

      expect((await post(api, '/sync', body)).status).toBe(400);
      expect(await read(api, '/sync/current')).toBeNull();
    }
  );
});

describe('the old Folder scan', () => {
  it('is gone: its route answers 404 and starts nothing', async () => {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);

    const response = await startScan(api);

    expect(response.status).toBe(404);
    expect((await fetch(`${api.baseUrl}/api/import/current`)).status).toBe(404);
    expect(api.storage.listMovies({ sort: 'a-z' })).toEqual([]);
  });
});

describe('the old import’s routes', () => {
  it.each([
    ['POST', '/import'],
    ['GET', '/import/current'],
    ['POST', '/import/current/cancel'],
    ['POST', '/import/current/problems/dismiss'],
    ['POST', '/import/current/problems/import-guessed'],
    ['GET', '/import/current/problems/PROBLEM'],
    ['DELETE', '/import/current/problems/PROBLEM'],
    ['POST', '/import/current/problems/PROBLEM/apply'],
    ['POST', '/import/current/problems/PROBLEM/pick'],
    ['POST', '/import/current/problems/PROBLEM/import'],
    ['POST', '/import/current/problems/PROBLEM/take-out'],
    ['POST', '/import/current/problems/PROBLEM/resolve'],
  ])('%s %s is gone', async (method, path) => {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);

    const response = await fetch(`${api.baseUrl}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'POST' ? '{}' : undefined,
    });

    expect(response.status).toBe(404);
    // Express's own page for no route, not a handler's sentence.
    expect(response.headers.get('content-type')).toMatch(/^text\/html/);
  });
});

describe('the hand adds’ routes', () => {
  /** A whole form body, `video` the slot its picked film travels in. */
  const added = (video: string, fields: Record<string, string> = {}) => {
    const body = new FormData();
    body.append('mode', 'copy');
    body.append('title', 'Heat');
    for (const [name, value] of Object.entries(fields)) {
      body.append(name, value);
    }
    body.append(video, new File([readFileSync(FIXTURE_VIDEO)], 'heat.mp4'));
    return body;
  };

  it('are gone: a film posted answers 404 and adds nothing', async () => {
    const api = freshApi();

    const response = await fetch(`${api.baseUrl}/api/movies`, {
      method: 'POST',
      body: added('video'),
    });

    expect(response.status).toBe(404);
    expect(api.storage.listMovies({ sort: 'a-z' })).toEqual([]);
  });

  it('are gone: a show posted answers 404 and adds nothing', async () => {
    const api = freshApi();

    const response = await fetch(`${api.baseUrl}/api/series`, {
      method: 'POST',
      body: added('episodeVideo', {
        episode: JSON.stringify({ season: 1, number: 1 }),
      }),
    });

    expect(response.status).toBe(404);
    expect(api.storage.getSeriesHome().series).toEqual([]);
  });

  it.each([
    ['show-folder', 'path'],
    ['film-folder', 'video'],
  ])('are gone: GET /api/%s answers 404', async (route, name) => {
    const api = freshApi();
    const query = new URLSearchParams({
      [name]: join(api.films, 'Die Hard (1988)', 'Die.Hard.1988.1080p.mp4'),
    });

    const response = await fetch(`${api.baseUrl}/api/${route}?${query}`);

    expect(response.status).toBe(404);
  });
});

describe('POST /api/sync: a drive that came back under another letter', () => {
  it('is looked for first, so the run reads its folder where it is now', async () => {
    const films: string[] = [];
    const api = freshApi(undefined, (storage) => ({
      lookForMoved: async () => {
        const [folder] = storage.libraryFolders();
        storage.relocateLibraryFolder(folder.id, films[0]);
      },
    }));
    films.push(api.films);
    api.storage.addLibraryFolder(`${api.films}-before`);

    await startSync(api);
    await untilSynced(api);

    expect(await read(api, '/sync/current')).toMatchObject({
      added: 2,
      unreachable: [],
    });
  });

  it('is not looked for while a run is live', async () => {
    const hold = heldCopy('poster.png');
    let looks = 0;
    const api = freshApi(hold.seam, () => ({
      lookForMoved: async () => {
        looks += 1;
      },
    }));
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    expect((await startSync(api)).status).toBe(409);

    expect(looks).toBe(1);
    hold.release();
    await untilSynced(api);
  });
});

describe('GET /api/sync/current and /api/sync/last', () => {
  it('answer null when nothing has run', async () => {
    const api = freshApi();

    expect(await read(api, '/sync/current')).toBeNull();
    expect(await read(api, '/sync/last')).toBeNull();
  });
});

describe('one run at a time, whichever way it was started', () => {
  it.each([
    ['a sync', startSync],
    ['an import', startImport],
  ])('refuses %s during a sync with 409', async (_name, start) => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    expect((await startSync(api)).status).toBe(201);
    await hold.reached;

    await expectRefused(await start(api), 409);

    hold.release();
    await untilSynced(api);
    expect(await read(api, '/sync/current')).toMatchObject({ added: 2 });
  });

  it('refuses a sync during an import with 409', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    expect((await startImport(api)).status).toBe(201);
    await hold.reached;

    await expectRefused(await startSync(api), 409);

    expect(await read(api, '/sync/current')).toMatchObject({
      source: 'sheet',
    });
    hold.release();
    await untilSynced(api);
  });
});

describe('the busy sentence names the run that is live', () => {
  const START_WHEN_IT_FINISHES =
    'A sync is running. Start the import when it finishes.';

  it.each([
    ['a sync', startSync, 'A sync is already running.', START_WHEN_IT_FINISHES],
    [
      'an import',
      startImport,
      'An import is already running.',
      'An import is already running.',
    ],
  ])('during %s', async (_name, live, toSync, toImport) => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await live(api);
    await hold.reached;

    expect(await (await startSync(api)).json()).toEqual({ error: toSync });
    expect(await (await startImport(api)).json()).toEqual({ error: toImport });

    hold.release();
    await untilSynced(api);
  });
});

describe('POST /api/sync/current/cancel', () => {
  it('answers 204, the run cancelled until the next start and never the last', async () => {
    const tmdb = fakeTmdb();
    const api = freshApi(undefined, undefined, tmdb);
    api.storage.setTmdbKey(TMDB_KEY);
    api.storage.addLibraryFolder(api.films);
    const held = tmdb.hold('searchMovie');
    await startSync(api);
    await held.reached;

    const cancelled = post(api, '/sync/current/cancel');
    await untilCancelled(api);
    held.release();
    expect((await cancelled).status).toBe(204);

    expect(await read(api, '/sync/current')).toMatchObject({
      phase: 'cancelled',
      cancelledIn: 'second',
    });
    expect(await read(api, '/sync/last')).toBeNull();
    expect((await startSync(api)).status).toBe(201);
    await untilSynced(api);
  });

  it('answers 204 with no run to cancel', async () => {
    const api = freshApi();

    expect((await post(api, '/sync/current/cancel')).status).toBe(204);
    expect(await read(api, '/sync/current')).toBeNull();
  });
});

describe('POST /api/reset during a sync', () => {
  it('answers 409 and erases nothing, and is taken once the sync ends', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    const refused = await post(api, '/reset');

    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({
      error: 'A sync is running. Stop it before erasing everything.',
    });
    expect(api.storage.libraryFolders()).toHaveLength(1);
    hold.release();
    await untilSynced(api);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);
    expect((await post(api, '/reset')).status).toBe(204);
    // What the sync was about is erased, so it is forgotten.
    expect(await read(api, '/sync/current')).toBeNull();
    expect(await read(api, '/sync/last')).toBeNull();
  });
});

describe('while a sync fetches details, its walk through', () => {
  it('refuses every other start and a reset, as during the walk', async () => {
    const tmdb = fakeTmdb();
    const api = freshApi(undefined, undefined, tmdb);
    api.storage.setTmdbKey(TMDB_KEY);
    api.storage.addLibraryFolder(api.films);
    const held = tmdb.hold('searchMovie');
    await startSync(api);
    await held.reached;
    expect(await read(api, '/sync/current')).toMatchObject({ phase: 'second' });

    for (const start of [startSync, startImport]) {
      await expectRefused(await start(api), 409);
    }
    expect((await post(api, '/reset')).status).toBe(409);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);

    held.release();
    await untilSynced(api);
    expect((await post(api, '/reset')).status).toBe(204);
  });
});

describe('the presses under /api/sync/problems', () => {
  /** A finished sync whose one Problem is _Amelie_, its video gone. */
  async function apiInReview() {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await untilSynced(api);
    rmSync(join(api.films, 'Amelie (2001)'), { recursive: true });
    const { id: before } = await read<CurrentSync>(api, '/sync/current');
    await startSync(api);
    await until(async () => {
      const run = await read<CurrentSync | null>(api, '/sync/current');
      return run?.id !== before && run?.phase === 'finished';
    });
    const { problems } = await read<CurrentSync>(api, '/sync/current');
    expect(problems).toHaveLength(1);
    return { api, id: problems[0].id };
  }

  it('dismiss answers the run without the Problems it named, passing over one not there', async () => {
    const { api, id } = await apiInReview();

    const response = await post(api, '/sync/problems/dismiss', {
      ids: ['gone', id],
    });

    expect(response.status).toBe(200);
    const run = await response.json();
    expect(run).toMatchObject({ raised: 1, problems: [] });
    expect(await read(api, '/sync/current')).toEqual(run);
    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(2);
  });

  it('take-out answers 204, the film out and the Problem settled', async () => {
    const { api, id } = await apiInReview();

    expect((await post(api, `/sync/problems/${id}/take-out`)).status).toBe(204);

    expect(api.storage.listMovies({ sort: 'a-z' })).toHaveLength(1);
    expect(await read(api, '/sync/last')).toMatchObject({ problems: [] });
  });

  it.each([
    ['take-out', {}],
    ['apply', { choices: { year: 'sheet' } }],
    ['pick', { folder: 'E:\\Movies\\Heat' }],
    ['import', {}],
  ])(
    '%s answers 404 with a sentence for one not there',
    async (press, body) => {
      const { api } = await apiInReview();

      const response = await post(api, `/sync/problems/gone/${press}`, body);

      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        error: expect.any(String),
      });
    }
  );

  it('import-guessed answers the run, passing over what is no guess', async () => {
    const { api, id } = await apiInReview();

    const response = await post(api, '/sync/problems/import-guessed', {
      ids: [id],
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ problems: [{ id }] });
  });

  it.each(['dismiss', 'import-guessed'])(
    '%s answers 400 for a body with no ids, and 404 with no run',
    async (press) => {
      const api = freshApi();

      await expectRefused(await post(api, `/sync/problems/${press}`), 400);
      const response = await post(api, `/sync/problems/${press}`, {
        ids: ['gone'],
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        error: expect.any(String),
      });
    }
  );
});

describe('a Resolve under /api/sync/problems', () => {
  const FILM = 'Northwind (1990)';
  const SHOW = 'Lighthouse Keepers (2019)';
  const CUT = `${FILM}/Cut A.mp4`;
  const BONUS = `${SHOW}/Season 01/Bonus One.mp4`;

  /**
   * A finished sync that could settle neither a film of two videos nor a show
   * whose one video has no number.
   */
  async function apiToResolve(tmdb: TmdbClient = offlineTmdb()) {
    const api = freshApi(undefined, undefined, tmdb);
    api.storage.setTmdbKey(TMDB_KEY);
    const put = (path: string) => {
      mkdirSync(join(api.films, path, '..'), { recursive: true });
      cpSync(FIXTURE_VIDEO, join(api.films, path));
    };
    put(CUT);
    put(`${FILM}/Cut B.mp4`);
    put(BONUS);
    const folder = api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await untilSynced(api);
    const { problems } = await read<CurrentSync>(api, '/sync/last');
    expect(problems.map(({ kind }) => kind).sort()).toEqual([
      'no-video',
      'unplaced',
    ]);
    const idOf = (kind: string) =>
      problems.find((problem) => problem.kind === kind)?.id ?? '';
    return { api, folder, film: idOf('no-video'), show: idOf('unplaced') };
  }

  const resolveWith = (
    api: Api,
    id: string,
    fields: Record<string, string>
  ) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) {
      body.append(name, value);
    }
    return fetch(`${api.baseUrl}/api/sync/problems/${id}/resolve`, {
      method: 'POST',
      body,
    });
  };

  const saveFilm = (api: Api, id: string, videoPath = join(api.films, CUT)) =>
    resolveWith(api, id, { title: 'Northwind', year: '1990', videoPath });

  const saveShow = (api: Api, id: string) =>
    resolveWith(api, id, {
      title: 'Lighthouse Keepers',
      year: '2019',
      episode: JSON.stringify({
        season: 1,
        number: 1,
        title: 'Bonus One',
        subtitleLanguages: [],
        videoPath: join(api.films, BONUS),
      }),
    });

  const titles = (api: Api) => [
    ...api.storage.listMovies({ sort: 'a-z' }).map(({ title }) => title),
    ...api.storage.getSeriesHome().series.map(({ title }) => title),
  ];

  const left = async (api: Api) =>
    (await read<CurrentSync>(api, '/sync/last')).problems.map(({ id }) => id);

  it('reads what was found, and 404 for a Problem not there', async () => {
    const { api, film } = await apiToResolve();

    const detail = await read<ImportProblemDetail>(
      api,
      `/sync/problems/${film}`
    );

    expect(detail).toMatchObject({
      id: film,
      kind: 'no-video',
      row: { title: 'Northwind' },
      folder: join(api.films, FILM),
      files: {
        videos: [join(api.films, CUT), join(api.films, FILM, 'Cut B.mp4')],
      },
    });
    const gone = await fetch(`${api.baseUrl}/api/sync/problems/gone`);
    expect(gone.status).toBe(404);
    expect((await saveFilm(api, 'gone')).status).toBe(404);
  });

  it('links the film saved, settles its Problem and fetches it no details', async () => {
    // It knows the two films beside them, so neither is a match to settle.
    const tmdb = fakeTmdb({
      searches: {
        Amelie: [tmdbMovieResult(194, 'Amelie', 2001)],
        'Die Hard': [tmdbMovieResult(562, 'Die Hard', 1988)],
      },
      movies: [
        tmdbMovieDetail(194, 'Amelie', 2001),
        tmdbMovieDetail(562, 'Die Hard', 1988),
      ],
    });
    const { api, folder, film, show } = await apiToResolve(tmdb);
    const asked = tmdb.searchMovie.mock.calls.length;
    expect(asked).toBeGreaterThan(0);

    const response = await saveFilm(api, film);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ title: 'Northwind' });
    expect(titles(api)).toContain('Northwind');
    expect(api.storage.titleHolding(folder.id, CUT)).toMatchObject({
      kind: 'movie',
    });
    expect(await left(api)).toEqual([show]);
    expect(await read(api, '/sync/current')).toMatchObject({
      phase: 'finished',
      problems: [{ id: show }],
    });
    expect(tmdb.searchMovie).toHaveBeenCalledTimes(asked);
  });

  it('links the show saved, and settles its Problem', async () => {
    const { api, folder, film, show } = await apiToResolve();

    expect((await saveShow(api, show)).status).toBe(201);

    expect(titles(api)).toContain('Lighthouse Keepers');
    expect(api.storage.titleHolding(folder.id, BONUS)).toMatchObject({
      kind: 'series',
    });
    expect(await left(api)).toEqual([film]);
  });

  it('joins an episode that failed to the show already held', async () => {
    const { api, folder, show } = await apiToResolve();
    expect((await saveShow(api, show)).status).toBe(201);
    const late = `${SHOW}/Season 01/Lighthouse Keepers S01E02.mp4`;
    cpSync(FIXTURE_VIDEO, join(api.films, late));
    vi.spyOn(api.storage, 'addEpisode').mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    await startSync(api);
    await untilSynced(api);
    const { problems } = await read<CurrentSync>(api, '/sync/last');
    const failed = problems.find(({ kind }) => kind === 'failed');
    expect(failed?.seriesId).toBeDefined();

    const response = await resolveWith(api, failed?.id ?? '', {
      title: 'Lighthouse Keepers',
      episode: JSON.stringify({
        season: 1,
        number: 2,
        subtitleLanguages: [],
        videoPath: join(api.films, late),
      }),
    });

    expect(response.status).toBe(201);
    expect(api.storage.titleHolding(folder.id, late)).toMatchObject({
      kind: 'series',
      id: failed?.seriesId,
    });
    expect(await left(api)).not.toContain(failed?.id);
  });

  it.each([
    ['film', CUT, saveFilm],
    ['show', BONUS, saveShow],
  ] as const)(
    'refuses a %s whose video a held title already plays, adding nothing',
    async (which, videoPath, save) => {
      const { api, folder, film, show } = await apiToResolve();
      api.storage.addMovie(
        newMovie({ title: 'Heat', videoPath, videoFolderId: folder.id })
      );
      const before = titles(api);

      const response = await save(api, which === 'film' ? film : show);

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: 'Heat already plays this file.',
      });
      expect(titles(api)).toEqual(before);
      expect((await left(api)).sort()).toEqual([film, show].sort());
    }
  );

  it.each([
    ['film', saveFilm],
    ['show', saveShow],
  ] as const)(
    'refuses a %s found where its folder is listed no more',
    async (which, save) => {
      const { api, folder, film, show } = await apiToResolve();
      const elsewhere = join(api.films, '..', 'Elsewhere');
      mkdirSync(elsewhere);
      api.storage.relocateLibraryFolder(folder.id, elsewhere);
      const before = titles(api);

      const response = await save(api, which === 'film' ? film : show);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: 'That file is not under a library folder.',
      });
      expect(titles(api)).toEqual(before);
      expect((await left(api)).sort()).toEqual([film, show].sort());
    }
  );

  it('takes a video in a folder listed since the sync, linked there', async () => {
    const { api, film } = await apiToResolve();
    const since = join(api.films, '..', 'Since');
    mkdirSync(join(since, FILM), { recursive: true });
    cpSync(FIXTURE_VIDEO, join(since, CUT));
    const added = api.storage.addLibraryFolder(since);

    const response = await saveFilm(api, film, join(since, CUT));

    expect(response.status).toBe(201);
    expect(api.storage.titleHolding(added.id, CUT)).not.toBeNull();
  });
});

describe('a row only a spreadsheet raises, settled under /api/sync/problems', () => {
  /**
   * An import in review: Die Hard in two folders, so `ambiguous`, one of them
   * of two videos; and Ironwood, which no row names.
   */
  async function apiAfterImport() {
    const api = freshApi();
    const more = join(api.films, '..', 'more');
    const place = (...parts: string[]): string => {
      const at = join(...parts);
      mkdirSync(dirname(at), { recursive: true });
      writeFileSync(at, 'a video');
      return at;
    };
    place(more, 'Die Hard (1988)', 'Die Hard.mp4');
    place(more, 'Die Hard (1988)', 'Die Hard (Cut).mp4');
    const video = place(api.films, 'Ironwood (2018)', 'Ironwood.mp4');
    api.storage.addLibraryFolder(api.films);
    api.storage.addLibraryFolder(more);
    expect((await startImport(api)).status).toBe(201);
    await untilSynced(api);

    const problems = async () =>
      (await read<CurrentSync>(api, '/sync/current')).problems;
    const raised = await problems();
    const idOf = (kind: ProblemKind): string => {
      const problem = raised.find((each) => each.kind === kind);
      if (problem === undefined) {
        throw new Error(`no ${kind}: ${JSON.stringify(raised)}`);
      }
      return encodeURIComponent(problem.id);
    };
    const titles = () =>
      api.storage.listMovies({ sort: 'a-z' }).map((movie) => movie.title);
    const kinds = async () => (await problems()).map(({ kind }) => kind);
    return { api, more, video, idOf, titles, kinds };
  }

  it('pick answers 204, the title in from that folder and the Problem settled', async () => {
    const { api, idOf, titles, kinds } = await apiAfterImport();

    const response = await post(
      api,
      `/sync/problems/${idOf('ambiguous')}/pick`,
      { folder: join(api.films, 'Die Hard (1988)') }
    );

    expect(response.status).toBe(204);
    expect(titles()).toContain('Die Hard');
    expect(await kinds()).not.toContain('ambiguous');
  });

  it('pick answers 200 with a folder of two videos as its no-video Problem', async () => {
    const { api, more, idOf, titles, kinds } = await apiAfterImport();

    const response = await post(
      api,
      `/sync/problems/${idOf('ambiguous')}/pick`,
      { folder: join(more, 'Die Hard (1988)') }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      kind: 'no-video',
      title: 'Die Hard',
    });
    expect(titles()).not.toContain('Die Hard');
    expect(await kinds()).toContain('no-video');
  });

  it('pick answers 400 for a folder that is no candidate, the Problem kept', async () => {
    const { api, idOf, titles, kinds } = await apiAfterImport();

    await expectRefused(
      await post(api, `/sync/problems/${idOf('ambiguous')}/pick`, {
        folder: join(api.films, 'Ironwood (2018)'),
      }),
      400
    );

    expect(titles()).not.toContain('Die Hard');
    expect(await kinds()).toContain('ambiguous');
  });

  it('import answers 204, the folder in under its guess and the Problem settled', async () => {
    const { api, idOf, titles, kinds } = await apiAfterImport();

    const response = await post(api, `/sync/problems/${idOf('no-row')}/import`);

    expect(response.status).toBe(204);
    expect(titles()).toContain('Ironwood');
    expect(await kinds()).not.toContain('no-row');
  });

  const resolve = (api: Api, id: string, fields: [string, string | File][]) => {
    const body = new FormData();
    for (const [name, value] of fields) {
      body.append(name, value);
    }
    return fetch(`${api.baseUrl}/api/sync/problems/${id}/resolve`, {
      method: 'POST',
      body,
    });
  };

  it.each(['videoPath', 'posterPath', 'backdropPath'])(
    'a Resolve refuses a %s outside every Library folder with 400, saving nothing',
    async (field) => {
      const { api, video, idOf, titles, kinds } = await apiAfterImport();
      // Not beside the sheet either: its own folder's art is let in.
      const outside = join(sandboxRoot('familyflix-elsewhere-'), 'elsewhere');
      writeFileSync(outside, 'not theirs');
      const fields = new Map([
        ['title', 'Ironwood'],
        ['videoPath', video],
        [field, outside],
      ]);

      await expectRefused(await resolve(api, idOf('no-row'), [...fields]), 400);

      expect(titles()).not.toContain('Ironwood');
      expect(await kinds()).toContain('no-row');
    }
  );

  it.each([
    ['no title', (video: string) => ({ videoPath: video })],
    ['no video', () => ({ title: 'Ironwood' })],
  ])('a Resolve with %s is refused with 400', async (_name, fields) => {
    const { api, video, idOf, titles, kinds } = await apiAfterImport();

    const refusals = [
      await resolve(api, idOf('no-row'), Object.entries(fields(video))),
      // Not the form's encoding at all.
      await post(api, `/sync/problems/${idOf('no-row')}/resolve`, {}),
    ];

    expect(refusals.map(({ status }) => status)).toEqual([400, 400]);

    expect(titles()).not.toContain('Ironwood');
    expect(await kinds()).toContain('no-row');
  });

  it('apply answers 204, the side chosen written and the Problem settled', async () => {
    const { api, kinds } = await apiAfterImport();
    const amelie = api.storage
      .listMovies({ sort: 'a-z' })
      .find((movie) => movie.director === 'Jean-Pierre Jeunet');
    const id = amelie?.id ?? '';
    api.storage.enrichMovie(id, { director: 'Someone Else' });
    expect((await startImport(api)).status).toBe(201);
    await untilSynced(api);
    const differs = (
      await read<CurrentSync>(api, '/sync/current')
    ).problems.find(({ kind }) => kind === 'differs');
    const press = `/sync/problems/${encodeURIComponent(differs?.id ?? '')}/apply`;

    await expectRefused(await post(api, press, { choices: 'sheet' }), 400);
    expect(await kinds()).toContain('differs');
    const response = await post(api, press, {
      choices: { director: 'sheet' },
    });

    expect(response.status).toBe(204);
    expect(api.storage.getMovie(id)?.director).toBe('Jean-Pierre Jeunet');
    expect(await kinds()).not.toContain('differs');
  });

  it('a Resolve links the found video and stores a picked backdrop', async () => {
    const { api, video, idOf } = await apiAfterImport();

    const response = await resolve(api, idOf('no-row'), [
      ['title', 'Ironwood'],
      ['videoPath', video],
      [
        'backdrop',
        new File(['a backdrop'], 'wide.jpg', { type: 'image/jpeg' }),
      ],
    ]);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      videoPath: 'Ironwood (2018)/Ironwood.mp4',
      backdropPath: expect.stringMatching(/\/wide\.jpg$/),
    });
  });
});

describe('the TMDB matches under /api/sync/problems', () => {
  /** A finished sync whose one Problem is _Amelie_, with two matches. */
  async function apiToMatch() {
    const tmdb = fakeTmdb({
      searches: {
        Amelie: [
          tmdbMovieResult(301, 'Amelie', 1963),
          tmdbMovieResult(302, 'Amelie', 2014),
        ],
      },
      movies: [tmdbMovieDetail(302, 'Amelie', 2014)],
    });
    const api = freshApi(undefined, undefined, tmdb);
    api.storage.setTmdbKey(TMDB_KEY);
    rmSync(join(api.films, 'Die Hard (1988)'), { recursive: true });
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await untilSynced(api);
    const { problems } = await read<CurrentSync>(api, '/sync/last');
    expect(problems).toMatchObject([{ kind: 'several' }]);
    return { api, tmdb, id: problems[0].id };
  }

  const problemsLeft = async (api: Api) =>
    (await read<CurrentSync>(api, '/sync/last')).problems;

  it('match answers 204, the details saved and the Problem settled', async () => {
    const { api, id } = await apiToMatch();

    const response = await post(api, `/sync/problems/${id}/match`, {
      tmdbId: 302,
    });

    expect(response.status).toBe(204);
    expect(api.storage.listMovies({ sort: 'a-z' })).toMatchObject([
      { title: 'Amelie', tmdbId: 302 },
    ]);
    expect(await problemsLeft(api)).toEqual([]);
  });

  it('search answers 200 with the Problem as it now stands', async () => {
    const { api, id } = await apiToMatch();

    const response = await post(api, `/sync/problems/${id}/search`, {
      query: 'Nothing Like It',
    });

    expect(response.status).toBe(200);
    const problem = await response.json();
    expect(problem).toMatchObject({ kind: 'none', title: 'Amelie' });
    expect(await problemsLeft(api)).toEqual([problem]);
  });

  it.each([
    ['match', { tmdbId: '302' }, { tmdbId: 302 }],
    ['search', { query: '  ' }, { query: 'Amelie' }],
  ])(
    '%s refuses a bad body, a Problem not there and a TMDB out of reach, each with a sentence',
    async (press, bad, good) => {
      const { api, tmdb, id } = await apiToMatch();
      const before = await problemsLeft(api);
      const method = press === 'match' ? 'movie' : 'searchMovie';
      tmdb.fail(method, tmdb[method].mock.calls.length + 1, 'unreachable');

      const answers = [
        await post(api, `/sync/problems/${id}/${press}`, bad),
        await post(api, `/sync/problems/gone/${press}`, good),
        await post(api, `/sync/problems/${id}/${press}`, good),
      ];

      expect(answers.map(({ status }) => status)).toEqual([400, 404, 503]);
      for (const answer of answers) {
        expect(await answer.json()).toEqual({ error: expect.any(String) });
      }
      expect(await problemsLeft(api)).toEqual(before);
    }
  );
});

// Phase 8 (issue #919): the Last sync stands while the next run goes, but its
// Problems are that run's to raise again, so no press is taken until it ends.
describe('a press on the Last sync’s Problems while a run is live', () => {
  it('is refused with its own sentence, settling nothing', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    const lone = join(api.films, '..', 'Lone');
    mkdirSync(lone);
    cpSync(FIXTURE_VIDEO, join(lone, 'Heat.mp4'));
    api.storage.addLibraryFolder(lone);
    await startSync(api);
    await untilSynced(api);
    const last = await read<CurrentSync>(api, '/sync/last');
    const [{ id }] = last.problems;
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    const form = new FormData();
    form.append('title', 'Heat');
    form.append('videoPath', join(lone, 'Heat.mp4'));
    const press = (name: string, body: unknown) => () =>
      post(api, `/sync/problems/${name}`, body);
    const presses: Record<string, () => Promise<Response>> = {
      dismiss: press('dismiss', { ids: [id] }),
      'import-guessed': press('import-guessed', { ids: [id] }),
      'take-out': press(`${id}/take-out`, {}),
      apply: press(`${id}/apply`, { choices: { director: 'sheet' } }),
      pick: press(`${id}/pick`, { folder: lone }),
      import: press(`${id}/import`, {}),
      match: press(`${id}/match`, { tmdbId: 1 }),
      search: press(`${id}/search`, { query: 'Heat' }),
      resolve: () =>
        fetch(`${api.baseUrl}/api/sync/problems/${id}/resolve`, {
          method: 'POST',
          body: form,
        }),
    };
    const answers: Record<string, unknown> = {};
    for (const [name, send] of Object.entries(presses)) {
      const response = await send();
      answers[name] = [response.status, await response.json().catch(() => '')];
    }
    const during = await read(api, '/sync/last');
    hold.release();
    await untilSynced(api);

    const refusal = [
      409,
      { error: 'A sync is running. Try again when it finishes.' },
    ];
    expect(answers).toEqual(
      Object.fromEntries(Object.keys(presses).map((name) => [name, refusal]))
    );
    expect(during).toEqual(last);
  });
});

/**
 * Phase 10 (issue #921): the folders a run reads stay as they are until it
 * ends, whichever window asks.
 */
describe('the Library folders while a sync is live', () => {
  const remove = (api: Api, path: string) =>
    fetch(`${api.baseUrl}/api/library-folders/${path}`, { method: 'DELETE' });

  it('refuses an add, a remove and a Bring back, and takes them after', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    const other = join(api.films, '..', 'other');
    const another = join(api.films, '..', 'another');
    mkdirSync(other);
    mkdirSync(another);
    const { id } = api.storage.addLibraryFolder(other);
    api.storage.leaveOut([{ folderId: id, videoPath: 'Left out.mkv' }]);
    expect((await startSync(api)).status).toBe(201);
    await hold.reached;

    const refusals = [
      await post(api, '/library-folders', { path: another }),
      await remove(api, id),
      await remove(api, `${id}/left-out`),
    ];
    const listed = api.storage.libraryFolders().length;
    const leftOut = api.storage.leftOut(id).size;
    hold.release();
    await untilSynced(api);

    expect(refusals.map(({ status }) => status)).toEqual([409, 409, 409]);
    expect(
      await Promise.all(refusals.map((refusal) => refusal.json()))
    ).toEqual([
      { error: 'A sync is running. Add the folder when it finishes.' },
      { error: 'A sync is running. Remove the folder when it finishes.' },
      { error: 'A sync is running. Bring them back when it finishes.' },
    ]);
    expect(listed).toBe(2);
    expect(leftOut).toBe(1);
    expect((await remove(api, `${id}/left-out`)).status).toBe(204);
    expect((await remove(api, id)).status).toBe(204);
  });
});

// Phase 12 (issue #924): `{ source: 'sheet', sheetPath }` is an Import from
// spreadsheet, on the sync's own routes.
describe('POST /api/sync from a spreadsheet', () => {
  const startSheet = (api: Api, sheetPath: unknown = api.sheet) =>
    post(api, '/sync', { source: 'sheet', sheetPath });

  it('answers 201 with the first snapshot, and ends as the Last sync', async () => {
    const api = freshApi();
    api.storage.addLibraryFolder(api.films);

    const started = await startSheet(api);

    expect(started.status).toBe(201);
    expect(await started.json()).toMatchObject({
      source: 'sheet',
      phase: 'first',
      sheet: { path: api.sheet },
    });
    await untilSynced(api);
    expect(await read(api, '/sync/last')).toMatchObject({
      source: 'sheet',
      added: 2,
    });
  });

  it.each<[string, (dir: string) => unknown, string]>([
    ['no path', () => ' ', 'Choose a spreadsheet first.'],
    ['no text', () => 7, 'Choose a spreadsheet first.'],
    [
      'a file not there',
      (dir) => join(dir, 'gone.csv'),
      'That spreadsheet could not be found.',
    ],
    [
      'a file it cannot read',
      (dir) => {
        mkdirSync(join(dir, 'folder.csv'));
        return join(dir, 'folder.csv');
      },
      'That spreadsheet could not be read.',
    ],
    [
      'the wrong kind of file',
      (dir) => join(dir, 'notes.txt'),
      'That file isn’t a spreadsheet FamilyFlix can read. Choose an .xlsx or .csv file.',
    ],
    [
      'one with no title column',
      (dir) => {
        writeFileSync(join(dir, 'years.csv'), 'Year,Genres\n1995,Drama\n');
        return join(dir, 'years.csv');
      },
      'The spreadsheet has no title column.',
    ],
  ])(
    'refuses %s in one sentence, starting nothing',
    async (_what, pathIn, error) => {
      const api = freshApi();
      api.storage.addLibraryFolder(api.films);

      const response = await startSheet(api, pathIn(join(api.films, '..')));

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error });
      expect(await read(api, '/sync/current')).toBeNull();
    }
  );

  it('answers 400 with a sentence when no folder is listed', async () => {
    const api = freshApi();

    const response = await startSheet(api);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: 'Link a folder first.',
    });
  });

  it('is refused while a sync runs, in its sentence', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    await startSync(api);
    await hold.reached;

    const response = await startSheet(api);

    hold.release();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: 'A sync is running. Start the import when it finishes.',
    });
    await untilSynced(api);
  });

  it('refuses a sync, a press, a folder and a reset while it runs, each naming the import', async () => {
    const hold = heldCopy('poster.png');
    const api = freshApi(hold.seam);
    api.storage.addLibraryFolder(api.films);
    expect((await startSheet(api)).status).toBe(201);
    await hold.reached;

    const answers: Record<string, unknown> = {};
    for (const [name, sent] of Object.entries({
      sync: startSync(api),
      import: startSheet(api),
      press: post(api, '/sync/problems/dismiss', { ids: ['any'] }),
      folder: post(api, '/library-folders', { path: join(api.films, '..') }),
      reset: post(api, '/reset'),
    })) {
      const response = await sent;
      answers[name] = [response.status, await response.json()];
    }
    hold.release();
    await untilSynced(api);

    const naming = (rest: string) => [
      409,
      { error: expect.stringMatching(new RegExp(`^An import is ${rest}`)) },
    ];
    expect(answers).toEqual({
      sync: naming('already running\\.$'),
      import: naming('already running\\.$'),
      press: naming('running\\. Try again when it finishes\\.$'),
      folder: naming('running\\. .* when it finishes\\.$'),
      reset: naming('running\\. Stop it before erasing everything\\.$'),
    });
  });
});
