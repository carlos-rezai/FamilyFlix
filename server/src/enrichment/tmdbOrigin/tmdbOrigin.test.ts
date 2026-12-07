// @vitest-environment node
//
// 84 — End-to-end tests, Phase 2: "the TMDB origin seam" (issue #786).
//
// `tmdbOrigin(value)`: what `FAMILYFLIX_TMDB_ORIGIN` reads as, the **TMDB
// origin** the client asks. Unset or empty is TMDB's own hosts. An `http:`
// origin on `127.0.0.1`, `localhost` or `[::1]`, with a port and nothing
// after it, is that origin, its art under `/t/p/original`. Anything else
// throws, naming the variable, so a bad value fails the server's start.

import { describe, expect, it } from 'vitest';

import { tmdbOrigin } from './tmdbOrigin';

const TMDB_OWN = {
  api: 'https://api.themoviedb.org',
  image: 'https://image.tmdb.org/t/p/original',
};

describe("tmdbOrigin: TMDB's own", () => {
  it("answers TMDB's own hosts when the variable is unset", () => {
    expect(tmdbOrigin(undefined)).toEqual(TMDB_OWN);
  });

  it("answers TMDB's own hosts when the variable is empty", () => {
    expect(tmdbOrigin('')).toEqual(TMDB_OWN);
  });
});

describe('tmdbOrigin: a loopback origin is read', () => {
  it.each([
    ['127.0.0.1', 'http://127.0.0.1:4567'],
    ['localhost', 'http://localhost:4567'],
    ['[::1]', 'http://[::1]:4567'],
  ])('reads %s with a port, its art under /t/p/original', (_host, origin) => {
    expect(tmdbOrigin(origin)).toEqual({
      api: origin,
      image: `${origin}/t/p/original`,
    });
  });
});

describe('tmdbOrigin: anything else is refused', () => {
  it.each([
    ['an https: origin', 'https://127.0.0.1:4567'],
    ['a remote host', 'http://example.com:4567'],
    ['no port', 'http://127.0.0.1'],
    ['a path', 'http://127.0.0.1:4567/tmdb'],
    ['a query', 'http://127.0.0.1:4567?mode=fake'],
  ])('throws on %s, naming the variable', (_shape, value) => {
    expect(() => tmdbOrigin(value)).toThrow(/FAMILYFLIX_TMDB_ORIGIN/);
  });
});
