import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { useEpisodesUnderFolder } from './useEpisodesUnderFolder';

/**
 * Which of a pick's episode files can be linked (issue #927): each one's path
 * read through the **Path bridge** and asked of the containing read. Those
 * under a **Library folder** are taken in the order picked; one under none, or
 * with no path, is refused.
 */

const PATHS: Record<string, string> = {
  'one.mkv': 'E:/Shows/one.mkv',
  'two.mkv': 'E:/Shows/two.mkv',
  'stray.mkv': 'D:/Downloads/stray.mkv',
};

const file = (name: string) => new File(['video bytes'], name);

/** Each containing read, held until `answer()`. */
let waiting: { answer: () => void; path: string }[];

beforeEach(() => {
  waiting = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const path =
        new URL(String(input), 'http://localhost').searchParams.get('path') ??
        '';
      return new Promise<Response>((resolve) => {
        waiting.push({
          path,
          answer: () =>
            resolve(
              okResponse({
                libraryFolderId: path.startsWith('E:') ? 'shows' : null,
              })
            ),
        });
      });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const render = () => {
  const onTaken = vi.fn<(paths: readonly string[]) => void>();
  const { result } = renderHook(() => useEpisodesUnderFolder(onTaken));
  const pick = (...names: string[]) =>
    act(() => result.current.readEpisodes(names.map(file)));
  const answer = (...reads: typeof waiting) =>
    act(async () => reads.forEach((read) => read.answer()));
  return { result, onTaken, pick, answer };
};

describe('useEpisodesUnderFolder, in the shell', () => {
  const bridge = fakeFolderBridge();
  beforeEach(() => {
    for (const [name, path] of Object.entries(PATHS)) {
      bridge.setPathOf(name, path);
    }
  });

  it('takes the videos under a Library folder, in the order picked', async () => {
    const { result, onTaken, pick, answer } = render();

    pick('two.mkv', 'one.mkv');
    expect(result.current.checking).toBe(true);
    await answer(...[...waiting].reverse());

    expect(onTaken).toHaveBeenCalledExactlyOnceWith([
      PATHS['two.mkv'],
      PATHS['one.mkv'],
    ]);
    expect(result.current).toMatchObject({ refused: false, checking: false });
  });

  it('refuses the one outside and still takes the others', async () => {
    const { result, onTaken, pick, answer } = render();

    pick('stray.mkv', 'one.mkv');
    await answer(...waiting);

    expect(onTaken).toHaveBeenCalledExactlyOnceWith([PATHS['one.mkv']]);
    expect(result.current.refused).toBe(true);
  });

  it('refuses a file with no path, asking nothing', async () => {
    const { result, onTaken, pick } = render();

    pick('unknown.mkv');
    await act(async () => undefined);

    expect(waiting).toEqual([]);
    expect(onTaken).not.toHaveBeenCalled();
    expect(result.current.refused).toBe(true);
  });

  it('takes an earlier pick’s videos late, without its refusal', async () => {
    const { result, onTaken, pick, answer } = render();

    pick('stray.mkv', 'one.mkv');
    const first = [...waiting];
    pick('two.mkv');
    await answer(waiting[2]);
    await answer(...first);

    expect(onTaken.mock.calls).toEqual([
      [[PATHS['two.mkv']]],
      [[PATHS['one.mkv']]],
    ]);
    expect(result.current.refused).toBe(false);
  });

  it('forgets the refusal', async () => {
    const { result, pick, answer } = render();
    pick('stray.mkv');
    await answer(...waiting);

    act(() => result.current.forgetRefusal());

    expect(result.current.refused).toBe(false);
  });
});

describe('useEpisodesUnderFolder, in a browser', () => {
  it('asks nothing and takes nothing', async () => {
    const { result, onTaken, pick } = render();

    pick('one.mkv');
    await act(async () => undefined);

    expect(waiting).toEqual([]);
    expect(onTaken).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ refused: false, checking: false });
  });
});
