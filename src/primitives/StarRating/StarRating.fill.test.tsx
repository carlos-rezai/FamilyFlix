import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { StarRating } from './StarRating';
import { theme } from '@/styles/theme';

function renderStars(props: Parameters<typeof StarRating>[0]) {
  return render(
    <ThemeProvider theme={theme}>
      <StarRating {...props} />
    </ThemeProvider>
  );
}

/**
 * The accent overlays, left to right: each one clipped over a single star's
 * dim glyph, found as the elements measured as a percentage of their box, so
 * the atom stays free to arrange the rest however it likes.
 */
function overlays(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('span')).filter(
    (candidate) => getComputedStyle(candidate).width.endsWith('%')
  );
}

/** How full each star is drawn, as its overlay's width in percent. */
function fills(container: HTMLElement): number[] {
  return overlays(container).map((overlay) =>
    parseFloat(getComputedStyle(overlay).width)
  );
}

/** One star's box: the element its overlay is clipped inside. */
function starBox(container: HTMLElement, nth: number): HTMLElement {
  const box = overlays(container)[nth - 1]?.parentElement;
  if (box === null || box === undefined) {
    throw new Error(`No box for star ${nth}`);
  }
  return box;
}

/**
 * 82, Precise ratings, Phase 2 (issue #772): the strip draws five boxed
 * stars, each with its own accent overlay clipped to `starFill(rating, n)`,
 * so a score is drawn at its exact value and a household 3½ ★ is a clean
 * half star.
 */
describe('StarRating — five boxed stars', () => {
  it.each([[54], [70], [0], [100], [null]])(
    'draws five stars, each with its own overlay, at a rating of %s',
    (rating) => {
      const { container } = renderStars({ rating });

      expect(overlays(container)).toHaveLength(5);
      expect((container.textContent ?? '').match(/★/g)).toHaveLength(10);
    }
  );

  it('fills a 54 as two stars and 70% of the third', () => {
    const { container } = renderStars({ rating: 54 });
    const [first, second, third, fourth, fifth] = fills(container);

    expect(first).toBe(100);
    expect(second).toBe(100);
    expect(third).toBeCloseTo(70, 6);
    expect(fourth).toBe(0);
    expect(fifth).toBe(0);
  });

  it('draws a household 3½ ★ as a clean half of the fourth star', () => {
    const { container } = renderStars({ rating: 70 });

    expect(fills(container)).toEqual([100, 100, 100, 50, 0]);
  });

  it('fills nothing for an unrated movie', () => {
    const { container } = renderStars({ rating: null });

    expect(fills(container)).toEqual([0, 0, 0, 0, 0]);
  });

  it('clamps a rating past either end', () => {
    expect(fills(renderStars({ rating: 140 }).container)).toEqual([
      100, 100, 100, 100, 100,
    ]);
    expect(fills(renderStars({ rating: -20 }).container)).toEqual([
      0, 0, 0, 0, 0,
    ]);
  });

  it('draws each star in a size-square box', () => {
    const { container } = renderStars({ rating: 54, size: 20 });

    for (const nth of [1, 3, 5]) {
      const style = getComputedStyle(starBox(container, nth));
      expect(style.width).toBe('20px');
      expect(style.height).toBe('20px');
    }
  });

  it('spaces the stars by a flex gap, never letter-spacing', () => {
    const { container } = renderStars({ rating: 54, size: 20 });
    const first = starBox(container, 1);
    const strip = first.parentElement;
    if (strip === null) throw new Error('the stars sit in no strip');

    expect(strip.contains(starBox(container, 5))).toBe(true);
    expect(getComputedStyle(strip).display).toMatch(/flex/);
    expect(getComputedStyle(strip).gap).toMatch(/^[1-9]\d*(\.\d+)?px$/);
    for (const element of [strip, first, ...overlays(container)]) {
      expect(['', 'normal', '0px']).toContain(
        getComputedStyle(element).letterSpacing
      );
    }
  });
});
