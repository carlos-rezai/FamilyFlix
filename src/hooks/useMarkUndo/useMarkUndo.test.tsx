import { useEffect } from 'react';
import { describe, it, expect, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { useMarkUndo } from './useMarkUndo';

/**
 * 88, Watched edit, the refactor (issue #834): only the latest mark can be
 * undone. `useMarkUndo(titleId)` answers `startMark`, called on every press:
 * it takes the standing **Undo notice** off and answers that mark's own
 * `offerUndo(message, onUndo)`, called once the mark is stored. An offer
 * raises the notice unless a newer mark has started, the title on screen has
 * changed, or the screen has gone. On the real **Snackbar stack**; the
 * notice's 7 seconds are `useUndoNotice`'s suite's to prove.
 */

type StartMark = ReturnType<typeof useMarkUndo>;
type OfferUndo = ReturnType<StartMark>;

/** A detail page that hands its hook out, so a test can press and answer. */
function Page({
  titleId,
  onReady,
}: {
  titleId: string | null;
  onReady: (startMark: StartMark) => void;
}) {
  const startMark = useMarkUndo(titleId);
  useEffect(() => onReady(startMark));
  return null;
}

function renderPage() {
  let held: StartMark | undefined;
  const hold = (startMark: StartMark) => {
    held = startMark;
  };
  // The stack is the app's, so it outlives the page.
  const tree = (titleId: string | null, present = true) => (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        {present && <Page titleId={titleId} onReady={hold} />}
      </SnackbarProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree('heat'));
  return {
    startMark: (): OfferUndo => {
      let offerUndo: OfferUndo | undefined;
      act(() => {
        offerUndo = held?.();
      });
      if (offerUndo === undefined) throw new Error('the page never rendered');
      return offerUndo;
    },
    /** The page drawn again, for `titleId`. */
    show: (titleId: string | null) => rerender(tree(titleId)),
    /** The page unmounting: Back, or the player. */
    leave: () => rerender(tree('heat', false)),
  };
}

/** A mark stored: it offers its _Undo_. */
const offer = (
  offerUndo: OfferUndo,
  message: string,
  onUndo: () => void = () => undefined
) => act(() => offerUndo(message, onUndo));

/** What every notice on the stack offers to undo, in order. */
const notices = () =>
  ['First.', 'Second.'].filter((message) => screen.queryByText(message));

describe('useMarkUndo: a mark’s offer', () => {
  it('raises nothing until the mark offers', () => {
    const page = renderPage();

    const offerUndo = page.startMark();
    expect(notices()).toEqual([]);
    offer(offerUndo, 'First.');

    expect(notices()).toEqual(['First.']);
  });

  it('runs its onUndo on Undo, and not before', async () => {
    const page = renderPage();
    const onUndo = vi.fn();

    offer(page.startMark(), 'First.', onUndo);
    expect(onUndo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onUndo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(notices()).toEqual([]));
  });
});

describe('useMarkUndo: only the latest mark', () => {
  it('takes the standing notice off when the next mark starts', async () => {
    const page = renderPage();
    const onUndo = vi.fn();
    offer(page.startMark(), 'First.', onUndo);

    const second = page.startMark();
    await waitFor(() => expect(notices()).toEqual([]));
    expect(onUndo).not.toHaveBeenCalled();
    offer(second, 'Second.');

    expect(notices()).toEqual(['Second.']);
  });

  it('raises nothing for an older mark, answered before the newer or after', () => {
    const page = renderPage();
    const first = page.startMark();
    const second = page.startMark();

    offer(first, 'First.');
    expect(notices()).toEqual([]);
    offer(second, 'Second.');
    offer(first, 'First.');

    expect(notices()).toEqual(['Second.']);
  });

  it('is silenced by a mark that offers nothing', () => {
    const page = renderPage();
    const first = page.startMark();
    page.startMark();

    offer(first, 'First.');

    expect(notices()).toEqual([]);
  });
});

describe('useMarkUndo: the title on screen', () => {
  it('takes the standing notice off when it changes', async () => {
    const page = renderPage();
    offer(page.startMark(), 'First.');

    page.show('coco');

    await waitFor(() => expect(notices()).toEqual([]));
  });

  it('raises nothing for a mark on the title before', () => {
    const page = renderPage();
    const first = page.startMark();
    page.show('coco');

    offer(first, 'First.');

    expect(notices()).toEqual([]);
  });

  it('lets the next title’s marks offer theirs', () => {
    const page = renderPage();
    page.startMark();
    page.show('coco');

    offer(page.startMark(), 'Second.');

    expect(notices()).toEqual(['Second.']);
  });

  it('leaves the notice up when the same title is drawn again', () => {
    const page = renderPage();
    offer(page.startMark(), 'First.');

    page.show('heat');

    expect(notices()).toEqual(['First.']);
  });
});

describe('useMarkUndo: once the screen has gone', () => {
  it('takes the standing notice off', async () => {
    const page = renderPage();
    offer(page.startMark(), 'First.');

    page.leave();

    await waitFor(() => expect(notices()).toEqual([]));
  });

  it('raises nothing', () => {
    const page = renderPage();
    const first = page.startMark();
    page.leave();

    offer(first, 'First.');

    expect(notices()).toEqual([]);
  });
});
