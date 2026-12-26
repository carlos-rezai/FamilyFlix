import { afterEach, describe, expect, it, vi } from 'vitest';

import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { dismissSyncProblems } from './dismissSyncProblems';

afterEach(() => vi.unstubAllGlobals());

describe('dismissSyncProblems', () => {
  it('posts every id at once', async () => {
    const fetched = vi.fn((..._args: Parameters<typeof fetch>) =>
      Promise.resolve(okResponse(null))
    );
    vi.stubGlobal('fetch', fetched);

    await dismissSyncProblems(['p1', 'p2']);

    const [path, init] = fetched.mock.calls[0];
    expect(path).toBe('/api/sync/problems/dismiss');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ ids: ['p1', 'p2'] });
  });
});
