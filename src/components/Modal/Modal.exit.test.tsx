import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { Modal } from '@/components';
import { EXIT_MS } from '@/hooks/useExit/useExit';
import type { ModalProps } from './Modal';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { tickClock } from '@/test-support/tickClock/tickClock';

/**
 * 93, Motion, Phase 6 (issue #904): the Modal's **Exit**. Closed, it is still
 * drawn for `durFast`, going back the way it came; only a picture by then:
 * inert, hidden from assistive technology, its focus handed back and its caller
 * told. It holds all it draws, words, size and face; opened again, it is fresh.
 */

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const onClose = vi.fn<() => void>();

beforeEach(() => {
  onClose.mockReset();
});

function Host(props: Partial<ModalProps>) {
  return (
    <ThemeProvider theme={theme}>
      <button type="button">On the page</button>
      <Modal open title="Delete “Heat”?" onClose={onClose} {...props}>
        {props.children ?? (
          <>
            <p>It can’t be undone.</p>
            <input aria-label="Note" />
          </>
        )}
      </Modal>
    </ThemeProvider>
  );
}

const pageButton = () => screen.getByRole('button', { name: 'On the page' });

/** Every card drawn, a leaving one among them, which no role query finds. */
const cards = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
const card = () => {
  expect(cards()).toHaveLength(1);
  return cards()[0];
};
const scrim = () => card().parentElement as HTMLElement;
const note = () => card().querySelector('input') as HTMLInputElement;

/** Opens the dialog from the page's button, then closes it. */
function closeFromPage(
  opened: Partial<ModalProps> = {},
  closed: Partial<ModalProps> = opened
) {
  const view = render(<Host {...opened} open={false} />);
  pageButton().focus();
  view.rerender(<Host {...opened} />);
  view.rerender(<Host {...closed} open={false} />);
  return view;
}

/** An element's animation, its fill mode written either way. */
function animationOf(element: HTMLElement) {
  const style = resolvedStyle(element);
  return `${style['animation'] ?? ''} ${style['animation-fill-mode'] ?? ''}`;
}

describe('Modal: how it leaves', () => {
  it.each([
    ['its card on ffPopOut', card, 'ffPopOut'],
    ['its scrim on ffFadeOut', scrim, 'ffFadeOut'],
  ])(
    'sends %s over durFast on easeIn, holding the last frame',
    (_what, element, name) => {
      closeFromPage();

      const animation = animationOf(element());
      expect(animation).toContain(
        normCss(`${name} ${theme.motion.durFast} ${theme.motion.easeIn}`)
      );
      expect(animation).toMatch(/\b(forwards|both)\b/);
    }
  );

  it('is drawn for durFast, then removed', () => {
    closeFromPage();

    tickClock(EXIT_MS - 1);
    expect(cards()).toHaveLength(1);

    tickClock(1);
    expect(cards()).toHaveLength(0);
  });

  it('goes at once with a page that goes, and leaves no timer', () => {
    const { unmount } = closeFromPage();
    expect(cards()).toHaveLength(1);
    // jsdom's own, one per focus moved, run out first.
    tickClock(0);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(cards()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Modal: leaving, only a picture', () => {
  it('is inert and hidden from assistive technology, scrim and all', () => {
    closeFromPage();

    // On the scrim or above it: an inert scrim is what lets a press through.
    expect(scrim().closest('[inert]')).not.toBeNull();
    expect(scrim().closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('has already handed focus back', () => {
    closeFromPage();

    expect(cards()).toHaveLength(1);
    expect(document.activeElement).toBe(pageButton());
  });

  it('does not take focus back from the page when it is removed', () => {
    closeFromPage();
    expect(cards()).toHaveLength(1);
    pageButton().blur();

    tickClock(EXIT_MS);

    expect(document.activeElement).toBe(document.body);
  });

  it('asks nothing on Escape or a press on its scrim', () => {
    closeFromPage();

    fireEvent.keyDown(pageButton(), { key: 'Escape' });
    fireEvent.click(scrim());

    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves Tab to the page', () => {
    closeFromPage();
    expect(cards()).toHaveLength(1);

    // `fireEvent` answers false for a key whose default was prevented.
    expect(fireEvent.keyDown(pageButton(), { key: 'Tab' })).toBe(true);
    expect(document.activeElement).toBe(pageButton());
  });
});

describe('Modal: leaving as it was', () => {
  it('keeps its words when the caller’s change as it closes, and after', () => {
    const emptied = { title: 'Delete “”?', children: <p>Nothing.</p> };
    const { rerender } = closeFromPage({ subtitle: 'For good.' }, emptied);
    const words = ['Delete “Heat”?', 'For good.', 'It can’t be undone.'];
    for (const line of words) expect(card().textContent).toContain(line);

    rerender(<Host {...emptied} open={false} />);

    for (const line of words) expect(card().textContent).toContain(line);
    expect(card().textContent).not.toContain('Nothing.');
  });

  it('keeps its size', () => {
    closeFromPage({ size: 'narrow' }, { size: 'wide' });

    expect(resolvedStyle(card()).width).toBe('440px');
  });

  it('keeps its bare face', () => {
    closeFromPage({ bare: true }, { bare: false });

    expect(card().getAttribute('aria-label')).toBe('Delete “Heat”?');
    expect(card().querySelector('h2')).toBeNull();
  });

  it('keeps its loader', () => {
    closeFromPage({ loader: 'Deleting “Heat”' }, { loader: undefined });

    expect(card().textContent).toContain('Deleting “Heat”');
  });

  it('keeps what was typed in it', () => {
    const { rerender } = render(<Host />);
    fireEvent.change(note(), { target: { value: 'Seen twice' } });

    rerender(<Host open={false} />);

    expect(note().value).toBe('Seen twice');
  });
});

describe('Modal: opened again during its Exit', () => {
  function reopen() {
    const { rerender } = render(<Host />);
    fireEvent.change(note(), { target: { value: 'Seen twice' } });
    rerender(<Host open={false} />);
    tickClock(EXIT_MS - 1);
    expect(note().value).toBe('Seen twice');

    rerender(<Host title="Delete “Coco”?" />);
  }

  it('is a new opening: one card, its content afresh, focus moved in', () => {
    reopen();

    expect(card().textContent).toContain('Delete “Coco”?');
    expect(note().value).toBe('');
    expect(card().closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(document.activeElement).toBe(card());
  });

  it('arrives as any opening does, and stays', () => {
    reopen();

    expect(animationOf(card())).toContain(
      normCss(`ffPop ${theme.motion.durSlow} ${theme.motion.easeOut}`)
    );
    tickClock(EXIT_MS);
    expect(screen.getByRole('dialog', { name: 'Delete “Coco”?' })).toBe(card());
  });
});
