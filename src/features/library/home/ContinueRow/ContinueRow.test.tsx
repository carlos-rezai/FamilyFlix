import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ContinueRow, type ContinueRowProps } from './ContinueRow';
import { theme } from '@/styles/theme';
import type { ContinueCardMovie } from '@/types';
import { makeContinueCardMovie } from '@/test-support/makeContinueCardMovie/makeContinueCardMovie';

/** Two movies part-way through, each with its own label and progress. */
const STARTED: ContinueCardMovie[] = [
  makeContinueCardMovie({
    id: 'a1',
    title: 'Northwind',
    resumeLabel: 'Resume · 25:00 of 1:40:00',
    progress: 25,
  }),
  makeContinueCardMovie({
    id: 'a2',
    title: 'Ironclad',
    resumeLabel: 'Resume · 42:00',
    progress: 5,
  }),
];

function renderRow(props: Partial<ContinueRowProps> = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <ContinueRow movies={STARTED} onRemove={() => undefined} {...props} />
    </ThemeProvider>
  );
}

describe('ContinueRow', () => {
  it('names the row region and its heading “Continue Watching”', () => {
    renderRow();

    expect(
      screen.getByRole('region', { name: 'Continue Watching' })
    ).toBeDefined();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Continue Watching' })
    ).toBeDefined();
  });

  it('renders a resume tile per in-progress movie', () => {
    renderRow();

    expect(screen.getByText('Northwind')).toBeDefined();
    expect(screen.getByText('Ironclad')).toBeDefined();
  });

  it('shows each tile its own resume label', () => {
    renderRow();

    expect(screen.getByText('Resume · 25:00 of 1:40:00')).toBeDefined();
    expect(screen.getByText('Resume · 42:00')).toBeDefined();
  });

  it('renders nothing at all when nothing is in progress — no heading, no empty shelf', () => {
    const { container } = renderRow({ movies: [] });

    expect(container.innerHTML).toBe('');
    expect(screen.queryByText(/continue watching/i)).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('raises onOpenMovie with the id of the tile that was clicked', () => {
    const onOpenMovie = vi.fn();
    renderRow({ onOpenMovie });

    fireEvent.click(screen.getByText('Ironclad'));

    expect(onOpenMovie).toHaveBeenCalledWith('a2');
  });

  it('offers no “View all” — the row is not a genre and has no full page', () => {
    renderRow();

    expect(screen.queryByRole('button', { name: /view all/i })).toBeNull();
  });

  it('renders without an open callback, since it is optional', () => {
    renderRow();

    fireEvent.click(screen.getByText('Northwind'));

    expect(
      screen.getByRole('region', { name: 'Continue Watching' })
    ).toBeDefined();
  });
});

/**
 * 87, Continue edit, Phase 2 (issue #816): the row owns the **Continue edit**,
 * one boolean, and draws the pill and the hint.
 */
describe('ContinueRow: the Continue edit', () => {
  const HINT = 'Remove titles from this row. Your progress is kept.';

  const edit = () =>
    screen.getByRole('button', { name: 'Edit Continue Watching' });
  const done = () =>
    screen.getByRole('button', { name: 'Done editing Continue Watching' });
  const removes = () => screen.queryAllByRole('button', { name: /^Remove “/ });

  function row(props: Partial<ContinueRowProps> = {}) {
    return (
      <ThemeProvider theme={theme}>
        <ContinueRow movies={STARTED} onRemove={() => undefined} {...props} />
      </ThemeProvider>
    );
  }

  it('starts out of edit mode, the pill offering it, with no hint', () => {
    render(row());

    expect(edit()).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
    expect(removes()).toEqual([]);
  });

  it('puts Remove on every card and says so in a status', () => {
    render(row());

    fireEvent.click(edit());

    expect(done()).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe(HINT);
    expect(
      removes().map((button) => button.getAttribute('aria-label'))
    ).toEqual([
      'Remove “Northwind” from Continue Watching',
      'Remove “Ironclad” from Continue Watching',
    ]);
  });

  it('goes back on Done: cards that open, no hint', () => {
    const onOpenMovie = vi.fn();
    render(row({ onOpenMovie }));
    fireEvent.click(edit());

    fireEvent.click(done());

    expect(edit()).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
    expect(removes()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Ironclad' }));
    expect(onOpenMovie).toHaveBeenCalledExactlyOnceWith('a2');
  });

  it('raises onRemove with the id of the card, and opens nothing', () => {
    const onRemove = vi.fn();
    const onOpenMovie = vi.fn();
    render(row({ onRemove, onOpenMovie }));
    fireEvent.click(edit());

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove “Ironclad” from Continue Watching',
      })
    );

    expect(onRemove).toHaveBeenCalledExactlyOnceWith('a2');
    expect(onOpenMovie).not.toHaveBeenCalled();
  });

  it('is out of edit mode when a card comes back to playlists left alone', () => {
    const playlists = [
      {
        movie: makeContinueCardMovie({ id: 'fri', title: 'Friday' }),
        onOpen: () => undefined,
      },
    ];
    const { rerender } = render(row({ playlists }));
    fireEvent.click(edit());

    rerender(row({ playlists, movies: [] }));
    expect(screen.getByRole('button', { name: 'Friday' })).toBeDefined();

    rerender(row({ playlists }));
    expect(edit()).toBeDefined();
    expect(removes()).toEqual([]);
  });

  it('draws nothing once emptied, and is still in edit mode when a card comes back', () => {
    const { container, rerender } = render(row());
    fireEvent.click(edit());

    rerender(row({ movies: [] }));
    expect(container.innerHTML).toBe('');

    rerender(row({ movies: [STARTED[0]] }));
    expect(done()).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe(HINT);
    expect(removes()).toHaveLength(1);
  });
});
