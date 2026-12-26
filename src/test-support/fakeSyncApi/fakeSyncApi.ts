import type {
  Candidate,
  CurrentSync,
  ImportProblemDetail,
  SyncProblem,
} from '@/types';
import {
  createdResponse,
  noContentResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';

/** What the scripted server holds; a test changes it as the run goes on. */
export interface FakeSyncState {
  current: CurrentSync | null;
  last: CurrentSync | null;
  /** The run the next `POST /api/sync` starts. */
  next: CurrentSync | null;
  /** When set, what `POST /api/sync` answers instead of a run. */
  refusal: { status: number; error: string } | null;
  /** When set, what a cancel answers, the run going on. */
  cancelRefusal: { status: number; error: string } | null;
  /** When set, what a press on a **Problem** answers, settling nothing. */
  pressRefusal: { status: number; error: string } | null;
  /** When set, a press on a **Problem** is answered only once it resolves. */
  pressHeld: Promise<void> | null;
  /** What a _Resolve_ reads of each **Problem**, by its id; else a `404`. */
  details: Record<string, ImportProblemDetail>;
  /** What a search on a `none` **Problem** finds; nothing by default. */
  found: Candidate[];
}

const PROBLEMS = '/api/sync/problems/';

const refused = ({ status, error }: { status: number; error: string }) =>
  ({
    ok: false,
    status,
    json: () => Promise.resolve({ error }),
  }) as unknown as Response;

/**
 * The sync's routes over a state the test moves by hand: a press starts
 * `next`, a cancel stops a live `current` where it is, and a finished one is
 * the `last` one too. A press on a
 * **Problem** settles it: the bulk ones answer the run, the others `204`,
 * a resolve the title it added, and a search the Problem as it now stands. Any other path answers from
 * `wire`, and one that is not there is refused, as a server that can't be
 * reached would be.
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
    cancelRefusal: null,
    pressRefusal: null,
    pressHeld: null,
    details: {},
    found: [],
    ...initial,
  };
  const calls: { path: string; method: string; body: unknown }[] = [];

  const settle = (ids: readonly string[]): void => {
    const without = (run: CurrentSync | null) =>
      run === null
        ? null
        : {
            ...run,
            problems: run.problems.filter(({ id }) => !ids.includes(id)),
          };
    state.current = without(state.current);
    state.last = without(state.last);
  };

  /** A search: `several` over what it found, or the `none` as it was. */
  const search = (id: string, query: string): SyncProblem | undefined => {
    const redraw = (run: CurrentSync | null) =>
      run === null || state.found.length === 0
        ? run
        : {
            ...run,
            problems: run.problems.map((problem) =>
              problem.id === id
                ? {
                    ...problem,
                    kind: 'several' as const,
                    reason: 'Several titles on TMDB match. Pick the right one.',
                    matches: state.found,
                    query,
                  }
                : problem
            ),
          };
    state.current = redraw(state.current);
    state.last = redraw(state.last);
    return (state.current ?? state.last)?.problems.find(
      (problem) => problem.id === id
    );
  };

  const answerPress = (press: string, body: unknown): Response => {
    if (state.pressRefusal !== null) {
      return refused(state.pressRefusal);
    }
    if (press === 'dismiss' || press === 'import-guessed') {
      settle((body as { ids: string[] }).ids);
      return okResponse(state.current ?? state.last);
    }
    const [id, name] = press.split('/');
    if (name === 'search') {
      const { query } = body as { query: string };
      return okResponse(search(decodeURIComponent(id), query));
    }
    settle([decodeURIComponent(id)]);
    return name === 'resolve'
      ? createdResponse(makeMovie())
      : noContentResponse();
  };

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
        return refused(state.refusal);
      }
      state.current = state.next;
      return createdResponse(state.current);
    }
    if (path === '/api/sync/current/cancel' && method === 'POST') {
      if (state.cancelRefusal !== null) {
        return refused(state.cancelRefusal);
      }
      const { current } = state;
      if (current?.phase === 'first' || current?.phase === 'second') {
        state.current = {
          ...current,
          phase: 'cancelled',
          cancelledIn: current.phase,
        };
      }
      return noContentResponse();
    }
    if (path.startsWith(PROBLEMS) && method === 'GET') {
      const id = decodeURIComponent(path.slice(PROBLEMS.length));
      return id in state.details
        ? okResponse(state.details[id])
        : refused({ status: 404, error: `No such problem: ${id}` });
    }
    return path in wire ? okResponse(wire[path]) : undefined;
  };

  return {
    state,
    /** Every request so far, in order. */
    calls,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const [path] = String(input).split('?');
      const method = init?.method ?? 'GET';
      const body: unknown =
        typeof init?.body === 'string'
          ? JSON.parse(init.body)
          : (init?.body ?? undefined);
      calls.push({ path, method, body });
      if (path.startsWith(PROBLEMS) && method === 'POST') {
        return (state.pressHeld ?? Promise.resolve()).then(() =>
          answerPress(path.slice(PROBLEMS.length), body)
        );
      }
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
    /** Every press on a **Problem** so far: its path's end, and its body. */
    presses: () =>
      calls
        .filter(
          ({ path, method }) => path.startsWith(PROBLEMS) && method === 'POST'
        )
        .map(({ path, body }) => ({
          press: path.slice(PROBLEMS.length),
          body,
        })),
    /** The body of every start posted so far. */
    starts: () =>
      calls
        .filter(({ path, method }) => path === '/api/sync' && method === 'POST')
        .map(({ body }) => body),
  };
}
