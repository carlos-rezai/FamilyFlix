import { describe, it, expect, vi } from 'vitest';
import { render, screen, act, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ThenPill } from './ThenPill';
import { theme } from '@/styles/theme';
import type { GenreListPayload } from '@/types';
import type { UseNextGenresResult } from '../useNextGenres/useNextGenres';

// 80, Second genre: the **Then pill**'s one rule, with its read handed in.
// Drawn once the read lands with something to offer, or after a failure when
// its pick is in the URL, then with _Any_ alone; nothing otherwise.

const NEXT: GenreListPayload = {
  total: 3,
  genres: [
    { id: 'g3', name: 'Drama', count: 1 },
    { id: 'g2', name: 'Comedy', count: 2 },
  ],
};

const NOTHING: GenreListPayload = { total: 0, genres: [] };

const landed = (list: GenreListPayload): UseNextGenresResult => ({
  list,
  landed: true,
  failed: false,
});

const FAILED: UseNextGenresResult = {
  list: NOTHING,
  landed: true,
  failed: true,
};

function renderPill(
  read: UseNextGenresResult,
  picked?: string,
  onPick: (genre: string) => void = () => undefined
) {
  return render(
    <ThemeProvider theme={theme}>
      <ThenPill
        caption="Horror with"
        read={read}
        picked={picked}
        onPick={onPick}
      />
    </ThemeProvider>
  );
}

const queryPill = () => screen.queryByRole('button', { name: /^Horror with:/ });

/** The open menu's rows, each its label and count run together. */
function rowsOf(pill: HTMLElement): string[] {
  act(() => pill.click());
  return within(pill.parentElement as HTMLElement)
    .getAllByRole('menuitem')
    .map((row) => (row.textContent ?? '').replace(/\s+/g, ''));
}

describe('ThenPill: when it is drawn', () => {
  it('is hidden before its read lands', () => {
    renderPill({ list: NOTHING, landed: false, failed: false });

    expect(queryPill()).toBeNull();
  });

  it('is hidden when the read has nothing to offer', () => {
    renderPill(landed({ total: 2, genres: [] }), 'Comedy');

    expect(queryPill()).toBeNull();
  });

  it('is hidden after a failed read with no pick', () => {
    renderPill(FAILED);

    expect(queryPill()).toBeNull();
  });

  it('shows the pick with Any alone after a failed read', () => {
    renderPill(FAILED, 'Comedy');

    const pill = screen.getByRole('button', { name: 'Horror with: Comedy' });
    expect(rowsOf(pill)).toEqual(['Any0']);
  });

  it('is drawn at Any, offering the Next genres busiest first', () => {
    renderPill(landed(NEXT));

    const pill = screen.getByRole('button', { name: 'Horror with: Any' });
    expect(rowsOf(pill)).toEqual(['Any3', 'Comedy2', 'Drama1']);
  });
});

describe('ThenPill: a pick', () => {
  it('calls the setter with the genre picked', () => {
    const onPick = vi.fn<(genre: string) => void>();
    renderPill(landed(NEXT), undefined, onPick);

    const pill = screen.getByRole('button', { name: 'Horror with: Any' });
    act(() => pill.click());
    act(() =>
      within(pill.parentElement as HTMLElement)
        .getByRole('menuitem', { name: /^Comedy/ })
        .click()
    );

    expect(onPick).toHaveBeenCalledWith('Comedy');
  });

  it('calls the setter with the empty string for Any', () => {
    const onPick = vi.fn<(genre: string) => void>();
    renderPill(landed(NEXT), 'Comedy', onPick);

    const pill = screen.getByRole('button', { name: 'Horror with: Comedy' });
    act(() => pill.click());
    act(() =>
      within(pill.parentElement as HTMLElement)
        .getByRole('menuitem', { name: /^Any/ })
        .click()
    );

    expect(onPick).toHaveBeenCalledWith('');
  });
});

// Genre with (issue #760): the caption is the caller's, not a fixed _Then_,
// and it is the pill's accessible name.

describe('ThenPill: its caption', () => {
  it('reads the caption it is handed over its value, as its accessible name', () => {
    render(
      <ThemeProvider theme={theme}>
        <ThenPill
          caption="and"
          read={landed(NEXT)}
          picked="Comedy"
          onPick={() => undefined}
        />
      </ThemeProvider>
    );

    const pill = screen.getByRole('button', { name: 'and: Comedy' });
    expect(within(pill).getByText('and')).toBeTruthy();
    expect(screen.queryByText('Then')).toBeNull();
  });
});
