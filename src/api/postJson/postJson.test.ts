import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { postJson } from './postJson';

/**
 * 88, Watched edit, the refactor (issue #834): the wire's plain JSON POST.
 * `postValue`, and the two _Undo_ calls whose body is not one value, stand on
 * it. What the answer holds is the caller's to read.
 */

const ENDPOINT = '/api/movies/m1/watch-state';

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** What the one request sent carried. */
function onlyInit(): RequestInit | undefined {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  return fetchMock.mock.calls[0][1];
}

describe('postJson', () => {
  it('posts the body as JSON to the endpoint', async () => {
    fetchMock.mockResolvedValue(okResponse({}));

    await postJson(ENDPOINT, { watched: false, lastWatchedAt: null });

    const init = onlyInit();
    expect(fetchMock.mock.calls[0][0]).toBe(ENDPOINT);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init?.body).toBe('{"watched":false,"lastWatchedAt":null}');
  });

  it('answers with the response on a 2xx, unread', async () => {
    const response = okResponse({ before: [] });
    fetchMock.mockResolvedValue(response);

    await expect(postJson(ENDPOINT, {})).resolves.toBe(response);
  });

  it.each([
    [500, serverErrorResponse()],
    [404, notFoundResponse('Unknown movie: m1')],
  ])(
    'rejects a %i, naming the endpoint and the status',
    async (status, response) => {
      fetchMock.mockResolvedValue(response);

      await expect(postJson(ENDPOINT, {})).rejects.toThrow(
        `POST ${ENDPOINT} failed: ${status}`
      );
    }
  );

  it('rejects when the request could not be made at all', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    await expect(postJson(ENDPOINT, {})).rejects.toThrow('offline');
  });

  it('passes keepalive on, and asks for none unless told to', async () => {
    fetchMock.mockResolvedValue(okResponse({}));

    await postJson(ENDPOINT, {}, { keepalive: true });
    await postJson(ENDPOINT, {});

    expect(fetchMock.mock.calls.map(([, init]) => init?.keepalive)).toEqual([
      true,
      undefined,
    ]);
  });
});
