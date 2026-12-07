// @vitest-environment node
//
// 84 — End-to-end tests, Phase 2: "the TMDB origin seam" (issue #786).
//
// `TmdbClientOptions.origin`: a client given a **TMDB origin** asks it for
// every request, every art fetch and the reachability probe. One given none
// asks TMDB's own hosts, which the client's other suites already prove.

import { describe, expect, it, vi } from 'vitest';

import { tmdbOrigin } from '../tmdbOrigin/tmdbOrigin';
import { createTmdbClient } from './tmdbClient';

const V3_KEY = '0123456789abcdef0123456789abcdef';
const LOOPBACK = 'http://127.0.0.1:4567';

type Fetch = typeof fetch;

/** A fake `fetch` answering every request `200` with `body`. */
function answeringWith(body: BodyInit) {
  return vi.fn<Fetch>(() =>
    Promise.resolve(new Response(body, { status: 200 }))
  );
}

/** The URL of the one request a fake saw. */
function onlyUrl(fetchMock: ReturnType<typeof vi.fn<Fetch>>): URL {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [input] = fetchMock.mock.calls[0];
  return new URL(input instanceof Request ? input.url : String(input));
}

describe('tmdbClient: a client given an origin asks it', () => {
  it('for a search', async () => {
    const fetchMock = answeringWith(JSON.stringify({ results: [] }));
    const client = createTmdbClient(fetchMock, {
      origin: tmdbOrigin(LOOPBACK),
    });

    await client.searchMovie(V3_KEY, 'Die Hard', 1988);

    const url = onlyUrl(fetchMock);
    expect(url.origin).toBe(LOOPBACK);
    expect(url.pathname).toBe('/3/search/movie');
  });

  it('for art, under /t/p/original', async () => {
    const fetchMock = answeringWith(new Uint8Array([1, 2, 3]));
    const client = createTmdbClient(fetchMock, {
      origin: tmdbOrigin(LOOPBACK),
    });

    await client.image('/die-hard-poster.jpg');

    const url = onlyUrl(fetchMock);
    expect(url.origin).toBe(LOOPBACK);
    expect(url.pathname).toBe('/t/p/original/die-hard-poster.jpg');
  });

  it('for the reachability probe', async () => {
    const fetchMock = answeringWith('{}');
    const client = createTmdbClient(fetchMock, {
      origin: tmdbOrigin(LOOPBACK),
    });

    await client.reachable();

    expect(onlyUrl(fetchMock).origin).toBe(LOOPBACK);
  });
});
