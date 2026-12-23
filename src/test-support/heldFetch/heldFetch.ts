import { act } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

/**
 * Answers a request at once with a response, or `undefined` to hold it: the
 * reads a screen makes on mount, so only the action under test is held.
 */
export type PassFn = (url: string, init?: RequestInit) => Response | undefined;

/**
 * A `fetch` that holds every request open until the test answers it: the
 * busy suites' way to keep an action in flight while the clock walks the
 * **Loader timing**. A request `pass` answers is answered at once; every other
 * stays open until `respond(response)` answers the latest one held, or
 * `respond(response, at)` the one held `at` that place, the first being 0: for
 * a suite whose requests are answered out of order.
 *
 * `stubLocation`'s shape: call it inside the `describe` (or at the top of the
 * file) that needs it, and for the length of that block `fetch` is the mock.
 * Cleanup restores the `fetch` it found, and nothing else.
 */
export function heldFetch(pass: PassFn = () => undefined) {
  const fetchMock = vi.fn<FetchFn>();
  let held: ((response: Response) => void)[] = [];
  let original: PropertyDescriptor | undefined;

  beforeEach(() => {
    held = [];
    fetchMock.mockReset();
    fetchMock.mockImplementation((input, init) => {
      const passed = pass(String(input), init);
      if (passed !== undefined) {
        return Promise.resolve(passed);
      }
      return new Promise<Response>((resolve) => held.push(resolve));
    });
    original = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: fetchMock,
    });
  });

  afterEach(() => {
    if (original) {
      Object.defineProperty(globalThis, 'fetch', original);
    }
    held = [];
  });

  return {
    /** The stubbed `fetch`, to read its calls from. */
    fetchMock,
    /**
     * Answers a held request with `response`, under `act`: the latest, or the
     * one held `at` a place, which fails by its number when never sent.
     */
    respond: async (response: Response, at?: number): Promise<void> => {
      if (at !== undefined && at >= held.length) {
        throw new Error(`no request ${at} is held, only ${held.length}`);
      }
      const answer = held[at ?? held.length - 1];
      await act(async () => {
        answer?.(response);
      });
    },
  };
}
