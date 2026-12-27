import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useShelves } from './useShelves';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const reload = () => undefined;
const shelvesOver = (landed: object | null) =>
  renderHook(({ held }) => useShelves(held, reload), {
    initialProps: { held: landed },
  });

describe('useShelves', () => {
  it('asks for nothing until an empty payload has landed', async () => {
    fetchMock.mockResolvedValue(okResponse({ count: 0 }));
    const { result, rerender } = shelvesOver(null);
    expect(result.current).toBe('asking');
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ held: {} });
    await waitFor(() => expect(result.current).toBe('none'));
    expect(fetchMock.mock.calls).toEqual([['/api/titles/count']]);
  });

  it('leaves the tab its own line when the count can’t be read', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());
    const { result } = shelvesOver({});
    await waitFor(() => expect(result.current).toBe('some'));
  });

  it('keeps the answer it has when a later count can’t be read', async () => {
    fetchMock.mockResolvedValueOnce(okResponse({ count: 0 }));
    const { result, rerender } = shelvesOver({});
    await waitFor(() => expect(result.current).toBe('none'));

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await act(async () => rerender({ held: {} }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current).toBe('none');
  });
});
