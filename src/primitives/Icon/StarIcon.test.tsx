import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { StarIcon } from '@/primitives';
import {
  STAR_PATH,
  drawnStars,
  starFilled,
  starGradient,
} from '@/test-support/drawnStars/drawnStars';

/**
 * 83, Rating bands, Phase 4 (issue #781): the SVG star.
 *
 * One star traced from the `★` glyph on the 24×24 box, its left and right
 * points on the box's edges, so a share of the box is that share of the star
 * you see. `filled` (0–100, default 100) is a hard left-to-right split: a
 * `linearGradient` whose two stops sit at the same offset, the filled share in
 * `currentColor` and the rest in `rgba(255, 255, 255, 0.22)`. The gradient's
 * id comes from `useId`, so two stars on one screen never share one.
 */
function renderStar(props: Parameters<typeof StarIcon>[0] = {}) {
  const { container } = render(<StarIcon {...props} />);
  const [star] = drawnStars(container);
  if (star === undefined) throw new Error('StarIcon drew no star');
  return star;
}

const stops = (star: SVGSVGElement) =>
  Array.from(starGradient(star).querySelectorAll('stop'));

describe('StarIcon', () => {
  it('draws the traced star on the shared 24×24 frame, at the size given', () => {
    const star = renderStar({ size: 22 });

    expect(star.querySelector('path')?.getAttribute('d')).toBe(STAR_PATH);
    expect(star.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(star.getAttribute('width')).toBe('22');
    expect(star.getAttribute('height')).toBe('22');
  });

  it.each([[70], [50], [0], [100], [33.5]])(
    'puts both of the gradient’s stops at the offset filled=%s',
    (filled) => {
      const star = renderStar({ filled });

      expect(starFilled(star)).toBeCloseTo(filled, 6);
    }
  );

  it('fills the whole star by default', () => {
    expect(starFilled(renderStar())).toBe(100);
  });

  it('paints the filled share in currentColor and the rest in the dim white', () => {
    const [filled, rest] = stops(renderStar({ filled: 70 }));

    expect(filled.getAttribute('stop-color')).toBe('currentColor');
    expect(rest.getAttribute('stop-color')).toBe('rgba(255, 255, 255, 0.22)');
  });

  it('gives two stars on one screen distinct gradient ids', () => {
    const { container } = render(
      <>
        <StarIcon filled={30} />
        <StarIcon filled={80} />
      </>
    );
    const [first, second] = drawnStars(container);

    expect(starGradient(first).id).not.toBe(starGradient(second).id);
    expect(starFilled(first)).toBe(30);
    expect(starFilled(second)).toBe(80);
  });

  it('is decorative unless titled', () => {
    expect(renderStar().getAttribute('aria-hidden')).toBe('true');

    const titled = renderStar({ title: '3 stars' });
    expect(titled.getAttribute('role')).toBe('img');
    expect(titled.querySelector('title')?.textContent).toBe('3 stars');
  });
});
