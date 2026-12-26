import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { addLibraryFolder } from './addLibraryFolder';
import type { LibraryFolder } from '@/types';
import {
  conflictResponse,
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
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
