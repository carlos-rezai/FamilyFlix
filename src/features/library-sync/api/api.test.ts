import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  conflictResponse,
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import type { LibraryFolder } from '@/types';
import {
  addLibraryFolder,
  bringBackLeftOut,
  fetchLibraryFolders,
  pickFolder,
  removeLibraryFolder,
} from './api';

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('the presses on a sync’s Problems', () => {
  it('posts the folder picked, the id encoded', async () => {
    fetchMock.mockResolvedValue(okResponse(null));

    await pickFolder('a/b', 'E:\\Movies\\Heat');

    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe('/api/sync/problems/a%2Fb/pick');
    expect(JSON.parse(String(init?.body))).toEqual({
      folder: 'E:\\Movies\\Heat',
    });
  });
});

/** The one request that was issued, as url plus the init it carried. */
function onlyRequest() {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [input, init] = fetchMock.mock.calls[0];
  return {
    url: String(input),
    method: init?.method,
    headers: init?.headers as Record<string, string> | undefined,
    body: init?.body,
  };
}

/**
 * 90, Drive handover, the refactor (issue #877): the folder add's wire. A
 * `201` is a folder listed and a `200` one **Relocated**, each handed back as
 * the folder it is; a `400` or `409` is the route's sentence, for the screen
 * to draw; anything else rejects.
 */
describe('addLibraryFolder', () => {
  const PATH = 'F:\\Movies';
  const FOLDER: LibraryFolder = {
    id: 'folder-movies',
    path: PATH,
    titleCount: 12,
    reachable: true,
    scannedAt: '2026-12-24T12:00:00.000Z',
  };

  it('POSTs the path as JSON to the folders route', async () => {
    fetchMock.mockResolvedValue(createdResponse(FOLDER));

    await addLibraryFolder(PATH);

    const request = onlyRequest();
    expect(request.url).toBe('/api/library-folders');
    expect(request.method).toBe('POST');
    expect(request.headers).toMatchObject({
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(request.body))).toEqual({ path: PATH });
  });

  it.each([
    ['listed, on a 201', createdResponse],
    ['Relocated, on a 200', okResponse],
  ])('answers the folder %s', async (_case, respond) => {
    fetchMock.mockResolvedValue(respond(FOLDER));

    await expect(addLibraryFolder(PATH)).resolves.toEqual({
      kind: 'added',
      folder: FOLDER,
    });
  });

  it('answers refused with the sentence of a 400', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error: 'No folder at that path.' }),
    } as unknown as Response);

    await expect(addLibraryFolder(PATH)).resolves.toEqual({
      kind: 'refused',
      sentence: 'No folder at that path.',
    });
  });

  it('answers refused with the sentence of a 409', async () => {
    const sentence = 'That folder is already in your library folders.';
    fetchMock.mockResolvedValue(conflictResponse(sentence));

    await expect(addLibraryFolder(PATH)).resolves.toEqual({
      kind: 'refused',
      sentence,
    });
  });

  it('rejects on any other failure', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(addLibraryFolder(PATH)).rejects.toThrow();
  });
});

/** What the other three calls on the folders answer, and refuse. */
describe('the listed folders’ other calls', () => {
  it.each([
    ['removes a folder', removeLibraryFolder, '', { kind: 'removed' }],
    [
      'brings its left-out videos back',
      bringBackLeftOut,
      '/left-out',
      { kind: 'broughtBack' },
    ],
  ])('%s, the id encoded', async (_name, call, under, outcome) => {
    fetchMock.mockResolvedValue(okResponse(null));

    await expect(call('a/b')).resolves.toEqual(outcome);
    const request = onlyRequest();
    expect(request.url).toBe(`/api/library-folders/a%2Fb${under}`);
    expect(request.method).toBe('DELETE');
  });

  it.each([
    ['removeLibraryFolder', removeLibraryFolder],
    ['bringBackLeftOut', bringBackLeftOut],
  ])('%s answers a 409’s sentence, and rejects a 400', async (_name, call) => {
    fetchMock.mockResolvedValueOnce(conflictResponse('A sync is running.'));
    await expect(call('f1')).resolves.toEqual({
      kind: 'refused',
      sentence: 'A sync is running.',
    });

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error: 'Not a folder id.' }),
    } as unknown as Response);
    await expect(call('f1')).rejects.toThrow('failed: 400');
  });

  it('reads the list, and rejects any refusal', async () => {
    fetchMock.mockResolvedValueOnce(okResponse([]));
    await expect(fetchLibraryFolders()).resolves.toEqual([]);

    fetchMock.mockResolvedValueOnce(conflictResponse('A sync is running.'));
    await expect(fetchLibraryFolders()).rejects.toThrow('failed: 409');
  });
});
