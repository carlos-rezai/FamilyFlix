import { afterEach, describe, expect, it, vi } from 'vitest';

import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { pickFolder } from './api';

afterEach(() => vi.unstubAllGlobals());

describe('the presses on a sync’s Problems', () => {
  it('posts the folder picked, the id encoded', async () => {
    const fetched = vi.fn((..._args: Parameters<typeof fetch>) =>
      Promise.resolve(okResponse(null))
    );
    vi.stubGlobal('fetch', fetched);

    await pickFolder('a/b', 'E:\\Movies\\Heat');

    const [path, init] = fetched.mock.calls[0];
    expect(path).toBe('/api/sync/problems/a%2Fb/pick');
    expect(JSON.parse(String(init?.body))).toEqual({
      folder: 'E:\\Movies\\Heat',
    });
  });
});
