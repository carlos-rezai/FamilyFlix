import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { useContinueRemoval } from './useContinueRemoval';
import type { ContinueCardMovie } from '@/types';
import { makeContinueCardMovie } from '@/test-support/makeContinueCardMovie/makeContinueCardMovie';

/**
 * 87, Continue edit, Phase 2 (issue #816): one removal, from the press to the
 * read after it. The body hands the hook the cards it last read, the save and
 * the reload; the hook answers the cards still in the row.
 */

const [A, B, C] = ['a', 'b', 'c'].map((id) => makeContinueCardMovie({ id }));

/** A save the test answers itself, so "not yet answered" is a state to assert in. */
function deferred() {
  let resolve!: (value: boolean) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<boolean>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderRemoval(
  cards: ContinueCardMovie[],
  titleIdOf: (cardId: string) => string = (cardId) => cardId
) {
  const saves: ReturnType<typeof deferred>[] = [];
  const save = vi.fn((_titleId: string, _removed: boolean) => {
    const pending = deferred();
    saves.push(pending);
    return pending.promise;
  });
  const reload = vi.fn();
  const { result, rerender } = renderHook(
    (read: ContinueCardMovie[]) =>
      useContinueRemoval({ cards: read, titleIdOf, save, reload }),
    { initialProps: cards }
  );
  return {
    save,
    reload,
    /** The body's next read landing. */
    read: (next: ContinueCardMovie[]) => rerender(next),
    remove: (cardId: string) => act(() => result.current.remove(cardId)),
    answer: (nth: number) => act(async () => saves[nth].resolve(true)),
    refuse: (nth: number) =>
      act(async () => saves[nth].reject(new Error('refused'))),
    shown: () => result.current.cards.map((card) => card.id),
  };
}

describe('useContinueRemoval', () => {
  it('answers every card, in the order read, before anything is removed', () => {
    const row = renderRemoval([A, B, C]);

    expect(row.shown()).toEqual(['a', 'b', 'c']);
    expect(row.save).not.toHaveBeenCalled();
    expect(row.reload).not.toHaveBeenCalled();
  });

  it('takes the card out at once, saves, and reads again only on the answer', async () => {
    const row = renderRemoval([A, B, C]);

    row.remove('b');
    expect(row.shown()).toEqual(['a', 'c']);
    expect(row.save).toHaveBeenCalledExactlyOnceWith('b', true);
    expect(row.reload).not.toHaveBeenCalled();

    await row.answer(0);
    expect(row.shown()).toEqual(['a', 'c']);
    expect(row.reload).toHaveBeenCalledTimes(1);
  });

  it('puts the card back in its place on a refusal, and reads nothing', async () => {
    const row = renderRemoval([A, B, C]);

    row.remove('b');
    await row.refuse(0);

    expect(row.shown()).toEqual(['a', 'b', 'c']);
    expect(row.reload).not.toHaveBeenCalled();
  });

  it('can remove a card again after a refusal', async () => {
    const row = renderRemoval([A, B]);
    row.remove('a');
    await row.refuse(0);

    row.remove('a');

    expect(row.shown()).toEqual(['b']);
    expect(row.save).toHaveBeenCalledTimes(2);
  });

  it('flashes nothing back when a read from between two removals lands', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    await row.answer(0);
    row.remove('b');

    // The read the first answer asked for: made before the second was stored.
    row.read([B, C]);
    expect(row.shown()).toEqual(['c']);

    await row.answer(1);
    expect(row.shown()).toEqual(['c']);

    row.read([C]);
    expect(row.shown()).toEqual(['c']);
    expect(row.reload).toHaveBeenCalledTimes(2);
  });

  it('puts back only the refused one of two removals', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    row.remove('b');

    await row.refuse(1);
    await row.answer(0);

    expect(row.shown()).toEqual(['b', 'c']);
  });

  it('removes the title a card stands for, whichever of its cards a stale read holds', () => {
    // A series' card carries an episode's id: `show-1` and `show-2` are one title.
    const row = renderRemoval(
      [makeContinueCardMovie({ id: 'show-1' }), C],
      (cardId) => cardId.split('-')[0]
    );

    row.remove('show-1');
    expect(row.save).toHaveBeenCalledExactlyOnceWith('show', true);

    row.read([makeContinueCardMovie({ id: 'show-2' }), C]);
    expect(row.shown()).toEqual(['c']);
  });
});
