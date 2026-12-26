import { afterEach, describe, expect, it, vi } from 'vitest';

import { pressSyncProblem } from './pressSyncProblem';

const answer = (status: number, body: unknown = null) =>
  vi.fn(() =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    } as unknown as Response)
  );

afterEach(() => vi.unstubAllGlobals());

describe('pressSyncProblem', () => {
  it('takes a Problem already gone as settled', async () => {
    vi.stubGlobal('fetch', answer(404, { error: 'No such problem: p1' }));

    await expect(pressSyncProblem('p1/take-out')).resolves.toBeUndefined();
  });

  it('rejects with the server’s sentence', async () => {
    vi.stubGlobal('fetch', answer(400, { error: 'Not that folder.' }));

    await expect(
      pressSyncProblem('p1/pick', { folder: 'E:\\' })
    ).rejects.toThrow('Not that folder.');
  });

  it.each([
    ['a refusal with no sentence', answer(500)],
    ['no server', vi.fn(() => Promise.reject(new TypeError('Failed')))],
  ])('says to try again for %s', async (_name, fetched) => {
    vi.stubGlobal('fetch', fetched);

    await expect(pressSyncProblem('dismiss', { ids: ['p1'] })).rejects.toThrow(
      'That didn’t work. Try again.'
    );
  });
});
