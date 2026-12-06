import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PosterCard } from './PosterCard';
import { theme } from '@/styles/theme';
import type { PosterCardMovie } from '@/types';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { makePosterCardMovie } from '@/test-support/makePosterCardMovie/makePosterCardMovie';

/**
 * 83, Rating bands, Phase 3 (issue #780).
 *
 * The card hands its `scoreScale` to `StarRating` as `valueScale`: `'points'`
 * prints the **Score label** (`8.7`), `'percent'` the **Percent label**
 * (`87%`), the `TMDB` tag after either.
 */

type Scale = 'points' | 'percent';

/** A card specimen at the given scale. */
const cardAt = (
  scoreScale: Scale,
  overrides: Partial<PosterCardMovie> = {}
): PosterCardMovie =>
  ({ ...makePosterCardMovie(overrides), scoreScale }) as PosterCardMovie;

function renderCard(movie: PosterCardMovie) {
  return render(
    <ThemeProvider theme={theme}>
      <PosterCard
        movie={movie}
        onOpen={() => undefined}
        onToggleFavorite={() => undefined}
      />
    </ThemeProvider>
  );
}

describe('PosterCard: scoreScale', () => {
  it("prints the Score label under 'points'", () => {
    renderCard(cardAt('points', { rating: 87, ratingSource: 'household' }));

    expect(screen.getByText('8.7')).toBeTruthy();
    expect(screen.queryByText('87%')).toBeNull();
  });

  it("prints the Percent label under 'percent'", () => {
    renderCard(cardAt('percent', { rating: 87, ratingSource: 'household' }));

    expect(screen.getByText('87%')).toBeTruthy();
    expect(screen.queryByText('8.7')).toBeNull();
  });

  it("prints a TMDB rating's percent with the TMDB tag after it", () => {
    renderCard(cardAt('percent', { rating: 87, ratingSource: 'tmdb' }));

    expect(comesBefore(screen.getByText('87%'), screen.getByText('TMDB'))).toBe(
      true
    );
  });

  it('prints no number for an unrated card under either scale', () => {
    for (const scale of ['points', 'percent'] as const) {
      const { container, unmount } = renderCard(
        cardAt(scale, { rating: null, ratingSource: null, title: 'Untitled' })
      );

      expect(container.textContent).not.toMatch(/\d/);
      unmount();
    }
  });
});
