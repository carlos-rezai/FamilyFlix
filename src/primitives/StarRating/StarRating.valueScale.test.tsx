import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { StarRating } from './StarRating';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';

/**
 * 83, Rating bands, Phase 3 (issue #780).
 *
 * `valueScale` picks the number the strip prints: `'points'` (the default)
 * the **Score label** out of ten, `'percent'` the **Percent label**. Either
 * way the `tag` follows the number, and an unrated title prints no number.
 */

type Props = Parameters<typeof StarRating>[0] & {
  valueScale?: 'points' | 'percent';
};

function renderStars(props: Props) {
  return render(
    <ThemeProvider theme={theme}>
      <StarRating {...(props as Parameters<typeof StarRating>[0])} />
    </ThemeProvider>
  );
}

describe('StarRating: valueScale', () => {
  it('prints the Score label by default', () => {
    renderStars({ rating: 87, showValue: true });

    expect(screen.getByText('8.7')).toBeTruthy();
    expect(screen.queryByText('87%')).toBeNull();
  });

  it("prints the Score label under 'points'", () => {
    renderStars({ rating: 87, showValue: true, valueScale: 'points' });

    expect(screen.getByText('8.7')).toBeTruthy();
    expect(screen.queryByText('87%')).toBeNull();
  });

  it("prints the Percent label under 'percent'", () => {
    renderStars({ rating: 87, showValue: true, valueScale: 'percent' });

    expect(screen.getByText('87%')).toBeTruthy();
    expect(screen.queryByText('8.7')).toBeNull();
  });

  it.each([
    ['points', '8.7'],
    ['percent', '87%'],
  ] as const)('puts the TMDB tag after the number under %s', (scale, value) => {
    renderStars({
      rating: 87,
      showValue: true,
      valueScale: scale,
      tag: 'TMDB',
    });

    expect(comesBefore(screen.getByText(value), screen.getByText('TMDB'))).toBe(
      true
    );
  });

  it.each(['points', 'percent'] as const)(
    'prints no number for an unrated title under %s',
    (scale) => {
      const { container } = renderStars({
        rating: null,
        showValue: true,
        valueScale: scale,
      });

      expect(container.textContent).not.toMatch(/\d/);
    }
  );
});
