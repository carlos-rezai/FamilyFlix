import {
  createdResponse,
  noContentResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import type { LibraryFolder, LibraryFolderView } from '@/types';

/** What the scripted server holds; a test changes it as the disk would. */
export interface FakeFoldersState {
  folders: LibraryFolderView[];
  /**
   * When set, what an add answers: a status and its sentence. With `path`,
   * only an add of that path.
   */
  addRefusal: { status: number; error: string; path?: string } | null;
  /** When set, what a remove and a _Bring back_ answer. */
  rowRefusal: { status: number; error: string } | null;
  /** When set, the folder an add answers as **Relocated**, by its id. */
  relocates: string | null;
  /** When set, what a remove and a _Bring back_ wait for before they answer. */
  rowHold: Promise<void> | null;
}

const FOLDERS = '/api/library-folders';

const refused = ({ status, error }: { status: number; error: string }) =>
  ({
    ok: false,
    status,
    json: () => Promise.resolve({ error }),
  }) as unknown as Response;

/**
 * The **Library folders**' routes over a state the test moves by hand:
 * `fakeSyncApi`'s twin, for the paths under `/api/library-folders`.
 */
export function fakeFoldersApi(initial: Partial<FakeFoldersState> = {}) {
  const state: FakeFoldersState = {
    folders: [],
    addRefusal: null,
    rowRefusal: null,
    relocates: null,
    rowHold: null,
    ...initial,
  };
  const calls: { path: string; method: string; body: unknown }[] = [];

  const add = (path: string): Response => {
    const refusal = state.addRefusal;
    if (refusal !== null && (refusal.path ?? path) === path) {
      return refused(refusal);
    }
    const moved = state.folders.find(({ id }) => id === state.relocates);
    const { leftOut, ...folder }: LibraryFolderView = moved
      ? { ...moved, path, reachable: true }
      : {
          id: `added-${state.folders.length + 1}`,
          path,
          titleCount: 0,
          reachable: true,
          scannedAt: null,
          leftOut: 0,
        };
    state.folders = moved
      ? state.folders.map((held) =>
          held.id === folder.id ? { ...folder, leftOut } : held
        )
      : [...state.folders, { ...folder, leftOut }];
    const answer: LibraryFolder = folder;
    return moved ? okResponse(answer) : createdResponse(answer);
  };

  const changeRow = (rest: string): Response => {
    if (state.rowRefusal !== null) return refused(state.rowRefusal);
    const [id, leftOut] = rest.split('/');
    state.folders =
      leftOut === undefined
        ? state.folders.filter((folder) => folder.id !== id)
        : state.folders.map((folder) =>
            folder.id === id ? { ...folder, leftOut: 0 } : folder
          );
    return noContentResponse();
  };

  return {
    state,
    /** Whether a request is one of the folders' own. */
    answers: (input: RequestInfo | URL) => String(input).startsWith(FOLDERS),
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      const method = init?.method ?? 'GET';
      const body: unknown =
        typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ path, method, body });
      if (path === FOLDERS && method === 'GET') {
        return Promise.resolve(okResponse(state.folders));
      }
      if (path === FOLDERS && method === 'POST') {
        return Promise.resolve(add((body as { path: string }).path));
      }
      if (method === 'DELETE') {
        return Promise.resolve(state.rowHold).then(() =>
          changeRow(path.slice(FOLDERS.length + 1))
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${method} ${path}`));
    },
    /** How often the list has been read so far. */
    reads: () =>
      calls.filter(({ path, method }) => path === FOLDERS && method === 'GET')
        .length,
    /** Every path posted so far, in order. */
    adds: () =>
      calls
        .filter(({ method }) => method === 'POST')
        .map(({ body }) => (body as { path: string }).path),
  };
}
