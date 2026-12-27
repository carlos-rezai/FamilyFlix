import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * What the **Fake TMDB server** answers: TMDB's own wire JSON, keyed the way
 * the app asks for it. Anything not scripted here answers TMDB's own `404`.
 */
export interface FakeTmdbScript {
  /** `/3/search/movie`, by its `query`. */
  searchMovie?: Record<string, unknown>;
  /** `/3/search/tv`, by its `query`. */
  searchTv?: Record<string, unknown>;
  /** `/3/movie/{id}`, by id. */
  movie?: Record<number, unknown>;
  /** `/3/tv/{id}`, by id. */
  tv?: Record<number, unknown>;
  /** `/3/tv/{id}/season/{n}`, by `'{id}/{n}'`. */
  season?: Record<string, unknown>;
  /** Any `/images` answer, by its whole path (`/3/tv/9001/images`). */
  images?: Record<string, unknown>;
  /** Art bytes under `/t/p/original`, by file path (`/poster.jpg`). */
  art?: Record<string, Buffer>;
}

export interface FakeTmdbServer {
  /** `http://127.0.0.1:<port>`: what `launch({ tmdbOrigin })` takes. */
  origin: string;
  /** Every path asked, in order, without its query. */
  calls: string[];
  /**
   * Holds every search and details answer from here on, so a run asking for
   * them stays live. The probe, a key check and art are still answered.
   */
  hold: () => void;
  /** Answers all that was held, and holds nothing more. */
  release: () => void;
  /** Stops listening and drops every connection, freeing the port. */
  close: () => Promise<void>;
}

/** TMDB's own answer to a path it has nothing at. */
const NOT_FOUND = {
  success: false,
  status_code: 34,
  status_message: 'The resource you requested could not be found.',
};

/** Answered `200` whatever the script: the reachability probe and a key check. */
const BUILT_IN: Record<string, unknown> = {
  '/3/configuration': {
    images: { secure_base_url: 'https://image.tmdb.org/t/p/' },
  },
  '/3/authentication': { success: true },
};

const ART = '/t/p/original';

/** What `hold` holds: a title's search and its details. */
const HOLDABLE = /^\/3\/(search|movie|tv)\//;

type Answer = { json: unknown } | { bytes: Buffer } | null;

function answerFor(script: FakeTmdbScript, url: URL): Answer {
  const path = url.pathname;
  const query = url.searchParams.get('query') ?? '';
  const found = (value: unknown): Answer =>
    value === undefined ? null : { json: value };

  if (path in BUILT_IN) return found(BUILT_IN[path]);
  if (path.startsWith(`${ART}/`)) {
    const bytes = script.art?.[path.slice(ART.length)];
    return bytes === undefined ? null : { bytes };
  }
  if (path.endsWith('/images')) return found(script.images?.[path]);
  if (path === '/3/search/movie') return found(script.searchMovie?.[query]);
  if (path === '/3/search/tv') return found(script.searchTv?.[query]);

  const season = /^\/3\/tv\/(\d+)\/season\/(\d+)$/.exec(path);
  if (season) return found(script.season?.[`${season[1]}/${season[2]}`]);
  const movie = /^\/3\/movie\/(\d+)$/.exec(path);
  if (movie) return found(script.movie?.[Number(movie[1])]);
  const tv = /^\/3\/tv\/(\d+)$/.exec(path);
  if (tv) return found(script.tv?.[Number(tv[1])]);
  return null;
}

function respond(response: ServerResponse, answer: Answer): void {
  if (answer === null) {
    response.writeHead(404, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(NOT_FOUND));
  } else if ('bytes' in answer) {
    response.writeHead(200, { 'Content-Type': 'image/jpeg' });
    response.end(answer.bytes);
  } else {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(answer.json));
  }
}

/**
 * The **Fake TMDB server**: the TMDB an **End-to-end spec**'s app asks,
 * listening on the loopback at a free port and answering from `script`.
 */
export async function fakeTmdbServer(
  script: FakeTmdbScript
): Promise<FakeTmdbServer> {
  const calls: string[] = [];
  let holding = false;
  let held: (() => void)[] = [];
  const release = (): void => {
    holding = false;
    const answers = held;
    held = [];
    for (const answer of answers) answer();
  };
  const server = createServer(
    (request: IncomingMessage, response: ServerResponse) => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      calls.push(url.pathname);
      const answer = () => respond(response, answerFor(script, url));
      if (holding && HOLDABLE.test(url.pathname)) held.push(answer);
      else answer();
    }
  );

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const { port } = server.address() as AddressInfo;

  return {
    origin: `http://127.0.0.1:${port}`,
    calls,
    hold: () => {
      holding = true;
    },
    release,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}
