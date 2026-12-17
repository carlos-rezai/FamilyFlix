import { describe, it, expect, vi } from 'vitest';

import { okResponse } from '../fakeResponse/fakeResponse';
import { EMPTY_LIBRARY_TREE, withLibraryTree } from './withLibraryTree';

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

describe('withLibraryTree', () => {
  it('answers the Library tree read with an empty library', async () => {
    const inner = vi.fn<FetchFn>();
    const response = await withLibraryTree(inner)('/api/library-tree');

    await expect(response.json()).resolves.toEqual(EMPTY_LIBRARY_TREE);
    expect(inner).not.toHaveBeenCalled();
  });

  it('answers it with the tree it was handed', async () => {
    const tree = { folders: [], titles: [] };
    const response = await withLibraryTree(
      vi.fn<FetchFn>(),
      tree
    )('/api/library-tree');

    await expect(response.json()).resolves.toBe(tree);
  });

  it('hands every other request to the fetch it wraps', async () => {
    const answer = okResponse(['E:\\Movies']);
    const inner = vi.fn<FetchFn>(() => Promise.resolve(answer));
    const init = { method: 'POST' };

    await expect(
      withLibraryTree(inner)('/api/library-folders', init)
    ).resolves.toBe(answer);
    expect(inner).toHaveBeenCalledWith('/api/library-folders', init);
  });
});
