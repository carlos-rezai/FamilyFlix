// 82 — Precise ratings, Phase 2: "the fill" (issue #772).
//
// The card draws its rating through `StarRating`, whose props are unchanged,
// so the card follows the strip: five boxed stars, each clipped to its own
// `starFill`, and a household 3½ ★ a clean half of the fourth.

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PosterCard } from './PosterCard';
import { theme } from '@/styles/theme';
import type { PosterCardMovie } from '@/types';
import { makePosterCardMovie } from '@/test-support/makePosterCardMovie/makePosterCardMovie';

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

/**
 * How full each star is drawn: every overlay measured as a percentage of its
 * star.
 */
function fills(container: HTMLElement): number[] {
  return Array.from(container.querySelectorAll<HTMLElement>('span'))
    .filter((candidate) => getComputedStyle(candidate).width.endsWith('%'))
    .map((overlay) => parseFloat(getComputedStyle(overlay).width));
}

describe('PosterCard — the stars at the exact score', () => {
  it('draws a household 3½ ★ as a clean half of the fourth star', () => {
    const { container } = renderCard(
      makePosterCardMovie({ rating: 70, ratingSource: 'household' })
    );

    expect(fills(container)).toEqual([100, 100, 100, 50, 0]);
  });

  it('draws five empty stars for an unrated card', () => {
    const { container } = renderCard(
      makePosterCardMovie({ rating: null, ratingSource: null })
    );

    expect(fills(container)).toEqual([0, 0, 0, 0, 0]);
  });
});
