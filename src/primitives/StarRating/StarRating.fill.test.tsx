import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { StarRating } from './StarRating';
import { theme } from '@/styles/theme';
import { drawnStars, starFills } from '@/test-support/drawnStars/drawnStars';

function renderStars(props: Parameters<typeof StarRating>[0]) {
  return render(
    <ThemeProvider theme={theme}>
      <StarRating {...props} />
    </ThemeProvider>
  );
}

/** How full each drawn star is, read from each `StarIcon`'s gradient. */
const fills = (container: HTMLElement): number[] => starFills(container);

/** One drawn star, 1 to 5 from the left. */
function starAt(container: HTMLElement, nth: number): SVGSVGElement {
  const star = drawnStars(container)[nth - 1];
  if (star === undefined) throw new Error(`No star ${nth}`);
  return star;
}

/**
 * 82, Precise ratings, Phase 2 (issue #772), redrawn by 83, Rating bands,
 * Phase 4 (issue #781): the strip draws five `StarIcon`s, each `filled` by
 * `starFill(rating, n)`, so a score is drawn at its exact value and a
 * household 3½ ★ is a clean half star. No glyph, overlay or clip is left.
 */
describe('StarRating: five boxed stars', () => {
  it.each([[54], [70], [0], [100], [null]])(
    'draws five StarIcons and no text glyph, at a rating of %s',
    (rating) => {
      const { container } = renderStars({ rating });

      expect(drawnStars(container)).toHaveLength(5);
      expect(container.textContent ?? '').not.toContain('★');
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

  it('draws each star at size', () => {
    const { container } = renderStars({ rating: 54, size: 20 });

    for (const nth of [1, 3, 5]) {
      const star = starAt(container, nth);
      expect(star.getAttribute('width')).toBe('20');
      expect(star.getAttribute('height')).toBe('20');
    }
  });

  it('spaces the stars by a flex gap, never letter-spacing', () => {
    const { container } = renderStars({ rating: 54, size: 20 });
    const first = starAt(container, 1);
    const strip = first.parentElement;
    if (strip === null) throw new Error('the stars sit in no strip');

    expect(strip.contains(starAt(container, 5))).toBe(true);
    expect(getComputedStyle(strip).display).toMatch(/flex/);
    expect(getComputedStyle(strip).gap).toMatch(/^[1-9]\d*(\.\d+)?px$/);
    for (const element of [strip, first]) {
      expect(['', 'normal', '0px']).toContain(
        getComputedStyle(element).letterSpacing
      );
    }
  });
});
