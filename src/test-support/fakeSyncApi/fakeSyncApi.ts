import type { CurrentSync } from '@/types';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/** What the scripted server holds; a test changes it as the run goes on. */
export interface FakeSyncState {
  current: CurrentSync | null;
  last: CurrentSync | null;
  /** The run the next `POST /api/sync` starts. */
  next: CurrentSync | null;
  /** When set, what `POST /api/sync` answers instead of a run. */
  refusal: { status: number; error: string } | null;
}

/**
 * The sync's three routes over a state the test moves by hand: a press starts
 * `next`, and a finished `current` is the `last` one too. Any other path
 * answers from `wire`, and one that is not there is refused, as a server that
 * can't be reached would be.
 */
export function fakeSyncApi(
  initial: Partial<FakeSyncState> = {},
  wire: Record<string, unknown> = {}
) {
  const state: FakeSyncState = {
    current: null,
    last: null,
    next: null,
    refusal: null,
    ...initial,
  };
  const calls: { path: string; method: string; body: unknown }[] = [];

  const answer = (path: string, method: string): Response | undefined => {
    if (path === '/api/sync/current' && method === 'GET') {
      return okResponse(state.current);
    }
    if (path === '/api/sync/last' && method === 'GET') {
      const finished = state.current?.phase === 'finished';
      return okResponse(finished ? state.current : state.last);
    }
    if (path === '/api/sync' && method === 'POST') {
      if (state.refusal !== null) {
        const { status, error } = state.refusal;
        return {
          ok: false,
          status,
          json: () => Promise.resolve({ error }),
        } as unknown as Response;
      }
      state.current = state.next;
      return createdResponse(state.current);
    }
    return path in wire ? okResponse(wire[path]) : undefined;
  };

  return {
    state,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const [path] = String(input).split('?');
      const method = init?.method ?? 'GET';
      const body: unknown =
        typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ path, method, body });
      const response = answer(path, method);
      return response === undefined
        ? Promise.reject(new Error(`Unexpected request: ${method} ${path}`))
        : Promise.resolve(response);
    },
    /** How often the **Current sync** has been read so far. */
    reads: () =>
      calls.filter(
        ({ path, method }) => path === '/api/sync/current' && method === 'GET'
      ).length,
    /** The body of every start posted so far. */
    starts: () =>
      calls
        .filter(({ path, method }) => path === '/api/sync' && method === 'POST')
        .map(({ body }) => body),
  };
}
