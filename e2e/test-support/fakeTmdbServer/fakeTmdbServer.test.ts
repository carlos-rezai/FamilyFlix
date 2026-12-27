// @vitest-environment node
//
// 84, End-to-end tests, Phase 4 (issue #788): the **Fake TMDB server**, the
// TMDB an **End-to-end spec**'s app asks. `fakeTmdbServer(script)` listens on
// the loopback at a free port and answers TMDB's own wire JSON from its script:
// movie and TV searches by query, details by id, a season by show and number,
// `/images` answers by path, and art bytes by file path under `/t/p/original`.
// `/3/configuration` answers `200` (the reachability probe), as does
// `/3/authentication` (a key counts as accepted); anything unscripted answers
// TMDB's own `404` body. `calls` lists the paths asked, in order, and `close`
// frees the port.
//
// `e2e/` imports nothing of the app: the paths here are the ones
// `server/src/enrichment/tmdbClient/` asks, written out.

import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import {
  fakeTmdbServer,
  type FakeTmdbScript,
  type FakeTmdbServer,
} from './fakeTmdbServer';

/** TMDB's own answer to a path it has nothing at. */
const TMDB_NOT_FOUND = {
  success: false,
  status_code: 34,
  status_message: 'The resource you requested could not be found.',
};

const dieHardSearch = {
  page: 1,
  results: [
    {
      id: 562,
      title: 'Die Hard',
      original_title: 'Die Hard',
      release_date: '1988-07-15',
      poster_path: '/dieHard.jpg',
      overview: 'An NYPD cop on holiday.',
    },
  ],
  total_pages: 1,
  total_results: 1,
};

const tidewaterSearch = {
  page: 1,
  results: [
    { id: 9001, name: 'Tidewater', first_air_date: '2018-03-01' },
    { id: 9002, name: 'Tidewater', first_air_date: '2018-09-20' },
  ],
  total_pages: 1,
  total_results: 2,
};

const dieHardDetails = {
  id: 562,
  title: 'Die Hard',
  runtime: 132,
  genres: [{ id: 28, name: 'Action' }],
  credits: { cast: [{ name: 'Bruce Willis' }], crew: [] },
};

const tidewaterDetails = {
  id: 9001,
  name: 'Tidewater',
  number_of_seasons: 1,
  credits: { cast: [], crew: [] },
};

const tidewaterSeasonOne = {
  season_number: 1,
  poster_path: '/tidewaterS1.jpg',
  episodes: [{ episode_number: 1, name: 'Low Water' }],
};

const tidewaterSeasonImages = {
  id: 1,
  posters: [{ file_path: '/tidewaterS1.jpg', vote_average: 5.2 }],
};

/** Bytes no text decoding would carry intact. */
const posterBytes = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x80,
  0x7f, 0x00, 0xc3, 0x28, 0xff, 0xd9,
]);

const script: FakeTmdbScript = {
  searchMovie: { 'Die Hard': dieHardSearch },
  searchTv: { Tidewater: tidewaterSearch },
  movie: { 562: dieHardDetails },
  tv: { 9001: tidewaterDetails },
  season: { '9001/1': tidewaterSeasonOne },
  images: { '/3/tv/9001/season/1/images': tidewaterSeasonImages },
  art: { '/dieHard.jpg': posterBytes },
};

const started: FakeTmdbServer[] = [];

async function freshServer(
  given: FakeTmdbScript = script
): Promise<FakeTmdbServer> {
  const server = await fakeTmdbServer(given);
  started.push(server);
  return server;
}

afterEach(async () => {
  for (const server of started.splice(0)) {
    await server.close().catch(() => undefined);
  }
});

/** A GET at `path` (query included) under the fake's origin. */
function ask(server: FakeTmdbServer, path: string): Promise<Response> {
  return fetch(new URL(path, server.origin), {
    headers: { Accept: 'application/json' },
  });
}

function portOf(server: FakeTmdbServer): number {
  return Number(new URL(server.origin).port);
}

describe('fakeTmdbServer', () => {
  it('listens on the loopback with a port, an origin with nothing after it', async () => {
    const server = await freshServer();

    expect(server.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(portOf(server)).toBeGreaterThan(0);
  });

  it.each([
    [
      'a movie search, by query',
      '/3/search/movie?query=Die+Hard&language=en-US&year=1988&api_key=k',
      dieHardSearch,
    ],
    [
      'a TV search, by query',
      '/3/search/tv?query=Tidewater&language=en-US&api_key=k',
      tidewaterSearch,
    ],
    [
      "a movie's details, by id",
      '/3/movie/562?append_to_response=credits&api_key=k',
      dieHardDetails,
    ],
    [
      "a show's details, by id",
      '/3/tv/9001?append_to_response=credits&api_key=k',
      tidewaterDetails,
    ],
    [
      'a season, by show and number',
      '/3/tv/9001/season/1?language=en-US&api_key=k',
      tidewaterSeasonOne,
    ],
    [
      'an /images answer, by path',
      '/3/tv/9001/season/1/images?include_image_language=en%2Cnull&api_key=k',
      tidewaterSeasonImages,
    ],
  ])('answers %s with the scripted JSON', async (_kind, path, expected) => {
    const server = await freshServer();

    const response = await ask(server, path);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
    expect(await response.json()).toEqual(expected);
  });

  it.each([
    ['a movie search for an unscripted query', '/3/search/movie?query=Amelie'],
    ['an unscripted movie', '/3/movie/1'],
    ['an unscripted show', '/3/tv/1'],
    ['an unscripted season', '/3/tv/9001/season/2'],
    ['an unscripted /images path', '/3/tv/9001/images'],
    ['unscripted art', '/t/p/original/missing.jpg'],
    ['a path TMDB has no such thing at', '/3/nothing/here'],
  ])("answers %s with TMDB's own 404 body", async (_kind, path) => {
    const server = await freshServer();

    const response = await ask(server, path);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(TMDB_NOT_FOUND);
  });

  it('answers scripted art byte for byte, under /t/p/original', async () => {
    const server = await freshServer();

    const response = await fetch(
      new URL('/t/p/original/dieHard.jpg', server.origin)
    );

    expect(response.status).toBe(200);
    const body = Buffer.from(await response.arrayBuffer());
    expect(body.equals(posterBytes)).toBe(true);
  });

  it('answers /3/configuration with 200, even with nothing scripted', async () => {
    const server = await freshServer({});

    const response = await ask(server, '/3/configuration');

    expect(response.status).toBe(200);
  });

  it('answers /3/authentication with 200, so any key counts as accepted', async () => {
    const server = await freshServer({});

    const response = await ask(server, '/3/authentication?api_key=k');

    expect(response.status).toBe(200);
  });

  it('lists the paths asked in calls, in order, without their queries', async () => {
    const server = await freshServer();
    expect(server.calls).toEqual([]);

    await ask(server, '/3/configuration');
    await ask(server, '/3/search/movie?query=Die+Hard&api_key=k');
    await ask(server, '/3/movie/1?api_key=k');
    await fetch(new URL('/t/p/original/dieHard.jpg', server.origin));
    await ask(server, '/3/search/movie?query=Die+Hard&api_key=k');

    expect(server.calls).toEqual([
      '/3/configuration',
      '/3/search/movie',
      '/3/movie/1',
      '/t/p/original/dieHard.jpg',
      '/3/search/movie',
    ]);
  });

  it('holds searches and details until released, answering the probe', async () => {
    const server = await freshServer();
    server.hold();

    const answered: string[] = [];
    const asks = [
      '/3/search/movie?query=Die+Hard&api_key=k',
      '/3/movie/562?api_key=k',
    ].map(async (path) => {
      const response = await ask(server, path);
      answered.push(path);
      return (await response.json()) as unknown;
    });
    expect((await ask(server, '/3/configuration')).status).toBe(200);
    await expect.poll(() => server.calls).toHaveLength(3);
    expect(answered).toEqual([]);

    server.release();

    expect(await Promise.all(asks)).toEqual([dieHardSearch, dieHardDetails]);
    expect((await ask(server, '/3/movie/562?api_key=k')).status).toBe(200);
  });

  it('frees its port on close', async () => {
    const server = await freshServer();
    const port = portOf(server);

    await server.close();

    await expect(ask(server, '/3/configuration')).rejects.toThrow();
    const again = createServer();
    await new Promise<void>((resolve, reject) => {
      again.once('error', reject);
      again.listen(port, '127.0.0.1', () => resolve());
    });
    await new Promise<void>((resolve) => again.close(() => resolve()));
  });
});
