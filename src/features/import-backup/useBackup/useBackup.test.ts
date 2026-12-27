import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

import { useBackup } from './useBackup';
import type { BackupResult, BackupSummary } from '@/types';
import {
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 31 — Export options, Phase 1: "the tracer" (issue #276).
 *
 * `useBackup(open)` — what the **Backup dialog** holds, now that the server
 * writes the backup straight to a folder: the chosen **Backup format**, the
 * grown **Backup summary** (`null` until it lands), the _Save to_
 * `destination` and its setter, whether a request is in flight, the
 * `refusal` sentence a `400` said, and the `result` a `201` answered — which
 * is **Backup ready**.
 *
 * Every open resets all of it. `destination` fills from the summary's
 * `defaultDestination` once it lands, but never over a path typed first
 * (`useTmdbKey`'s rule). `backUpLibrary()` posts a `StartBackup` with images on
 * by default (Phase 3) and subtitles off until Phase 4. A `201` sets `result`; a `400` sets
 * `refusal` and keeps the idle face; any other failure leaves the dialog as it
 * was; a close mid-request drops the redraw, not the backup.
 *
 * Asserted as requests against a stubbed `fetch` and as what the hook hands
 * its dialog.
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

const SUMMARY: BackupSummary = {
  movieCount: 3,
  seriesCount: 1,
  episodeCount: 8,
  defaultDestination: 'E:\\Movies',
  defaultName: 'familyflix-collection_08-10-2026',
};

const RESULT: BackupResult = {
  folder: 'E:\\Movies\\familyflix-collection_08-10-2026',
  movieCount: 3,
  seriesCount: 1,
};

type Call = [RequestInfo | URL, RequestInit?];

const isSummaryRead = ([input, init]: Call) =>
  String(input).endsWith('/api/backup') &&
  (init?.method === undefined || init.method === 'GET');
const isBackupPost = ([input, init]: Call) =>
  String(input).endsWith('/api/backup') && init?.method === 'POST';

const summaryReads = () =>
  fetchMock.mock.calls.filter((call) => isSummaryRead(call)).length;

/** Every body POSTed to the backup route so far, parsed. */
const posts = (): unknown[] =>
  fetchMock.mock.calls
    .filter((call) => isBackupPost(call))
    .map(([, init]) => JSON.parse(String(init?.body)) as unknown);

/** A 400 carrying the route's one sentence. */
function badRequest(error: string): Response {
  return {
    ok: false,
    status: 400,
    json: () => Promise.resolve({ error, field: 'destination' }),
  } as unknown as Response;
}

/** A promise the test settles when it says so. */
function held() {
  let settle: (response: Response) => void = () => undefined;
  let refuse: (reason: Error) => void = () => undefined;
  const pending = new Promise<Response>((resolve, reject) => {
    settle = resolve;
    refuse = reject;
  });
  return {
    answer: () => pending,
    settle: (response: Response) => settle(response),
    refuse: (reason: Error) => refuse(reason),
  };
}

/**
 * A server whose summary answers `summary` (or fails, or is held), and whose
 * backup route answers `post`.
 */
function serve({
  summary = () => Promise.resolve(okResponse(SUMMARY)),
  post = () => Promise.resolve(createdResponse(RESULT)),
}: {
  summary?: () => Promise<Response>;
  post?: () => Promise<Response>;
} = {}) {
  fetchMock.mockImplementation((input, init) =>
    isBackupPost([input, init]) ? post() : summary()
  );
}

function renderBackup(open = true) {
  return renderHook(({ open: isOpen }) => useBackup(isOpen), {
    initialProps: { open },
  });
}

describe('useBackup — opening', () => {
  it('opens on csv, idle, with nothing typed, refused or written', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });

    const { result } = renderBackup();

    expect(result.current.format).toBe('csv');
    expect(result.current.summary).toBeNull();
    expect(result.current.destination).toBe('');
    expect(result.current.refusal).toBeNull();
    expect(result.current.result).toBeNull();
    expect(result.current.backingUp).toBe('idle');
  });

  it('reads the summary once on open, and nothing while closed', async () => {
    serve();

    const { rerender } = renderBackup(false);
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ open: true });
    await waitFor(() => expect(summaryReads()).toBe(1));
  });

  it('holds the whole summary once it lands', async () => {
    serve();

    const { result } = renderBackup();

    await waitFor(() => expect(result.current.summary).toEqual(SUMMARY));
  });

  it('keeps the summary null when it fails', async () => {
    serve({ summary: () => Promise.resolve(serverErrorResponse()) });

    const { result } = renderBackup();

    await waitFor(() => expect(summaryReads()).toBe(1));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.summary).toBeNull();
    expect(result.current.destination).toBe('');
  });
});

describe('useBackup — the default destination', () => {
  it('fills Save to from the summary’s default once it lands', async () => {
    serve();

    const { result } = renderBackup();

    await waitFor(() => expect(result.current.destination).toBe('E:\\Movies'));
  });

  it('takes what is typed', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });
    const { result } = renderBackup();

    act(() => result.current.setDestination('D:\\Backups'));

    expect(result.current.destination).toBe('D:\\Backups');
  });

  it('never writes the default over a path typed before it landed', async () => {
    const summary = held();
    serve({ summary: summary.answer });
    const { result } = renderBackup();

    act(() => result.current.setDestination('D:\\Backups'));
    await act(async () => {
      summary.settle(okResponse(SUMMARY));
    });

    await waitFor(() => expect(result.current.summary).toEqual(SUMMARY));
    expect(result.current.destination).toBe('D:\\Backups');
  });
});

describe('useBackup — backing up', () => {
  it('posts the format and the destination, with images on and subtitles off', async () => {
    serve();
    const { result } = renderBackup();
    await waitFor(() => expect(result.current.destination).toBe('E:\\Movies'));
    act(() => result.current.chooseFormat('xlsx'));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(posts()).toEqual([
      {
        format: 'xlsx',
        destination: 'E:\\Movies',
        images: true,
        subtitles: false,
        name: 'familyflix-collection_08-10-2026',
      },
    ]);
  });

  it('posts the path typed, not the default', async () => {
    serve();
    const { result } = renderBackup();
    await waitFor(() => expect(result.current.destination).toBe('E:\\Movies'));
    act(() => result.current.setDestination('D:\\Backups'));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(posts()).toEqual([
      expect.objectContaining({ destination: 'D:\\Backups' }),
    ]);
  });

  it('runs backing up waiting, then shown after 300ms, then idle after the hold', async () => {
    const request = held();
    serve({ post: request.answer });
    const { result } = renderBackup();
    expect(result.current.backingUp).toBe('idle');

    vi.useFakeTimers();
    try {
      act(() => {
        void result.current.backUpLibrary();
      });
      expect(result.current.backingUp).toBe('waiting');

      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(result.current.backingUp).toBe('shown');

      await act(async () => {
        request.settle(createdResponse(RESULT));
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(result.current.backingUp).toBe('idle');
    } finally {
      vi.useRealTimers();
    }
  });

  it('sets result on a 201 — Backup ready', async () => {
    serve();
    const { result } = renderBackup();

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(result.current.result).toEqual(RESULT);
    expect(result.current.refusal).toBeNull();
  });
});

describe('useBackup — a refused destination (400)', () => {
  it('sets the refusal sentence and keeps the idle face', async () => {
    serve({
      post: () => Promise.resolve(badRequest('No folder at that path.')),
    });
    const { result } = renderBackup();

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(result.current.refusal).toEqual({
      field: 'destination',
      sentence: 'No folder at that path.',
    });
    expect(result.current.result).toBeNull();
    expect(result.current.backingUp).toBe('idle');
  });

  it('keeps the path that was refused in the field', async () => {
    serve({
      post: () => Promise.resolve(badRequest('No folder at that path.')),
    });
    const { result } = renderBackup();
    act(() => result.current.setDestination('Q:\\Nowhere'));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(result.current.destination).toBe('Q:\\Nowhere');
  });
});

describe('useBackup — any other failure', () => {
  it('leaves the dialog as it was on a 500', async () => {
    serve({ post: () => Promise.resolve(serverErrorResponse()) });
    const { result } = renderBackup();
    await waitFor(() => expect(result.current.summary).toEqual(SUMMARY));
    act(() => result.current.chooseFormat('xlsx'));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(result.current.backingUp).toBe('idle');
    expect(result.current.result).toBeNull();
    expect(result.current.refusal).toBeNull();
    expect(result.current.format).toBe('xlsx');
    expect(result.current.destination).toBe('E:\\Movies');
    expect(result.current.summary).toEqual(SUMMARY);
  });

  it('leaves the dialog as it was when the request could not be made', async () => {
    serve({ post: () => Promise.reject(new Error('offline')) });
    const { result } = renderBackup();

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(result.current.backingUp).toBe('idle');
    expect(result.current.result).toBeNull();
    expect(result.current.refusal).toBeNull();
  });

  it('does not reject the caller', async () => {
    serve({ post: () => Promise.resolve(serverErrorResponse()) });
    const { result } = renderBackup();

    await expect(
      act(async () => {
        await result.current.backUpLibrary();
      })
    ).resolves.toBeUndefined();
  });
});

describe('useBackup — a close mid-request', () => {
  it('still sends the backup, and drops the redraw', async () => {
    const request = held();
    serve({ post: request.answer });
    const { result, rerender } = renderBackup();

    act(() => {
      void result.current.backUpLibrary();
    });
    await waitFor(() => expect(result.current.backingUp).toBe('waiting'));

    rerender({ open: false });
    await act(async () => {
      request.settle(createdResponse(RESULT));
    });

    expect(posts()).toHaveLength(1);
    expect(result.current.result).toBeNull();
  });

  it('drops a refusal that lands after the close, too', async () => {
    const request = held();
    serve({ post: request.answer });
    const { result, rerender } = renderBackup();

    act(() => {
      void result.current.backUpLibrary();
    });
    await waitFor(() => expect(result.current.backingUp).toBe('waiting'));

    rerender({ open: false });
    await act(async () => {
      request.settle(badRequest('No folder at that path.'));
    });

    expect(result.current.refusal).toBeNull();
  });
});

describe('useBackup — every open resets the state', () => {
  it('resets the format, the field, the refusal and the result, and reads afresh', async () => {
    serve({
      post: () => Promise.resolve(badRequest('No folder at that path.')),
    });
    const { result, rerender } = renderBackup();
    await waitFor(() => expect(result.current.summary).toEqual(SUMMARY));
    act(() => result.current.chooseFormat('xlsx'));
    act(() => result.current.setDestination('Q:\\Nowhere'));
    await act(async () => {
      await result.current.backUpLibrary();
    });
    expect(result.current.refusal).toEqual({
      field: 'destination',
      sentence: 'No folder at that path.',
    });

    rerender({ open: false });
    const later = held();
    serve({ summary: later.answer });
    rerender({ open: true });

    expect(result.current.format).toBe('csv');
    expect(result.current.summary).toBeNull();
    expect(result.current.destination).toBe('');
    expect(result.current.refusal).toBeNull();
    expect(result.current.result).toBeNull();
    expect(result.current.backingUp).toBe('idle');
    await waitFor(() => expect(summaryReads()).toBe(2));
  });

  it('forgets Backup ready on a reopen, and fills the default again', async () => {
    serve();
    const { result, rerender } = renderBackup();
    await act(async () => {
      await result.current.backUpLibrary();
    });
    expect(result.current.result).toEqual(RESULT);

    rerender({ open: false });
    serve({
      summary: () =>
        Promise.resolve(
          okResponse({ ...SUMMARY, defaultDestination: 'F:\\Films' })
        ),
    });
    rerender({ open: true });

    expect(result.current.result).toBeNull();
    await waitFor(() => expect(result.current.destination).toBe('F:\\Films'));
  });
});

/**
 * 31 — Export options, Phase 3: images (issue #278).
 *
 * `images` — the _Images_ Include toggle — is on by default, put back on by
 * every open, and sent with the request; `setImages` flips it.
 */
describe('useBackup — images', () => {
  it('opens with images on', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });

    const { result } = renderBackup();

    expect(result.current.images).toBe(true);
  });

  it('takes images off when asked', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });
    const { result } = renderBackup();

    act(() => result.current.setImages(false));

    expect(result.current.images).toBe(false);
  });

  it('sends images off once it is turned off', async () => {
    serve();
    const { result } = renderBackup();
    await waitFor(() => expect(result.current.destination).toBe('E:\\Movies'));
    act(() => result.current.setImages(false));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(posts()).toEqual([
      {
        format: 'csv',
        destination: 'E:\\Movies',
        images: false,
        subtitles: false,
        name: 'familyflix-collection_08-10-2026',
      },
    ]);
  });

  it('puts images back on when the dialog opens again', async () => {
    serve();
    const { result, rerender } = renderBackup();
    act(() => result.current.setImages(false));

    rerender({ open: false });
    rerender({ open: true });

    await waitFor(() => expect(result.current.images).toBe(true));
  });
});

/**
 * 31 — Export options, Phase 4: subtitles (issue #279).
 *
 * `subtitles` — the _Subtitles_ Include toggle — is off by default, put back
 * off by every open, and sent with the request; `setSubtitles` flips it.
 */
describe('useBackup — subtitles', () => {
  it('opens with subtitles off', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });

    const { result } = renderBackup();

    expect(result.current.subtitles).toBe(false);
  });

  it('turns subtitles on when asked', () => {
    serve({ summary: () => new Promise<Response>(() => undefined) });
    const { result } = renderBackup();

    act(() => result.current.setSubtitles(true));

    expect(result.current.subtitles).toBe(true);
  });

  it('sends subtitles on once it is turned on', async () => {
    serve();
    const { result } = renderBackup();
    await waitFor(() => expect(result.current.destination).toBe('E:\\Movies'));
    act(() => result.current.setSubtitles(true));

    await act(async () => {
      await result.current.backUpLibrary();
    });

    expect(posts()).toEqual([
      {
        format: 'csv',
        destination: 'E:\\Movies',
        images: true,
        subtitles: true,
        name: 'familyflix-collection_08-10-2026',
      },
    ]);
  });

  it('puts subtitles back off when the dialog opens again', async () => {
    serve();
    const { result, rerender } = renderBackup();
    act(() => result.current.setSubtitles(true));

    rerender({ open: false });
    rerender({ open: true });

    await waitFor(() => expect(result.current.subtitles).toBe(false));
  });
});
