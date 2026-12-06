import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { StarRating } from './StarRating';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { drawnStars } from '@/test-support/drawnStars/drawnStars';

function renderStars(props: Parameters<typeof StarRating>[0]) {
  return render(
    <ThemeProvider theme={theme}>
      <StarRating {...props} />
    </ThemeProvider>
  );
}

describe('StarRating', () => {
  it('renders five stars for an unrated (0%) movie without crashing or blanking', () => {
    const { container } = renderStars({ rating: 0 });
    expect(drawnStars(container)).toHaveLength(5);
  });

  it('shows the Score label, out of ten, when showValue is set', () => {
    const { getByText } = renderStars({ rating: 80, showValue: true });
    expect(getByText('8.0')).toBeTruthy();
  });
});

/**
 * An unrated movie and a movie someone scored nought are different facts, and
 * until now this atom printed `0.0` for both. It now takes the absence itself
 * rather than a percent standing in for one, and drops the *number* while
 * keeping the *stars* — the row is fixed furniture in a fixed-height tile, so
 * removing it would leave the cards in a row uneven.
 */
describe('StarRating — unrated is not zero', () => {
  it('suppresses the numeric value for an unrated movie even with showValue', () => {
    const { container, queryByText } = renderStars({
      rating: null,
      showValue: true,
    });

    expect(drawnStars(container)).toHaveLength(5);
    expect(queryByText('0.0')).toBeNull();
  });

  it('still prints 0.0 for a movie genuinely rated zero', () => {
    const { getByText } = renderStars({ rating: 0, showValue: true });
    expect(getByText('0.0')).toBeTruthy();
  });
});

/**
 * 26 — TMDB ratings (issue #370): a TMDB-sourced rating is drawn as
 * **TMDB-marked stars** — the same row in the same accent, and a `tag` after
 * the value. The atom stays domain-free: it is
 * handed the word, it does not know what TMDB is.
 */
describe('StarRating — the tag', () => {
  /** `colors.accent`, as the browser resolves it. */
  const ACCENT = 'rgb(217, 122, 78)';

  /** The first drawn star, whose `currentColor` is its filled share's ink. */
  function filledStars(): SVGSVGElement {
    const [star] = drawnStars(document.body);
    if (star === undefined) throw new Error('no star drawn');
    return star;
  }

  it('changes nothing without a tag: the accent fill, nothing after the value', () => {
    const { container } = renderStars({ rating: 80, showValue: true });

    expect(getComputedStyle(filledStars()).color).toBe(ACCENT);
    expect(drawnStars(container)).toHaveLength(5);
    expect(container.textContent).toBe('8.0');
  });

  it('keeps the filled stars in the accent when tagged', () => {
    renderStars({ rating: 80, showValue: true, tag: 'TMDB' });

    expect(getComputedStyle(filledStars()).color).toBe(ACCENT);
  });

  it('draws the tag as readable text after the value', () => {
    renderStars({ rating: 70, showValue: true, tag: 'TMDB' });

    const value = screen.getByText('7.0');
    const tag = screen.getByText('TMDB');
    expect(comesBefore(value, tag)).toBe(true);
  });
});

/**
 * 82, Precise ratings, Phase 3 (issue #773): the number beside the stars is
 * the **Score label**, the Shown rating in points to one decimal, so a 6.6
 * and a 7.4 print apart where both once read `3.5`.
 */
describe('StarRating: the Score label', () => {
  it('prints a precise score to one decimal: 54 reads 5.4', () => {
    const { container } = renderStars({ rating: 54, showValue: true });

    expect(drawnStars(container)).toHaveLength(5);
    expect(container.textContent).toBe('5.4');
  });

  it('prints no number for an unrated title', () => {
    const { container } = renderStars({ rating: null, showValue: true });

    expect(drawnStars(container)).toHaveLength(5);
    expect(container.textContent).toBe('');
  });

  it('prints 0.0 for a stored 0', () => {
    const { container } = renderStars({ rating: 0, showValue: true });

    expect(drawnStars(container)).toHaveLength(5);
    expect(container.textContent).toBe('0.0');
  });

  it('prints the TMDB tag after the number', () => {
    renderStars({ rating: 74, showValue: true, tag: 'TMDB' });

    const value = screen.getByText('7.4');
    const tag = screen.getByText('TMDB');
    expect(comesBefore(value, tag)).toBe(true);
  });
});
