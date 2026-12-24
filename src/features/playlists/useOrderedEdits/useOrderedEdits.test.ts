import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useOrderedEdits } from './useOrderedEdits';

/**
 * 89, Playlists, the refactor (issue #860): edits saved in turn.
 * `useOrderedEdits(data, setData)` shows an edit at once and saves it once the
 * one before it is settled, over what is stored by then; a refused edit is put
 * back by being dropped. Its two callers' suites prove it on their pages; this
 * one holds each save by hand, over a list of letters.
 */

type Letters = string[];

/** A save sent and not answered, and what was stored as it went. */
interface HeldSave {
  letter: string;
  over: Letters;
  accept: () => Promise<void>;
  refuse: () => Promise<void>;
}

function renderEdits(initial: Letters | null) {
  const saves: HeldSave[] = [];
  const settled: string[] = [];

  const { result, unmount } = renderHook(() => {
    const [data, setData] = useState(initial);
    return { data, setData, ...useOrderedEdits(data, setData) };
  });

  /** An edit that puts `letter` at the end, whose save waits in `saves`. */
  const add = (letter: string, onSaved: () => void = () => undefined) =>
    act(async () => {
      const put = (letters: Letters) => [...letters, letter];
      const save = (over: Letters) =>
        new Promise<typeof put>((resolve, reject) => {
          saves.push({
            letter,
            over,
            accept: () =>
              act(async () => {
                onSaved();
                resolve(put);
              }),
            refuse: () => act(async () => reject(new Error('refused'))),
          });
        });
      void result.current
        .run({ apply: put, save })
        .then(() => settled.push(letter));
    });

  return {
    add,
    saves,
    /** The edits `run` has answered for, in order. */
    settled,
    sent: () => saves.map(({ letter }) => letter),
    shown: () => result.current.shown,
    stored: () => result.current.data,
    /** Written past the hook, as a playlist just made is. */
    store: (letter: string) =>
      act(() =>
        result.current.setData((held) =>
          held === null ? null : [...held, letter]
        )
      ),
    close: () => result.current.close(),
    unmount,
  };
}

describe('useOrderedEdits', () => {
  it('shows an edit at once, before it is stored', async () => {
    const edits = renderEdits(['a']);

    await edits.add('b');

    expect(edits.shown()).toEqual(['a', 'b']);
    expect(edits.stored()).toEqual(['a']);
  });

  it('stores what the save came back with', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');

    await edits.saves[0].accept();

    expect(edits.stored()).toEqual(['a', 'b']);
    expect(edits.shown()).toEqual(['a', 'b']);
  });

  it('sends the second once the first is stored, and over it', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');
    await edits.add('c');

    expect(edits.shown()).toEqual(['a', 'b', 'c']);
    expect(edits.sent()).toEqual(['b']);

    await edits.saves[0].accept();

    expect(edits.sent()).toEqual(['b', 'c']);
    expect(edits.saves[1].over).toEqual(['a', 'b']);
  });

  it('drops a refused one, and still applies those after it', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');
    await edits.add('c');

    await edits.saves[0].refuse();

    expect(edits.shown()).toEqual(['a', 'c']);
    expect(edits.saves[1].over).toEqual(['a']);

    await edits.saves[1].accept();

    expect(edits.stored()).toEqual(['a', 'c']);
  });

  it('drops an edit made before anything is read', async () => {
    const edits = renderEdits(null);

    await edits.add('b');

    expect(edits.shown()).toBeNull();
    expect(edits.sent()).toEqual([]);
    expect(edits.settled).toEqual(['b']);
  });

  it('keeps what was stored another way while a save was out', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');

    edits.store('z');
    await edits.saves[0].accept();

    expect(edits.stored()).toEqual(['a', 'z', 'b']);
  });

  it('drops an edit still waiting once closed', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b', edits.close);
    await edits.add('c');

    await edits.saves[0].accept();

    expect(edits.sent()).toEqual(['b']);
    expect(edits.shown()).toEqual(['a', 'b']);
    expect(edits.settled).toEqual(['b', 'c']);
  });

  it('goes on saving after the screen is left, each over the last', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');
    await edits.add('c');

    edits.unmount();
    await edits.saves[0].accept();

    expect(edits.sent()).toEqual(['b', 'c']);
    expect(edits.saves[1].over).toEqual(['a', 'b']);
  });

  it('answers once the edit is stored or dropped', async () => {
    const edits = renderEdits(['a']);
    await edits.add('b');
    await edits.add('c');

    expect(edits.settled).toEqual([]);

    await edits.saves[0].accept();
    expect(edits.settled).toEqual(['b']);

    await edits.saves[1].refuse();
    expect(edits.settled).toEqual(['b', 'c']);
  });
});
