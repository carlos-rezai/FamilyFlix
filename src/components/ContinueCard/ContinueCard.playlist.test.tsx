import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ContinueCard } from './ContinueCard';
import { theme } from '@/styles/theme';
import type { PosterCollageTile } from '@/types';
import { makeContinueCardMovie } from '@/test-support/makeContinueCardMovie/makeContinueCardMovie';

/**
 * 89, Playlists, Phase 12 (issue #852): the card's third face, a started
 * playlist's: the **Poster collage** in place of the poster and its Wordmark,
 * and the **Playlist tag**. Named by the playlist, as a film's card is by the
 * film.
 */

const tile = (posterUrl: string | null): PosterCollageTile => ({
  posterUrl,
  g1: '#1f2a3a',
  g2: '#3a6a8a',
});

const POSTERS = ['/api/images/a/poster.jpg', '/api/images/b/poster.jpg'];

function renderPlaylist(collage = POSTERS.map(tile), onOpen = vi.fn()) {
  const { container } = render(
    <ThemeProvider theme={theme}>
      <ContinueCard
        movie={makeContinueCardMovie({
          id: 'fri',
          title: 'Friday family night',
          resumeLabel: '3 of 9 · Resume S01E04',
          progress: 25,
          playlist: true,
          collage,
        })}
        onOpen={onOpen}
      />
    </ThemeProvider>
  );
  return { container, onOpen };
}

describe('ContinueCard: a playlist', () => {
  it('draws the collage’s posters, in order, for its art', () => {
    const { container } = renderPlaylist();

    expect(
      [...container.querySelectorAll('img')].map((img) =>
        img.getAttribute('src')
      )
    ).toEqual(POSTERS);
  });

  it('never loads them lazily, as the card’s art never is', () => {
    const { container } = renderPlaylist();

    const posters = [...container.querySelectorAll('img')];
    expect(posters).toHaveLength(2);
    for (const poster of posters) {
      expect(poster.hasAttribute('loading')).toBe(false);
      expect(poster.hasAttribute('decoding')).toBe(false);
    }
  });

  it('draws no Wordmark over a collage without a poster', () => {
    renderPlaylist([tile(null), tile(null)]);

    expect(screen.queryByText('Flix')).toBeNull();
  });

  it('wears the Playlist tag', () => {
    renderPlaylist();

    expect(screen.getByText(/^playlist$/i)).toBeDefined();
  });

  it('is named by the playlist, over its label and its progress', () => {
    renderPlaylist();

    expect(
      screen.getByRole('button', { name: 'Friday family night' })
    ).toBeDefined();
    expect(screen.getByText('3 of 9 · Resume S01E04')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '25'
    );
  });

  it.each(['Enter', ' '])('is reached by Tab and opened by “%s”', (key) => {
    const { onOpen } = renderPlaylist();
    const card = screen.getByRole('button', { name: 'Friday family night' });

    card.focus();
    expect(document.activeElement).toBe(card);
    fireEvent.keyDown(card, { key });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('ContinueCard: a film', () => {
  it('wears no Playlist tag', () => {
    render(
      <ThemeProvider theme={theme}>
        <ContinueCard movie={makeContinueCardMovie()} onOpen={vi.fn()} />
      </ThemeProvider>
    );

    expect(screen.queryByText(/^playlist$/i)).toBeNull();
  });
});
