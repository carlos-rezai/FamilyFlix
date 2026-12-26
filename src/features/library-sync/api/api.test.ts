import { afterEach, describe, expect, it, vi } from 'vitest';

import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { dismissProblems, pickFolder, takeOutProblem } from './api';

const answer = (status: number, body: unknown = null) =>
  vi.fn(() =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    } as unknown as Response)
  );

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

  it('takes a Problem already gone as settled', async () => {
    vi.stubGlobal('fetch', answer(404, { error: 'No such problem: p1' }));

    await expect(takeOutProblem('p1')).resolves.toBeUndefined();
  });

  it('rejects with the server’s sentence', async () => {
    vi.stubGlobal('fetch', answer(400, { error: 'Not that folder.' }));

    await expect(pickFolder('p1', 'E:\\')).rejects.toThrow('Not that folder.');
  });

  it.each([
    ['a refusal with no sentence', answer(500)],
    ['no server', vi.fn(() => Promise.reject(new TypeError('Failed')))],
  ])('says to try again for %s', async (_name, fetched) => {
    vi.stubGlobal('fetch', fetched);

    await expect(dismissProblems(['p1'])).rejects.toThrow(
      'That didn’t work. Try again.'
    );
  });
});
