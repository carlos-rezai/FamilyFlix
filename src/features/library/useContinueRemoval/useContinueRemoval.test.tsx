import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import {
  useContinueRemoval,
  type ContinueRemovalOptions,
} from './useContinueRemoval';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { ContinueCardMovie } from '@/types';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { makeContinueCardMovie } from '@/test-support/makeContinueCardMovie/makeContinueCardMovie';

/**
 * 87, Continue edit, Phases 2 and 3 (issues #816, #817): one removal, from the
 * press to the read after it, and its Undo. The body hands the hook the cards
 * it last read, the save and the reload; the hook answers the cards still in
 * the row and raises its notices on the real **Snackbar stack**.
 */

/** A notice taken off is drawn for its **Exit** first (issue #906). */
const HOLD = parseFloat(theme.motion.durFast);

const [A, B, C] = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Bravo' },
  { id: 'c', title: 'Charlie' },
].map(makeContinueCardMovie);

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

/** The least body the hook can have: its cards, each a button that removes it. */
function Body(options: ContinueRemovalOptions) {
  const { cards, remove } = useContinueRemoval(options);
  return (
    <ul aria-label="Row">
      {cards.map((card) => (
        <li key={card.id}>
          <button type="button" onClick={() => remove(card.id)}>
            {card.id}
          </button>
        </li>
      ))}
    </ul>
  );
}

function renderRemoval(
  cards: ContinueCardMovie[],
  titleIdOf: (cardId: string) => string = (cardId) => cardId
) {
  const saves: (ReturnType<typeof deferred> & { value: boolean })[] = [];
  const save = vi.fn((_titleId: string, removed: boolean) => {
    const pending = deferred();
    saves.push({ ...pending, value: removed });
    return pending.promise;
  });
  const reload = vi.fn();
  // The stack is the app's, so it outlives the body.
  const tree = (read: ContinueCardMovie[] | null) => (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        {read && (
          <Body
            cards={read}
            titleIdOf={titleIdOf}
            save={save}
            reload={reload}
          />
        )}
      </SnackbarProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree(cards));
  const row = () => within(screen.getByRole('list', { name: 'Row' }));
  return {
    save,
    reload,
    /** The body's next read landing. */
    read: (next: ContinueCardMovie[]) => rerender(tree(next)),
    /** The body unmounting: another tab, another page. */
    leave: () => rerender(tree(null)),
    remove: (cardId: string) =>
      fireEvent.click(row().getByRole('button', { name: cardId })),
    /** The route's answer: the value it was sent, stored. */
    answer: (nth: number) =>
      act(async () => saves[nth].resolve(saves[nth].value)),
    refuse: (nth: number) =>
      act(async () => saves[nth].reject(new Error('refused'))),
    shown: () =>
      row()
        .queryAllByRole('button')
        .map((button) => button.textContent),
  };
}

/** What every notice up says, oldest first. */
const notices = () =>
  screen.queryAllByText(/^Removed “/).map((message) => message.textContent);

/** One of the buttons on the notice naming `title`. */
function onNotice(title: string, name: 'Undo' | 'Dismiss') {
  const card = screen
    .getAllByRole('status')
    .find((status) => within(status).queryByText(removedLine(title)));
  if (card === undefined) throw new Error(`no notice names ${title}`);
  return within(card).getByRole('button', { name });
}

const removedLine = (title: string) =>
  `Removed “${title}” from Continue Watching.`;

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

describe('useContinueRemoval: the notice', () => {
  it('rises only once the save is stored', async () => {
    const row = renderRemoval([A, B, C]);

    row.remove('b');
    expect(notices()).toEqual([]);

    await row.answer(0);
    expect(notices()).toEqual([removedLine('Bravo')]);
    expect(onNotice('Bravo', 'Undo')).toBeTruthy();
  });

  it('is one per title, and a refused removal raises none', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    row.remove('b');
    row.remove('c');

    await row.answer(0);
    await row.refuse(1);
    await row.answer(2);

    expect(notices()).toEqual([removedLine('Alpha'), removedLine('Charlie')]);
  });

  it('is closed by its ✕, and the title stays removed', async () => {
    const row = renderRemoval([A, B]);
    row.remove('a');
    await row.answer(0);

    fireEvent.click(onNotice('Alpha', 'Dismiss'));

    await waitFor(() => expect(notices()).toEqual([]));
    expect(row.shown()).toEqual(['b']);
    expect(row.save).toHaveBeenCalledTimes(1);
    expect(row.reload).toHaveBeenCalledTimes(1);
  });
});

describe('useContinueRemoval: Undo', () => {
  it('saves false, reads again, and the title is back where the read has it', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('b');
    await row.answer(0);
    row.read([A, C]);

    fireEvent.click(onNotice('Bravo', 'Undo'));
    await waitFor(() => expect(notices()).toEqual([]));
    expect(row.save).toHaveBeenCalledTimes(2);
    expect(row.save).toHaveBeenLastCalledWith('b', false);
    expect(row.reload).toHaveBeenCalledTimes(1);

    await row.answer(1);
    expect(row.reload).toHaveBeenCalledTimes(2);

    row.read([A, B, C]);
    expect(row.shown()).toEqual(['a', 'b', 'c']);
    expect(notices()).toEqual([]);
  });

  it('undoes only the title its notice names', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    row.remove('b');
    await row.answer(0);
    await row.answer(1);

    fireEvent.click(onNotice('Alpha', 'Undo'));
    await row.answer(2);
    row.read([A, C]);

    expect(row.save).toHaveBeenLastCalledWith('a', false);
    expect(row.shown()).toEqual(['a', 'c']);
    await waitFor(() => expect(notices()).toEqual([removedLine('Bravo')]));
  });

  it('leaves the title out when refused, and raises and reads nothing', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('b');
    await row.answer(0);

    fireEvent.click(onNotice('Bravo', 'Undo'));
    await row.refuse(1);

    expect(row.shown()).toEqual(['a', 'c']);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
    expect(row.reload).toHaveBeenCalledTimes(1);
  });
});

describe('useContinueRemoval: the 7 seconds', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('takes each notice off 7s after it rose, and the title stays removed', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    await row.answer(0);
    await advanceClock(3_000);
    row.remove('b');
    await row.answer(1);

    await advanceClock(3_999);
    expect(notices()).toEqual([removedLine('Alpha'), removedLine('Bravo')]);

    await advanceClock(1);
    await advanceClock(HOLD);
    expect(notices()).toEqual([removedLine('Bravo')]);

    await advanceClock(3_000);
    expect(notices()).toEqual([]);
    expect(row.shown()).toEqual(['c']);
    expect(row.save).toHaveBeenCalledTimes(2);
  });

  it('takes its notices and its timers with the body', async () => {
    const row = renderRemoval([A, B, C]);
    row.remove('a');
    row.remove('b');
    await row.answer(0);
    await row.answer(1);
    expect(notices()).toHaveLength(2);

    row.leave();

    await advanceClock(HOLD);
    expect(notices()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('useContinueRemoval: a save still on its way when the body leaves', () => {
  it('raises no notice and reads nothing when a removal lands', async () => {
    const row = renderRemoval([A, B]);
    row.remove('a');

    row.leave();
    await row.answer(0);

    expect(row.save).toHaveBeenCalledExactlyOnceWith('a', true);
    expect(notices()).toEqual([]);
    expect(row.reload).not.toHaveBeenCalled();
  });

  it('reads nothing when an Undo lands', async () => {
    const row = renderRemoval([A, B]);
    row.remove('a');
    await row.answer(0);
    fireEvent.click(onNotice('Alpha', 'Undo'));

    row.leave();
    await row.answer(1);

    expect(row.save).toHaveBeenLastCalledWith('a', false);
    expect(row.reload).toHaveBeenCalledTimes(1);
  });
});
