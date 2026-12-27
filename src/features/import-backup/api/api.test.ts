import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { fetchBackupSummary, startBackup } from './api';
import type { BackupResult, StartBackup } from '@/types';
import {
  createdResponse,
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 14 — Export, Phase 1: "the tracer bullet" (issue #137) adds the two calls
 * the **Backup dialog** makes — `fetchBackupSummary` on open, for the count
 * the name row shows, and `fetchBackupFile` behind _Back up library_. One
 * caller each, so they stay here too. `fetchBackupFile` retired with the
 * download route in the Export options refactor (issue 283), and
 * `startBackup` took its place.
 */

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

describe('fetchBackupSummary', () => {
  it('GETs the summary route', async () => {
    fetchMock.mockResolvedValue(okResponse({ movieCount: 3 }));

    await fetchBackupSummary();

    const request = onlyRequest();
    expect(request.url).toBe('/api/backup');
    expect(request.method === undefined || request.method === 'GET').toBe(true);
  });

  it('resolves the summary the route answered', async () => {
    fetchMock.mockResolvedValue(okResponse({ movieCount: 3 }));

    await expect(fetchBackupSummary()).resolves.toEqual({ movieCount: 3 });
  });

  it('resolves a count of 0 for an empty library', async () => {
    fetchMock.mockResolvedValue(okResponse({ movieCount: 0 }));

    await expect(fetchBackupSummary()).resolves.toEqual({ movieCount: 0 });
  });

  it('rejects when the server fell over', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchBackupSummary()).rejects.toThrow();
  });

  it('rejects on any non-OK status', async () => {
    fetchMock.mockResolvedValue(notFoundResponse('Not found'));

    await expect(fetchBackupSummary()).rejects.toThrow();
  });

  it('rejects when the request could not be made at all', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    await expect(fetchBackupSummary()).rejects.toThrow();
  });
});

/**
 * 31 — Export options, Phase 1: "the tracer" (issue #276) adds `startBackup`,
 * the feature's one-caller wire behind _Back up library_ now that the
 * server writes the backup: `POST /api/backup` with a `StartBackup`, the
 * `201`'s **BackupResult** handed back as `written`, a `400`'s sentence as
 * `refused` (`addLibraryFolder`'s precedent), and anything else a rejection.
 */
describe('startBackup', () => {
  const REQUEST: StartBackup = {
    format: 'csv',
    destination: 'E:\\Movies',
    images: false,
    subtitles: false,
    name: 'Family films',
  };
  const RESULT: BackupResult = {
    folder: 'E:\\Movies\\familyflix-collection_08-10-2026',
    movieCount: 3,
    seriesCount: 0,
  };

  /** A 400 carrying the route's one sentence, and the field it names if any. */
  function badRequest(error: string, field?: string): Response {
    return {
      ok: false,
      status: 400,
      json: () =>
        Promise.resolve(field === undefined ? { error } : { error, field }),
    } as unknown as Response;
  }

  it('POSTs the request as JSON to the backup route', async () => {
    fetchMock.mockResolvedValue(createdResponse(RESULT));

    await startBackup(REQUEST);

    const request = onlyRequest();
    expect(request.url).toBe('/api/backup');
    expect(request.method).toBe('POST');
    expect(request.headers).toMatchObject({
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(request.body))).toEqual(REQUEST);
  });

  it('answers written with the result on a 201', async () => {
    fetchMock.mockResolvedValue(createdResponse(RESULT));

    await expect(startBackup(REQUEST)).resolves.toEqual({
      kind: 'written',
      result: RESULT,
    });
  });

  // 36 — Export name (issue #295): a refusal names its field, `destination`
  // or `name`, so the dialog draws the sentence under the one it is about —
  // `startImport`'s precedent. A 400 that names no field is a malformed body,
  // nothing the maintainer typed, and rejects like any other failure.

  it('answers refused with the destination field and its sentence on a 400', async () => {
    fetchMock.mockResolvedValue(
      badRequest('No folder at that path.', 'destination')
    );

    await expect(startBackup(REQUEST)).resolves.toEqual({
      kind: 'refused',
      field: 'destination',
      sentence: 'No folder at that path.',
    });
  });

  it('answers refused with the name field and its sentence on a 400', async () => {
    fetchMock.mockResolvedValue(
      badRequest('Give the backup folder a name.', 'name')
    );

    await expect(startBackup(REQUEST)).resolves.toEqual({
      kind: 'refused',
      field: 'name',
      sentence: 'Give the backup folder a name.',
    });
  });

  it('rejects on a 400 that names no field', async () => {
    fetchMock.mockResolvedValue(badRequest('Unknown backup format'));

    await expect(startBackup(REQUEST)).rejects.toThrow();
  });

  it('rejects on a 400 that names a field the dialog does not have', async () => {
    fetchMock.mockResolvedValue(badRequest('No such thing.', 'sheet'));

    await expect(startBackup(REQUEST)).rejects.toThrow();
  });

  it('rejects on a 500', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(startBackup(REQUEST)).rejects.toThrow();
  });

  it('rejects when the request could not be made at all', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    await expect(startBackup(REQUEST)).rejects.toThrow();
  });
});
